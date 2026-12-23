/**
 * RadarTrendScuola - API Edge Function (Supabase)
 *
 * - Il browser chiama solo questo endpoint pubblico: nessuna chiave Supabase
 *   viene mai inviata al client.
 * - Le password sono salvate solo come hash Argon2id con sale casuale (16 byte).
 * - Le sessioni usano token casuali; nel database resta solo l'hash SHA-256.
 * - Le tabelle hanno RLS attiva e nessuna policy: solo service_role accede.
 */

import { createClient } from "npm:@supabase/supabase-js@2";
import { argon2idAsync } from "npm:@noble/hashes@1.8.0/argon2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY =
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ??
  Deno.env.get("SUPABASE_SECRET_KEY") ??
  "";

if (!SUPABASE_URL || !SERVICE_KEY) {
  throw new Error("Configurazione Supabase mancante nella Edge Function.");
}

const db = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// ---------------------------------------------------------------------------
// Costanti
// ---------------------------------------------------------------------------

const CATEGORIES = new Set([
  "oggetti",
  "look",
  "gesti",
  "social",
  "musica",
  "sport",
  "altro",
]);

const ZONES = new Set([
  "tutti",
  "aule",
  "corridoi",
  "cortile",
  "bar",
  "ingresso",
  "fuori",
  "online",
]);

const CATEGORY_LABELS: Record<string, string> = {
  oggetti: "Oggetti",
  look: "Look",
  gesti: "Gesti",
  social: "Social",
  musica: "Musica",
  sport: "Sport",
  altro: "Altro",
};

const ZONE_LABELS: Record<string, string> = {
  tutti: "Tutti gli spazi",
  aule: "Aule",
  corridoi: "Corridoi",
  cortile: "Cortile",
  bar: "Bar",
  ingresso: "Ingresso",
  fuori: "Fuori scuola",
  online: "Online",
};

const REPORT_REASONS = new Set([
  "spam",
  "offensivo",
  "dati_personali",
  "altro",
]);

const SORTS = new Set(["trending", "recent", "confirmed", "discussed"]);

const ARGON_OPTIONS = { t: 2, m: 19456, p: 1, dkLen: 32 };
const SESSION_DAYS = 30;
const REPORT_HIDE_THRESHOLD = 3;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TOKEN_RE = /^[A-Za-z0-9_-]{20,120}$/;
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

const CORS_HEADERS: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers":
    "authorization, x-client-info, apikey, content-type",
  "access-control-allow-methods": "GET, POST, PUT, DELETE, OPTIONS",
  "access-control-max-age": "86400",
};

const encoder = new TextEncoder();

// ---------------------------------------------------------------------------
// Utilità HTTP e testi
// ---------------------------------------------------------------------------

class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

function fail(status: number, message: string): never {
  throw new HttpError(status, message);
}

function json(data: unknown, status = 200, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
      ...CORS_HEADERS,
      ...extra,
    },
  });
}

function cleanText(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(CONTROL_CHARS, "").replace(/\s+/g, " ").trim();
}

function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

async function readJson(req: Request): Promise<Record<string, unknown>> {
  const length = Number(req.headers.get("content-length") ?? "0");
  if (Number.isFinite(length) && length > 20000) {
    fail(413, "La richiesta è troppo grande.");
  }

  const raw = await req.text();
  if (raw.length > 20000) {
    fail(413, "La richiesta è troppo grande.");
  }
  if (!raw) return {};

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    fail(400, "Richiesta non valida.");
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    fail(400, "Richiesta non valida.");
  }
  return parsed as Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// Crittografia
// ---------------------------------------------------------------------------

function toHex(bytes: Uint8Array): string {
  let out = "";
  for (const byte of bytes) out += byte.toString(16).padStart(2, "0");
  return out;
}

function fromHex(hex: string): Uint8Array | null {
  if (hex.length === 0 || hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) {
    return null;
  }
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function randomToken(byteCount = 32): string {
  const bytes = new Uint8Array(byteCount);
  crypto.getRandomValues(bytes);
  return toBase64Url(bytes);
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return toHex(new Uint8Array(digest));
}

function safeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

function normalizePassword(password: string): string {
  return password.normalize("NFKC");
}

async function hashPassword(password: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const hash = await argon2idAsync(
    encoder.encode(normalizePassword(password)),
    salt,
    ARGON_OPTIONS,
  );
  return `$argon2id$v=19$m=${ARGON_OPTIONS.m},t=${ARGON_OPTIONS.t},p=${ARGON_OPTIONS.p}$${toHex(salt)}$${toHex(hash)}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[1] !== "argon2id" || parts[2] !== "v=19") {
    return false;
  }

  const params = new URLSearchParams(parts[3].replace(/,/g, "&"));
  const m = Number(params.get("m"));
  const t = Number(params.get("t"));
  const p = Number(params.get("p"));

  if (
    !Number.isInteger(m) || m < 8192 || m > 65536 ||
    !Number.isInteger(t) || t < 1 || t > 6 ||
    p !== 1
  ) {
    return false;
  }

  const salt = fromHex(parts[4]);
  const expected = fromHex(parts[5]);
  if (!salt || !expected || expected.length < 16 || expected.length > 64) {
    return false;
  }

  const actual = await argon2idAsync(
    encoder.encode(normalizePassword(password)),
    salt,
    { t, m, p, dkLen: expected.length },
  );
  return safeEqual(actual, expected);
}

let dummyHashPromise: Promise<string> | null = null;

function getDummyHash(): Promise<string> {
  if (!dummyHashPromise) {
    dummyHashPromise = hashPassword("radar-dummy-password-2026");
  }
  return dummyHashPromise;
}

// ---------------------------------------------------------------------------
// Limite richieste (dati pseudonimizzati: mai IP o email in chiaro)
// ---------------------------------------------------------------------------

function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for") ?? "";
  const first = forwarded.split(",")[0]?.trim();
  if (first) return first;
  return req.headers.get("cf-connecting-ip")?.trim() || "unknown";
}

async function rateLimit(
  bucket: string,
  subject: string,
  limit: number,
  windowSeconds: number,
): Promise<void> {
  const digest = await sha256Hex(`radar-rate-limit-v1:${subject}`);
  const key = `${bucket}:${digest.slice(0, 40)}`;
  const { data, error } = await db.rpc("radar_rate_limit", {
    p_key: key,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });

  if (error) {
    // Se il servizio di limite non risponde, non blocchiamo l'app.
    console.error("[radar-api] rate-limit error", error.code ?? "", error.message ?? "");
    return;
  }
  if (data === false) {
    fail(429, "Troppi tentativi in poco tempo. Aspetta qualche minuto e riprova.");
  }
}

// ---------------------------------------------------------------------------
// Validazione
// ---------------------------------------------------------------------------

function validateEmail(value: unknown): string {
  if (typeof value !== "string") {
    fail(400, "Inserisci un indirizzo email valido.");
  }
  const email = value.trim().toLowerCase();
  if (email.length < 5 || email.length > 254 || !EMAIL_RE.test(email)) {
    fail(400, "Inserisci un indirizzo email valido.");
  }
  return email;
}

function validateNewPassword(value: unknown): string {
  if (typeof value !== "string") {
    fail(400, "Inserisci una password.");
  }
  const password = normalizePassword(value);
  if (password.length < 8 || password.length > 128) {
    fail(400, "La password deve avere tra 8 e 128 caratteri.");
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    fail(400, "La password deve contenere almeno una lettera e un numero.");
  }
  return password;
}

function validateTrend(body: Record<string, unknown>) {
  const title = cleanText(body.title);
  if (title.length < 4 || title.length > 80) {
    fail(400, "Il titolo deve avere tra 4 e 80 caratteri.");
  }

  const category = cleanText(body.category).toLowerCase();
  if (!CATEGORIES.has(category)) {
    fail(400, "Scegli una categoria valida.");
  }

  const meaning = cleanText(body.meaning);
  if (meaning.length < 15 || meaning.length > 600) {
    fail(400, "La spiegazione deve avere tra 15 e 600 caratteri.");
  }

  const zone = cleanText(body.zone).toLowerCase();
  if (!ZONES.has(zone)) {
    fail(400, "Scegli un luogo valido.");
  }

  const rawSignals = body.signals;
  const signals: string[] = [];
  if (rawSignals !== undefined && rawSignals !== null) {
    if (!Array.isArray(rawSignals)) {
      fail(400, "I segnali non sono validi.");
    }
    for (const item of rawSignals) {
      if (typeof item !== "string") continue;
      const signal = cleanText(item);
      if (!signal) continue;
      if (signal.length > 60) {
        fail(400, "Ogni segnale può avere al massimo 60 caratteri.");
      }
      if (!signals.includes(signal)) signals.push(signal);
    }
  }
  if (signals.length > 3) {
    fail(400, "Puoi aggiungere al massimo 3 segnali.");
  }

  return { title, category, meaning, zone, signals };
}

// ---------------------------------------------------------------------------
// Sessioni e utenti
// ---------------------------------------------------------------------------

type Viewer = { id: string; email: string; createdAt: string; tokenHash: string };

async function createSession(userId: string): Promise<string> {
  const token = randomToken(32);
  const tokenHash = await sha256Hex(token);
  const expiresAt = new Date(
    Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000,
  ).toISOString();

  await db
    .from("radar_sessions")
    .delete()
    .eq("user_id", userId)
    .lt("expires_at", new Date().toISOString());

  const { error } = await db.from("radar_sessions").insert({
    user_id: userId,
    token_hash: tokenHash,
    expires_at: expiresAt,
  });
  if (error) throw error;
  return token;
}

async function getViewer(req: Request): Promise<Viewer | null> {
  const header = req.headers.get("authorization") ?? "";
  if (!header.startsWith("Bearer ")) return null;

  const token = header.slice(7).trim();
  if (!TOKEN_RE.test(token)) return null;

  const tokenHash = await sha256Hex(token);
  const { data: session, error: sessionError } = await db
    .from("radar_sessions")
    .select("user_id, expires_at, revoked_at")
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (sessionError) throw sessionError;
  if (!session || session.revoked_at) return null;
  if (new Date(session.expires_at).getTime() <= Date.now()) return null;

  const { data: user, error: userError } = await db
    .from("radar_users")
    .select("id, email, created_at")
    .eq("id", session.user_id)
    .maybeSingle();

  if (userError) throw userError;
  if (!user) return null;

  return {
    id: user.id,
    email: user.email,
    createdAt: user.created_at,
    tokenHash,
  };
}

async function requireViewer(req: Request): Promise<Viewer> {
  const viewer = await getViewer(req);
  if (!viewer) {
    fail(401, "Accedi o crea un account per continuare.");
  }
  return viewer;
}

function publicUser(viewer: Viewer) {
  return { email: viewer.email, createdAt: viewer.createdAt };
}

// ---------------------------------------------------------------------------
// Trend e voti
// ---------------------------------------------------------------------------

type TrendRow = {
  id: string;
  author_id: string | null;
  title: string;
  category: string;
  meaning: string;
  zone: string;
  signals: string[] | null;
  is_example: boolean;
  created_at: string;
};

type VoteRow = {
  trend_id: string;
  user_id: string;
  value: number;
  created_at: string;
};

function buildTrend(
  row: TrendRow,
  votes: VoteRow[],
  now: number,
  viewer: Viewer | null,
) {
  let confirm = 0;
  let doubt = 0;
  let recentConfirm = 0;
  let myVote = 0;

  for (const vote of votes) {
    if (vote.value === 1) {
      confirm++;
      const age = now - new Date(vote.created_at).getTime();
      if (age >= 0 && age <= 72 * 60 * 60 * 1000) recentConfirm++;
    } else if (vote.value === -1) {
      doubt++;
    }
    if (viewer && vote.user_id === viewer.id) myVote = vote.value;
  }

  const total = confirm + doubt;
  const ageHours = Math.max(0, (now - new Date(row.created_at).getTime()) / 3600000);
  const baseHeat = (confirm + 1 + 0.75 * recentConfirm) / Math.pow(ageHours + 6, 0.55);
  const heat = baseHeat * (row.is_example ? 0.55 : 1);

  return {
    id: row.id,
    title: row.title,
    category: row.category,
    meaning: row.meaning,
    zone: row.zone,
    signals: row.signals ?? [],
    createdAt: row.created_at,
    isExample: Boolean(row.is_example),
    authorIsMe: Boolean(viewer && row.author_id === viewer.id),
    myVote,
    stats: {
      confirm,
      doubt,
      total,
      confidence: total > 0 ? Math.round((confirm / total) * 100) : null,
      heat: Number(heat.toFixed(6)),
    },
  };
}

async function loadTrends(viewer: Viewer | null) {
  const [trendsResult, votesResult] = await Promise.all([
    db
      .from("radar_trends")
      .select("id, author_id, title, category, meaning, zone, signals, is_example, created_at")
      .is("hidden_at", null)
      .order("created_at", { ascending: false })
      .limit(1000),
    db
      .from("radar_votes")
      .select("trend_id, user_id, value, created_at")
      .limit(10000),
  ]);

  if (trendsResult.error) throw trendsResult.error;
  if (votesResult.error) throw votesResult.error;

  const byTrend = new Map<string, VoteRow[]>();
  for (const vote of (votesResult.data ?? []) as VoteRow[]) {
    const list = byTrend.get(vote.trend_id);
    if (list) list.push(vote);
    else byTrend.set(vote.trend_id, [vote]);
  }

  const now = Date.now();
  return ((trendsResult.data ?? []) as TrendRow[]).map((row) =>
    buildTrend(row, byTrend.get(row.id) ?? [], now, viewer)
  );
}

function sortTrends(list: ReturnType<typeof buildTrend>[], sort: string) {
  const sorted = [...list];
  const time = (value: string) => new Date(value).getTime();

  if (sort === "recent") {
    sorted.sort((a, b) => time(b.createdAt) - time(a.createdAt));
  } else if (sort === "confirmed") {
    sorted.sort((a, b) =>
      b.stats.confirm - a.stats.confirm ||
      (b.stats.confidence ?? -1) - (a.stats.confidence ?? -1) ||
      time(b.createdAt) - time(a.createdAt)
    );
  } else if (sort === "discussed") {
    sorted.sort((a, b) =>
      b.stats.total - a.stats.total ||
      time(b.createdAt) - time(a.createdAt)
    );
  } else {
    sorted.sort((a, b) =>
      b.stats.heat - a.stats.heat ||
      time(b.createdAt) - time(a.createdAt)
    );
  }
  return sorted;
}

function getTrendById(id: string, viewer: Viewer | null) {
  return loadTrends(viewer).then((list) => list.find((trend) => trend.id === id) ?? null);
}

async function getStats() {
  const [trendsResult, usersResult] = await Promise.all([
    db.from("radar_trends").select("id, is_example").is("hidden_at", null),
    db.from("radar_users").select("id", { count: "exact", head: true }),
  ]);

  if (trendsResult.error) throw trendsResult.error;
  if (usersResult.error) throw usersResult.error;

  const visible = (trendsResult.data ?? []) as { id: string; is_example: boolean }[];
  const visibleIds = visible.map((trend) => trend.id);
  let votes = 0;

  if (visibleIds.length > 0) {
    const votesResult = await db
      .from("radar_votes")
      .select("trend_id", { count: "exact", head: true })
      .in("trend_id", visibleIds);
    if (votesResult.error) throw votesResult.error;
    votes = votesResult.count ?? 0;
  }

  return {
    trends: visible.filter((trend) => !trend.is_example).length,
    examples: visible.filter((trend) => trend.is_example).length,
    votes,
    students: usersResult.count ?? 0,
  };
}

// ---------------------------------------------------------------------------
// Handler delle rotte
// ---------------------------------------------------------------------------

async function handleGetTrends(url: URL, req: Request) {
  const viewer = await getViewer(req);
  const qRaw = url.searchParams.get("q") ?? "";
  const q = normalizeSearch(cleanText(qRaw).slice(0, 100));
  const category = (url.searchParams.get("category") ?? "").trim().toLowerCase();
  const zone = (url.searchParams.get("zone") ?? "").trim().toLowerCase();
  const sortRaw = (url.searchParams.get("sort") ?? "trending").trim().toLowerCase();

  if (category && !CATEGORIES.has(category)) fail(400, "Categoria non valida.");
  if (zone && !ZONES.has(zone)) fail(400, "Luogo non valido.");
  if (!SORTS.has(sortRaw)) fail(400, "Ordinamento non valido.");

  let list = await loadTrends(viewer);

  if (category) list = list.filter((trend) => trend.category === category);
  if (zone) list = list.filter((trend) => trend.zone === zone);
  if (q) {
    list = list.filter((trend) => {
      const haystack = normalizeSearch([
        trend.title,
        trend.meaning,
        trend.signals.join(" "),
        trend.category,
        CATEGORY_LABELS[trend.category] ?? "",
        trend.zone,
        ZONE_LABELS[trend.zone] ?? "",
      ].join(" "));
      return haystack.includes(q);
    });
  }

  list = sortTrends(list, sortRaw);

  const total = list.length;
  const rawLimit = Number(url.searchParams.get("limit") ?? "60");
  const rawOffset = Number(url.searchParams.get("offset") ?? "0");
  const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, Math.trunc(rawLimit))) : 60;
  const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.trunc(rawOffset)) : 0;
  const page = list.slice(offset, offset + limit);

  return json({
    trends: page,
    total,
    limit,
    offset,
    hasMore: offset + page.length < total,
    generatedAt: new Date().toISOString(),
  });
}

async function handleSignup(req: Request) {
  await rateLimit("signup", `ip:${clientIp(req)}`, 5, 3600);
  const body = await readJson(req);
  const email = validateEmail(body.email);
  const password = validateNewPassword(body.password);

  const existing = await db
    .from("radar_users")
    .select("id")
    .eq("email", email)
    .maybeSingle();
  if (existing.error) throw existing.error;
  if (existing.data) {
    fail(409, "Esiste già un account con questa email. Prova ad accedere.");
  }

  const passwordHash = await hashPassword(password);
  const { data: user, error } = await db
    .from("radar_users")
    .insert({ email, password_hash: passwordHash })
    .select("id, email, created_at")
    .single();

  if (error) {
    if (error.code === "23505") {
      fail(409, "Esiste già un account con questa email. Prova ad accedere.");
    }
    throw error;
  }

  const token = await createSession(user.id);
  return json(
    { token, user: { email: user.email, createdAt: user.created_at } },
    201,
  );
}

async function handleLogin(req: Request) {
  await rateLimit("login-ip", `ip:${clientIp(req)}`, 30, 900);
  const body = await readJson(req);
  const email = typeof body.email === "string"
    ? body.email.trim().toLowerCase()
    : "";
  const password = typeof body.password === "string"
    ? normalizePassword(body.password)
    : "";

  await rateLimit("login-email", `email:${email || "vuota"}`, 10, 900);

  if (!email || !password || password.length > 128) {
    await verifyPassword("x", await getDummyHash());
    fail(401, "Email o password non corretti.");
  }

  const { data: user, error } = await db
    .from("radar_users")
    .select("id, email, created_at, password_hash")
    .eq("email", email)
    .maybeSingle();
  if (error) throw error;

  if (!user) {
    await verifyPassword(password, await getDummyHash());
    fail(401, "Email o password non corretti.");
  }

  const valid = await verifyPassword(password, user.password_hash);
  if (!valid) fail(401, "Email o password non corretti.");

  const token = await createSession(user.id);
  return json({
    token,
    user: { email: user.email, createdAt: user.created_at },
  });
}

async function handleLogout(req: Request) {
  const viewer = await requireViewer(req);
  const { error } = await db
    .from("radar_sessions")
    .update({ revoked_at: new Date().toISOString() })
    .eq("token_hash", viewer.tokenHash)
    .is("revoked_at", null);
  if (error) throw error;
  return json({ ok: true });
}

async function handleMe(req: Request) {
  const viewer = await requireViewer(req);
  const allTrends = await loadTrends(viewer);
  const myTrends = allTrends.filter((trend) => trend.authorIsMe);
  const myVotes = allTrends
    .filter((trend) => trend.myVote !== 0)
    .map((trend) => ({
      trendId: trend.id,
      title: trend.title,
      value: trend.myVote,
    }));

  return json({
    user: publicUser(viewer),
    stats: { trends: myTrends.length, votes: myVotes.length },
    myTrends,
    myVotes,
  });
}

async function handleDeleteMe(req: Request) {
  const viewer = await requireViewer(req);
  await rateLimit("delete-account", `user:${viewer.id}`, 10, 900);
  const body = await readJson(req);
  const password = typeof body.password === "string"
    ? normalizePassword(body.password)
    : "";

  const { data: user, error } = await db
    .from("radar_users")
    .select("password_hash")
    .eq("id", viewer.id)
    .maybeSingle();
  if (error) throw error;
  if (!user || !password) fail(401, "Password non corretta.");

  const valid = await verifyPassword(password, user.password_hash);
  if (!valid) fail(401, "Password non corretta.");

  const { error: deleteError } = await db
    .from("radar_users")
    .delete()
    .eq("id", viewer.id);
  if (deleteError) throw deleteError;

  return json({ ok: true });
}

async function handleCreateTrend(req: Request) {
  const viewer = await requireViewer(req);
  await rateLimit("trend-create", `user:${viewer.id}`, 5, 3600);
  const body = await readJson(req);
  const payload = validateTrend(body);

  const { data: created, error } = await db
    .from("radar_trends")
    .insert({ ...payload, author_id: viewer.id })
    .select("id")
    .single();
  if (error) throw error;

  const trend = await getTrendById(created.id, viewer);
  return json(
    { trend, message: "Trend pubblicato sul radar." },
    201,
  );
}

async function handleVote(req: Request, id: string) {
  const viewer = await requireViewer(req);
  await rateLimit("vote", `user:${viewer.id}`, 120, 600);
  const body = await readJson(req);
  const value = body.value;
  if (typeof value !== "number" || !Number.isInteger(value) || ![1, -1, 0].includes(value)) {
    fail(400, "Voto non valido.");
  }

  const { data: trendRow, error: trendError } = await db
    .from("radar_trends")
    .select("id, author_id, hidden_at")
    .eq("id", id)
    .maybeSingle();
  if (trendError) throw trendError;
  if (!trendRow || trendRow.hidden_at) {
    fail(404, "Questo trend non è più sul radar.");
  }
  if (trendRow.author_id === viewer.id) {
    fail(403, "Non puoi votare un trend che hai pubblicato tu.");
  }

  if (value === 0) {
    const { error } = await db
      .from("radar_votes")
      .delete()
      .eq("trend_id", id)
      .eq("user_id", viewer.id);
    if (error) throw error;
  } else {
    const { error } = await db.from("radar_votes").upsert(
      {
        trend_id: id,
        user_id: viewer.id,
        value,
        created_at: new Date().toISOString(),
      },
      { onConflict: "trend_id,user_id" },
    );
    if (error) throw error;
  }

  const trend = await getTrendById(id, viewer);
  if (!trend) fail(404, "Questo trend non è più sul radar.");
  return json({ trend });
}

async function handleReport(req: Request, id: string) {
  const viewer = await requireViewer(req);
  await rateLimit("report", `user:${viewer.id}`, 10, 3600);
  const body = await readJson(req);
  const reason = cleanText(body.reason).toLowerCase();
  if (!REPORT_REASONS.has(reason)) fail(400, "Scegli un motivo valido.");

  const { data: trendRow, error: trendError } = await db
    .from("radar_trends")
    .select("id, author_id, hidden_at")
    .eq("id", id)
    .maybeSingle();
  if (trendError) throw trendError;
  if (!trendRow || trendRow.hidden_at) {
    fail(404, "Questo trend non è più sul radar.");
  }
  if (trendRow.author_id === viewer.id) {
    fail(400, "Non puoi segnalare un tuo trend.");
  }

  const { error } = await db.from("radar_reports").insert({
    trend_id: id,
    user_id: viewer.id,
    reason,
  });
  const alreadyReported = error?.code === "23505";
  if (error && !alreadyReported) throw error;

  const { count, error: countError } = await db
    .from("radar_reports")
    .select("id", { count: "exact", head: true })
    .eq("trend_id", id);
  if (countError) throw countError;

  let hidden = false;
  if ((count ?? 0) >= REPORT_HIDE_THRESHOLD) {
    const { error: hideError } = await db
      .from("radar_trends")
      .update({ hidden_at: new Date().toISOString() })
      .eq("id", id)
      .is("hidden_at", null);
    if (hideError) throw hideError;
    hidden = true;
  }

  return json({ ok: true, alreadyReported, hidden });
}

async function handleDeleteTrend(req: Request, id: string) {
  const viewer = await requireViewer(req);

  const { data: trendRow, error: trendError } = await db
    .from("radar_trends")
    .select("id, author_id")
    .eq("id", id)
    .maybeSingle();
  if (trendError) throw trendError;
  if (!trendRow || trendRow.author_id !== viewer.id) {
    fail(404, "Trend non trovato.");
  }

  const { error } = await db
    .from("radar_trends")
    .delete()
    .eq("id", id)
    .eq("author_id", viewer.id);
  if (error) throw error;

  return json({ ok: true });
}

async function route(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const method = req.method.toUpperCase();
  // Il runtime può esporre il path come /functions/v1/api/..., /api/... oppure /...
  const rel = url.pathname
    .replace(/^\/functions\/v1\/api/, "")
    .replace(/^\/api(?=\/|$)/, "")
    .replace(/\/+$/, "");
  const segments = rel.split("/").filter(Boolean);

  if (method === "GET" && (segments.length === 0 || (segments.length === 1 && segments[0] === "health"))) {
    return json({ ok: true, service: "radar-api", time: new Date().toISOString() });
  }

  if (method === "GET" && segments.length === 1 && segments[0] === "stats") {
    return json(await getStats());
  }

  if (segments[0] === "auth" && segments.length === 2) {
    if (method === "POST" && segments[1] === "signup") return await handleSignup(req);
    if (method === "POST" && segments[1] === "login") return await handleLogin(req);
    if (method === "POST" && segments[1] === "logout") return await handleLogout(req);
  }

  if (segments[0] === "me" && segments.length === 1) {
    if (method === "GET") return await handleMe(req);
    if (method === "DELETE") return await handleDeleteMe(req);
  }

  if (segments[0] === "trends") {
    if (segments.length === 1 && method === "GET") return await handleGetTrends(url, req);
    if (segments.length === 1 && method === "POST") return await handleCreateTrend(req);

    const id = segments[1] ?? "";
    if (id && !UUID_RE.test(id)) fail(404, "Trend non trovato.");

    if (segments.length === 2 && method === "DELETE") return await handleDeleteTrend(req, id);
    if (segments.length === 3 && segments[2] === "vote" && (method === "PUT" || method === "POST")) {
      return await handleVote(req, id);
    }
    if (segments.length === 3 && segments[2] === "report" && method === "POST") {
      return await handleReport(req, id);
    }
  }

  fail(404, "Rotta non trovata.");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  try {
    return await route(req);
  } catch (error) {
    if (error instanceof HttpError) {
      return json({ error: error.message }, error.status);
    }
    const message = error instanceof Error ? error.message : String(error);
    console.error("[radar-api] errore interno:", message);
    return json({ error: "Qualcosa non ha funzionato. Riprova tra poco." }, 500);
  }
});
