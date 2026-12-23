/* RadarTrendScuola - logica del frontend
   Nessuna chiave o segreto: il browser chiama solo l'API pubblica configurata in config.js. */
(() => {
  "use strict";

  const CONFIG = window.RADAR_CONFIG || {};
  const API_URL = String(CONFIG.apiUrl || "").replace(/\/+$/, "");
  const REPO_URL = String(CONFIG.repoUrl || "");
  const SESSION_KEY = "radar_session_v1";

  const CATEGORIES = {
    oggetti: { label: "Oggetti", icon: "box" },
    look: { label: "Look", icon: "shirt" },
    gesti: { label: "Gesti", icon: "hand" },
    social: { label: "Social", icon: "chat" },
    musica: { label: "Musica", icon: "note" },
    sport: { label: "Sport", icon: "ball" },
    altro: { label: "Altro", icon: "spark" },
  };

  const ZONE_LABELS = {
    tutti: "Tutti gli spazi",
    aule: "Aule",
    corridoi: "Corridoi",
    cortile: "Cortile",
    bar: "Bar",
    ingresso: "Ingresso",
    fuori: "Fuori scuola",
    online: "Online",
  };

  const REPORT_REASONS = {
    spam: "Spam o pubblicità",
    offensivo: "Offese o linguaggio aggressivo",
    dati_personali: "Contiene dati personali",
    altro: "Altro",
  };

  const ICONS = {
    check: '<path d="m5 12.5 4.3 4.3L19 7.2"/>',
    question: '<path d="M9.2 9.2a2.9 2.9 0 1 1 4.7 2.3c-1.1.8-1.9 1.4-1.9 2.7"/><circle cx="12" cy="17.8" r=".9" fill="currentColor" stroke="none"/>',
    pin: '<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    arrowUpRight: '<path d="M14 4h6v6M20 4l-9 9M10 6H5v13h13v-5"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.7-3M4 5v4h4M4 13a8 8 0 0 0 14.7 3M20 19v-4h-4"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5"/>',
    shield: '<path d="M12 3 5 6v5c0 4.4 3 8.4 7 10 4-1.6 7-5.6 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-4"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    box: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>',
    shirt: '<path d="m8 4-5 3 2.5 4L8 9.5V20h8V9.5L18.5 11 21 7l-5-3a4 4 0 0 1-8 0Z"/>',
    hand: '<path d="M7 11V6a1.5 1.5 0 0 1 3 0v4M10 10V4.5a1.5 1.5 0 0 1 3 0V10M13 10V5.5a1.5 1.5 0 0 1 3 0V11M16 11V8a1.5 1.5 0 0 1 3 0v6c0 4-2.8 7-7 7h-1c-3 0-5-1.5-6.5-4L3 13.5a1.6 1.6 0 0 1 2.7-1.7L7 13"/>',
    chat: '<path d="M21 12a8 8 0 0 1-8 8H4l2-4a8 8 0 1 1 15-4Z"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01"/>',
    note: '<path d="M9 18V5l10-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="16" cy="16" r="3"/>',
    ball: '<circle cx="12" cy="12" r="9"/><path d="M12 3c3 2.5 4.5 5.5 4.5 9S15 18.5 12 21M12 3C9 5.5 7.5 8.5 7.5 12S9 18.5 12 21M3.5 10.5c3 1 5.7 1 8.5 0s5.5-1 8.5 0M3.5 13.5c3-1 5.7-1 8.5 0s5.5 1 8.5 0"/>',
    spark: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3ZM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    logout: '<path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9"/>',
    radar: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/><path d="M12 12 18 6.5"/>',
  };

  const icon = (name, size = 18) =>
    `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ESCAPES[char]);

  class ApiError extends Error {
    constructor(status, message) {
      super(message);
      this.name = "ApiError";
      this.status = status;
    }
  }

  const state = {
    token: null,
    user: null,
    trends: [],
    trendsById: new Map(),
    total: 0,
    hasMore: false,
    loaded: false,
    loading: false,
    error: null,
    filters: { q: "", category: "", sort: "trending" },
    requestSeq: 0,
    pendingVotes: new Set(),
    pendingAction: null,
    authMode: "login",
    detail: { trendId: null, reportOpen: false, reportReason: "spam", reportError: "", reportMessage: "" },
    reportBusy: false,
    accountData: null,
    accountLoading: false,
    confirmCallback: null,
    modalStack: [],
    lastFocus: null,
    searchTimer: null,
  };

  const isAuthed = () => Boolean(state.token && state.user);

  function loadSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const saved = JSON.parse(raw);
      if (saved && typeof saved.token === "string" && saved.user && typeof saved.user.email === "string") {
        return saved;
      }
    } catch (_) {
      /* storage non disponibile o dati corrotti */
    }
    return null;
  }

  function saveSession(session) {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch (_) {
      /* la sessione resta in memoria */
    }
  }

  function clearSession() {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch (_) {
      /* ignora */
    }
    state.token = null;
    state.user = null;
    state.accountData = null;
    syncAuthUI();
  }

  function syncAuthUI() {
    const authed = isAuthed();
    $$("[data-auth]").forEach((element) => {
      const requirement = element.getAttribute("data-auth");
      element.hidden = requirement === "in" ? !authed : authed;
    });
  }

  function showToast(message, type = "success") {
    const toast = $("#toast");
    if (!toast) return;
    toast.className = `toast toast--${type === "error" ? "error" : "success"} is-visible`;
    toast.innerHTML = `${icon(type === "error" ? "info" : "check", 18)}<span>${esc(message)}</span>`;
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(() => {
      toast.classList.remove("is-visible");
    }, 4400);
  }

  async function api(path, options = {}) {
    const method = options.method || "GET";
    const body = options.body ?? null;
    const token = options.token ?? null;
    const clearOn401 = Boolean(options.clearOn401);

    if (!API_URL) throw new ApiError(0, "Il radar non è configurato. Riprova più tardi.");

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 30000);
    let response;

    try {
      response = await fetch(API_URL + path, {
        method,
        headers: {
          ...(body ? { "content-type": "application/json" } : {}),
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
    } catch (error) {
      window.clearTimeout(timer);
      if (error && error.name === "AbortError") {
        throw new ApiError(0, "Il radar ci sta mettendo troppo. Riprova tra poco.");
      }
      throw new ApiError(0, "Non riusciamo a contattare il radar. Controlla la connessione e riprova.");
    }
    window.clearTimeout(timer);

    let data = null;
    const text = await response.text();
    try {
      data = text ? JSON.parse(text) : null;
    } catch (_) {
      data = null;
    }

    if (!response.ok) {
      const message = data && typeof data.error === "string"
        ? data.error
        : "Qualcosa non ha funzionato. Riprova tra poco.";
      if (response.status === 401 && clearOn401 && token) clearSession();
      throw new ApiError(response.status, message);
    }
    return data;
  }

  // ---------------------------------------------------------------------
  // Formattazione e template
  // ---------------------------------------------------------------------

  const numberFormat = new Intl.NumberFormat("it-IT");
  const formatCount = (value) => numberFormat.format(Number(value) || 0);

  function timeAgo(iso) {
    const then = new Date(iso).getTime();
    if (!Number.isFinite(then)) return "";
    const seconds = Math.max(0, Math.floor((Date.now() - then) / 1000));
    if (seconds < 60) return "adesso";
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes} min fa`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} h fa`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days} g fa`;
    return new Date(then).toLocaleDateString("it-IT", { day: "numeric", month: "short" });
  }

  function formatMonthYear(iso) {
    const date = new Date(iso);
    if (!Number.isFinite(date.getTime())) return "";
    return date.toLocaleDateString("it-IT", { month: "long", year: "numeric" });
  }

  function categoryOf(key) {
    return CATEGORIES[key] ? { key, ...CATEGORIES[key] } : { key: "altro", ...CATEGORIES.altro };
  }

  function confidenceLevel(trend) {
    const pct = trend.stats.confidence;
    if (pct === null || pct === undefined) return "empty";
    if (pct >= 70) return "high";
    if (pct >= 45) return "mid";
    return "low";
  }

  function confidenceLabel(trend) {
    const { total, confidence } = trend.stats;
    if (!total) return "Serve il primo voto";
    if (total < 3) return "Primi voti";
    if (confidence >= 70) return "Molto riconosciuto";
    if (confidence >= 45) return "Diviso";
    return "Poco riconosciuto";
  }

  function countsText(trend) {
    const { confirm, doubt, total } = trend.stats;
    if (!total) return "Ancora nessun voto";
    return `${confirm} ${confirm === 1 ? "conferma" : "conferme"} · ${doubt} ${doubt === 1 ? "dubbio" : "dubbi"}`;
  }

  function rememberTrend(trend) {
    if (trend && trend.id) state.trendsById.set(trend.id, trend);
  }

  function badgeHtml(trend) {
    let html = "";
    if (trend.isExample) html += '<span class="badge badge--example">Esempio</span>';
    if (trend.authorIsMe) html += '<span class="badge badge--mine">Tuo</span>';
    return html;
  }

  function categoryPillHtml(trend) {
    const cat = categoryOf(trend.category);
    return `<span class="pill cat--${cat.key}">${icon(cat.icon, 14)}${esc(cat.label)}</span>`;
  }

  function metaHtml(trend) {
    return `<span class="meta-item">${icon("pin", 15)}${esc(ZONE_LABELS[trend.zone] || "Tutti gli spazi")}</span><span class="meta-item">${esc(timeAgo(trend.createdAt))}</span>`;
  }

  function signalsListHtml(trend) {
    if (!trend.signals || !trend.signals.length) return "";
    return `<ul class="signal-list">${trend.signals.map((signal, index) =>
      `<li><span class="signal-list__num">${index + 1}</span><span>${esc(signal)}</span></li>`
    ).join("")}</ul>`;
  }

  function miniSignalsHtml(trend) {
    const signals = trend.signals || [];
    if (!signals.length) return "";
    const shown = signals.slice(0, 2).map((signal) => `<li>${esc(signal)}</li>`);
    if (signals.length > 2) shown.push(`<li>+${signals.length - 2}</li>`);
    return `<ul class="mini-signals">${shown.join("")}</ul>`;
  }

  function voteButtonsHtml(trend) {
    const own = trend.authorIsMe ? ' data-own="true" disabled' : "";
    const yesActive = trend.myVote === 1;
    const noActive = trend.myVote === -1;
    const yesTitle = trend.authorIsMe
      ? "Non puoi votare un trend che hai pubblicato tu"
      : "Confermo: l'ho visto anche io";
    const noTitle = trend.authorIsMe
      ? "Non puoi votare un trend che hai pubblicato tu"
      : "Non lo conosco o non mi torna";
    return `<button class="vote vote--yes${yesActive ? " is-active" : ""}" type="button" data-action="vote" data-id="${esc(trend.id)}" data-value="1" aria-pressed="${yesActive}" title="${yesTitle}"${own}>${icon("check", 14)}<span>Confermo</span><b>${trend.stats.confirm}</b></button>` +
      `<button class="vote vote--no${noActive ? " is-active" : ""}" type="button" data-action="vote" data-id="${esc(trend.id)}" data-value="-1" aria-pressed="${noActive}" title="${noTitle}"${own}>${icon("question", 14)}<span>Non lo conosco</span><b>${trend.stats.doubt}</b></button>`;
  }

  function confidenceBarHtml(trend) {
    const level = confidenceLevel(trend);
    const value = trend.stats.confidence ?? 0;
    return `<div class="confidence confidence--${level}">
      <div class="confidence__top"><span>${esc(confidenceLabel(trend))}</span><strong>${trend.stats.confidence === null ? "—" : `${trend.stats.confidence}%`}</strong></div>
      <progress class="confidence__progress" value="${value}" max="100" aria-label="Fiducia dei voti">${value}%</progress>
    </div>`;
  }

  function gaugeHtml(trend) {
    const pct = trend.stats.confidence;
    const level = confidenceLevel(trend);
    const radius = 40;
    const circumference = 2 * Math.PI * radius;
    const filled = ((pct ?? 0) / 100) * circumference;
    const label = pct === null ? "Nessun voto: serve il primo" : `Fiducia del ${pct} per cento`;
    return `<svg class="gauge gauge--${level}" viewBox="0 0 100 100" role="img" aria-label="${label}">
      <circle class="gauge__track" cx="50" cy="50" r="${radius}"></circle>
      <circle class="gauge__fill" cx="50" cy="50" r="${radius}" transform="rotate(-90 50 50)" stroke-dasharray="${circumference.toFixed(2)}" stroke-dashoffset="${(circumference - filled).toFixed(2)}"></circle>
      <text class="gauge__value-text" x="50" y="${pct === null ? 57 : 55}" text-anchor="middle">${pct === null ? "—" : `${pct}%`}</text>
      ${pct === null ? "" : '<text class="gauge__pct" x="50" y="67" text-anchor="middle">FIDUCIA</text>'}
    </svg>`;
  }

  function cardHtml(trend) {
    const cat = categoryOf(trend.category);
    return `<article class="trend-card cat--${cat.key}" data-id="${esc(trend.id)}">
      <div class="trend-card__top">
        ${categoryPillHtml(trend)}
        <span class="trend-card__badges">${badgeHtml(trend)}</span>
      </div>
      <h3 class="trend-card__title"><button class="linklike" type="button" data-action="open" data-id="${esc(trend.id)}">${esc(trend.title)}</button></h3>
      <p class="trend-card__meaning">${esc(trend.meaning)}</p>
      ${miniSignalsHtml(trend)}
      <div class="trend-card__meta">${metaHtml(trend)}</div>
      ${confidenceBarHtml(trend)}
      <div class="vote-row">
        ${voteButtonsHtml(trend)}
        <button class="open-btn" type="button" data-action="open" data-id="${esc(trend.id)}" aria-label="Apri il trend: ${esc(trend.title)}">${icon("arrowRight", 17)}</button>
      </div>
    </article>`;
  }

  function featuredHtml(trend) {
    const cat = categoryOf(trend.category);
    return `<article class="featured cat--${cat.key}" data-id="${esc(trend.id)}">
      <div class="featured__main">
        <div class="featured__top">
          ${categoryPillHtml(trend)}
          ${badgeHtml(trend)}
          <span class="featured__eyebrow">In cima al radar</span>
        </div>
        <h3><button class="linklike" type="button" data-action="open" data-id="${esc(trend.id)}">${esc(trend.title)}</button></h3>
        <p class="featured__meaning">${esc(trend.meaning)}</p>
        ${trend.signals && trend.signals.length ? `<div class="featured__signals"><p class="detail-section-title">Come si riconosce</p>${signalsListHtml(trend)}</div>` : ""}
        <div class="featured__meta">${metaHtml(trend)}</div>
      </div>
      <div class="featured__side">
        ${gaugeHtml(trend)}
        <p class="gauge-label">${esc(confidenceLabel(trend))}</p>
        <p class="gauge-counts">${esc(countsText(trend))}</p>
        <div class="featured__votes">${voteButtonsHtml(trend)}</div>
        <button class="btn btn--paper" type="button" data-action="open" data-id="${esc(trend.id)}">Leggi tutto ${icon("arrowRight", 17)}</button>
      </div>
    </article>`;
  }

  function renderSkeletons() {
    const featured = $("#featured-wrap");
    const grid = $("#trends-grid");
    if (!featured || !grid) return;
    featured.innerHTML = `<div class="featured skeleton-featured" aria-hidden="true">
      <div class="featured__main">
        <span class="sk sk--pill"></span>
        <span class="sk sk--title"></span>
        <span class="sk sk--line"></span>
        <span class="sk sk--line sk--line-80"></span>
        <span class="sk sk--line sk--line-60"></span>
        <div class="sk-row"><span class="sk sk--chip"></span><span class="sk sk--chip"></span><span class="sk sk--chip"></span></div>
        <span class="sk sk--meta"></span>
      </div>
      <div class="featured__side">
        <span class="sk sk--gauge"></span>
        <span class="sk sk--line sk--line-60"></span>
        <span class="sk sk--votes"></span>
        <span class="sk sk--votes"></span>
        <span class="sk sk--button"></span>
      </div>
    </div>`;
    const card = `<div class="trend-card skeleton-card" aria-hidden="true">
      <div class="trend-card__top"><span class="sk sk--pill"></span></div>
      <span class="sk sk--title-sm"></span>
      <span class="sk sk--line"></span>
      <span class="sk sk--line sk--line-80"></span>
      <span class="sk sk--line sk--line-60"></span>
      <div class="sk-row"><span class="sk sk--chip"></span><span class="sk sk--chip"></span></div>
      <span class="sk sk--meta"></span>
      <span class="sk sk--bar"></span>
      <div class="sk-row"><span class="sk sk--votes"></span><span class="sk sk--votes"></span></div>
    </div>`;
    grid.innerHTML = Array.from({ length: 6 }, () => card).join("");
  }

  // ---------------------------------------------------------------------
  // Feed, statistiche, filtri
  // ---------------------------------------------------------------------

  function setFeedError(message) {
    const box = $("#feed-error");
    const text = $("#feed-error-text");
    if (text) text.textContent = message;
    if (box) box.hidden = false;
  }

  function clearFeedError() {
    const box = $("#feed-error");
    if (box) box.hidden = true;
  }

  function renderStatus() {
    const status = $("#feed-status");
    const refreshBtn = $("#refresh-btn");
    if (!status) return;
    if (refreshBtn) refreshBtn.classList.toggle("is-spinning", state.loading);

    if (!state.loaded) {
      status.textContent = state.loading
        ? "Sto accendendo il radar…"
        : (state.error ? "Radar non raggiungibile." : "Sto accendendo il radar…");
      return;
    }
    if (state.loading) {
      status.textContent = "Aggiorno il radar…";
      return;
    }
    if (state.error) {
      status.textContent = "Non riesco ad aggiornare il radar.";
      return;
    }
    const count = state.total;
    let text = `${formatCount(count)} ${count === 1 ? "segnale" : "segnali"} sul radar`;
    if (state.hasMore) text += ` · mostro i primi ${state.trends.length}`;
    status.textContent = text;
  }

  function renderEmptyState({ failure = false } = {}) {
    const box = $("#empty-state");
    if (!box) return;
    const hasFilters = Boolean(state.filters.q || state.filters.category);
    if (failure) {
      box.innerHTML = `<span class="empty__icon" aria-hidden="true">${icon("radar", 28)}</span>
        <h3>Il radar non risponde</h3>
        <p>Non riusciamo a contattare il server. Controlla la connessione e riprova: i tuoi dati non c'entrano.</p>
        <div class="empty__actions"><button class="btn btn--dark" type="button" data-action="retry-feed">Riprova</button></div>`;
    } else if (hasFilters) {
      box.innerHTML = `<span class="empty__icon" aria-hidden="true">${icon("search", 27)}</span>
        <h3>Nessun segnale trovato</h3>
        <p>Prova con un'altra parola oppure togli i filtri. Il prossimo trend potrebbe non essere ancora stato raccontato.</p>
        <div class="empty__actions"><button class="btn btn--dark" type="button" data-action="clear-filters">Azzera i filtri</button><button class="btn btn--paper" type="button" data-open="publish">${icon("plus", 17)} Pubblica un trend</button></div>`;
    } else {
      box.innerHTML = `<span class="empty__icon" aria-hidden="true">${icon("radar", 28)}</span>
        <h3>Il radar è ancora silenzioso</h3>
        <p>Nessuno ha ancora pubblicato un trend. Puoi essere tu il primo: bastano un titolo, due indizi e un po' di coraggio.</p>
        <div class="empty__actions"><button class="btn btn--dark" type="button" data-open="publish">${icon("plus", 17)} Pubblica il primo trend</button></div>`;
    }
    box.hidden = false;
  }

  function renderFeed() {
    const featured = $("#featured-wrap");
    const grid = $("#trends-grid");
    const empty = $("#empty-state");
    if (!featured || !grid || !empty || !state.loaded) return;

    if (!state.trends.length) {
      featured.innerHTML = "";
      grid.innerHTML = "";
      renderEmptyState({ failure: Boolean(state.error) && !state.trends.length });
      return;
    }

    empty.hidden = true;
    const [top, ...rest] = state.trends;
    featured.innerHTML = featuredHtml(top);
    grid.innerHTML = rest.map(cardHtml).join("");
  }

  async function loadFeed({ quiet = false } = {}) {
    const seq = ++state.requestSeq;
    if (!quiet) {
      state.loading = true;
      renderStatus();
    }
    if (!state.loaded) renderSkeletons();

    const params = new URLSearchParams();
    if (state.filters.q) params.set("q", state.filters.q);
    if (state.filters.category) params.set("category", state.filters.category);
    params.set("sort", state.filters.sort);
    params.set("limit", "60");

    try {
      const data = await api(`/trends?${params.toString()}`, { token: state.token, clearOn401: false });
      if (seq !== state.requestSeq) return;
      const list = Array.isArray(data && data.trends) ? data.trends : [];
      list.forEach(rememberTrend);
      state.trends = list;
      state.total = Number(data && data.total) || 0;
      state.hasMore = Boolean(data && data.hasMore);
      state.loaded = true;
      state.error = null;
      clearFeedError();
      renderFeed();
    } catch (error) {
      if (seq !== state.requestSeq) return;
      state.error = error && error.message ? error.message : "Non riusciamo a contattare il radar.";
      setFeedError(state.error);
      if (!state.loaded) {
        $("#featured-wrap").innerHTML = "";
        $("#trends-grid").innerHTML = "";
        renderEmptyState({ failure: true });
      }
    } finally {
      if (seq === state.requestSeq) {
        state.loading = false;
        renderStatus();
      }
    }
  }

  async function loadStats() {
    try {
      const data = await api("/stats");
      state.stats = data;
      const entries = [
        ["stat-trends", data.trends],
        ["stat-votes", data.votes],
        ["stat-students", data.students],
        ["stat-examples", data.examples],
      ];
      entries.forEach(([id, value]) => {
        const element = $(`#${id}`);
        if (element) element.textContent = formatCount(value);
      });
    } catch (_) {
      /* le statistiche non sono essenziali: il radar resta usabile */
    }
  }

  function syncFilterControls() {
    const search = $("#search-input");
    const sort = $("#sort-select");
    if (search && search.value !== state.filters.q) search.value = state.filters.q;
    if (sort && sort.value !== state.filters.sort) sort.value = state.filters.sort;
    $$("#category-chips [data-category]").forEach((chip) => {
      const active = (chip.getAttribute("data-category") || "") === state.filters.category;
      chip.classList.toggle("is-active", active);
      chip.setAttribute("aria-pressed", String(active));
    });
  }

  function resetFilters() {
    state.filters = { q: "", category: "", sort: "trending" };
    syncFilterControls();
  }

  // ---------------------------------------------------------------------
  // Modali: apertura, chiusura, focus
  // ---------------------------------------------------------------------

  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

  function getTopModal() {
    const id = state.modalStack[state.modalStack.length - 1];
    return id ? document.getElementById(id) : null;
  }

  function focusFirstInModal(modal) {
    if (!modal) return;
    const preferred = modal.querySelector("[data-autofocus]");
    const focusables = $$(FOCUSABLE, modal).filter((element) => !element.hidden && element.getClientRects().length > 0);
    const target = preferred || focusables[0] || modal.querySelector(".modal__panel");
    if (!target) return;
    if (!target.matches(FOCUSABLE)) target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
  }

  function openModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    if (!state.modalStack.length) {
      state.lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }
    if (!state.modalStack.includes(id)) state.modalStack.push(id);
    modal.hidden = false;
    document.body.classList.add("modal-open");
    window.requestAnimationFrame(() => focusFirstInModal(getTopModal()));
  }

  function closeModal(id) {
    const modalId = id || state.modalStack[state.modalStack.length - 1];
    if (!modalId) return;
    const modal = document.getElementById(modalId);
    if (modal) modal.hidden = true;
    state.modalStack = state.modalStack.filter((item) => item !== modalId);

    if (modalId === "auth-modal") state.pendingAction = null;
    if (modalId === "confirm-modal") {
      state.confirmCallback = null;
      const confirmError = $("#confirm-error");
      if (confirmError) confirmError.hidden = true;
    }

    if (!state.modalStack.length) {
      document.body.classList.remove("modal-open");
      const target = state.lastFocus;
      state.lastFocus = null;
      if (target && document.contains(target) && typeof target.focus === "function") {
        target.focus({ preventScroll: true });
      }
    } else {
      focusFirstInModal(getTopModal());
    }
  }

  function isModalOpen(id) {
    return state.modalStack.includes(id);
  }

  function trapFocus(event) {
    if (event.key !== "Tab") return;
    const top = getTopModal();
    if (!top) return;
    const focusables = $$(FOCUSABLE, top).filter((element) => !element.hidden && element.getClientRects().length > 0);
    if (!focusables.length) {
      event.preventDefault();
      return;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && (document.activeElement === first || !top.contains(document.activeElement))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function setButtonLoading(button, loading, label = "Attendi…") {
    if (!button) return;
    if (loading) {
      if (!button.dataset.originalHtml) button.dataset.originalHtml = button.innerHTML;
      button.disabled = true;
      button.classList.add("is-loading");
      button.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>${esc(label)}</span>`;
    } else if (button.dataset.originalHtml) {
      button.innerHTML = button.dataset.originalHtml;
      delete button.dataset.originalHtml;
      button.disabled = false;
      button.classList.remove("is-loading");
    }
  }

  function requireAuth(action) {
    if (isAuthed()) {
      action();
      return;
    }
    state.pendingAction = action;
    openAuthModal("login");
  }

  // ---------------------------------------------------------------------
  // Accesso e registrazione
  // ---------------------------------------------------------------------

  function showAuthError(message) {
    const box = $("#auth-error");
    if (!box) return;
    box.textContent = message;
    box.hidden = false;
  }

  function hideAuthError() {
    const box = $("#auth-error");
    if (box) box.hidden = true;
  }

  function setPasswordVisibility(visible) {
    const input = $("#auth-password");
    const toggle = $("#password-toggle");
    if (!input || !toggle) return;
    input.type = visible ? "text" : "password";
    toggle.setAttribute("aria-pressed", String(visible));
    toggle.setAttribute("aria-label", visible ? "Nascondi password" : "Mostra password");
  }

  function setAuthMode(mode) {
    state.authMode = mode === "signup" ? "signup" : "login";
    const signup = state.authMode === "signup";
    $$(".auth-tab").forEach((tab) => {
      tab.setAttribute("aria-selected", String(tab.getAttribute("data-auth-mode") === state.authMode));
    });
    const title = $("#auth-title");
    const subtitle = $("#auth-subtitle");
    const password = $("#auth-password");
    const hint = $("#password-hint");
    const submit = $("#auth-submit");
    if (title) title.textContent = signup ? "Entra a far parte del radar" : "Bentornato sul radar";
    if (subtitle) subtitle.textContent = signup
      ? "Crea un account per pubblicare e votare. Il tuo nome non apparirà mai."
      : "Accedi per votare e pubblicare. Il tuo nome non apparirà mai.";
    if (password) password.setAttribute("autocomplete", signup ? "new-password" : "current-password");
    if (hint) hint.hidden = !signup;
    if (submit) {
      delete submit.dataset.originalHtml;
      submit.classList.remove("is-loading");
      submit.disabled = false;
      submit.textContent = signup ? "Crea account" : "Accedi";
    }
    hideAuthError();
  }

  function openAuthModal(mode = "login") {
    const form = $("#auth-form");
    if (form) form.reset();
    setPasswordVisibility(false);
    setAuthMode(mode);
    openModal("auth-modal");
    window.setTimeout(() => {
      const email = $("#auth-email");
      if (email && isModalOpen("auth-modal")) email.focus({ preventScroll: true });
    }, 80);
  }

  async function handleAuthSubmit(event) {
    event.preventDefault();
    hideAuthError();

    const mode = state.authMode;
    const email = $("#auth-email").value.trim();
    const password = $("#auth-password").value;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      showAuthError("Inserisci un indirizzo email valido.");
      $("#auth-email").focus();
      return;
    }
    if (mode === "signup") {
      if (password.length < 8 || password.length > 128) {
        showAuthError("La password deve avere tra 8 e 128 caratteri.");
        $("#auth-password").focus();
        return;
      }
      if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
        showAuthError("La password deve contenere almeno una lettera e un numero.");
        $("#auth-password").focus();
        return;
      }
    } else if (!password) {
      showAuthError("Inserisci la password.");
      $("#auth-password").focus();
      return;
    }

    const submit = $("#auth-submit");
    setButtonLoading(submit, true, mode === "signup" ? "Creo l'account…" : "Controllo i dati…");

    let data = null;
    try {
      data = await api(`/auth/${mode}`, { method: "POST", body: { email, password } });
    } catch (error) {
      setButtonLoading(submit, false);
      showAuthError(error && error.message ? error.message : "Non siamo riusciti ad accedere. Riprova.");
      return;
    }

    setButtonLoading(submit, false);
    state.token = data.token;
    state.user = data.user;
    saveSession({ token: data.token, user: data.user });
    syncAuthUI();

    const action = state.pendingAction;
    state.pendingAction = null;
    closeModal("auth-modal");
    showToast(mode === "signup" ? "Account creato. Benvenuto sul radar." : "Accesso fatto. Benvenuto di nuovo.");
    loadFeed({ quiet: true });
    loadStats();

    if (action) {
      window.setTimeout(() => {
        Promise.resolve().then(action).catch((error) => {
          showToast(error && error.message ? error.message : "Non è riuscito. Riprova.", "error");
        });
      }, 60);
    }
  }

  // ---------------------------------------------------------------------
  // Pubblicazione di un trend
  // ---------------------------------------------------------------------

  function showPublishError(message) {
    const box = $("#publish-error");
    if (!box) return;
    box.textContent = message;
    box.hidden = false;
  }

  function hidePublishError() {
    const box = $("#publish-error");
    if (box) box.hidden = true;
  }

  function updatePublishCounters() {
    const title = $("#trend-title");
    const meaning = $("#trend-meaning");
    const titleCounter = $("#title-counter");
    const meaningCounter = $("#meaning-counter");
    if (title && titleCounter) titleCounter.textContent = `${title.value.length}/80`;
    if (meaning && meaningCounter) meaningCounter.textContent = `${meaning.value.length}/600`;
  }

  function resetPublishForm() {
    const form = $("#publish-form");
    if (form) form.reset();
    hidePublishError();
    updatePublishCounters();
    const submit = $("#publish-submit");
    if (submit) {
      setButtonLoading(submit, false);
      submit.disabled = false;
      delete submit.dataset.originalHtml;
      submit.textContent = "Pubblica sul radar";
    }
  }

  function openPublish() {
    requireAuth(() => {
      resetPublishForm();
      openModal("publish-modal");
      window.setTimeout(() => {
        const title = $("#trend-title");
        if (title && isModalOpen("publish-modal")) title.focus({ preventScroll: true });
      }, 80);
    });
  }

  function collectPublishPayload() {
    const title = $("#trend-title").value.replace(/\s+/g, " ").trim();
    const categoryInput = $('input[name="category"]:checked');
    const category = categoryInput ? categoryInput.value : "";
    const meaning = $("#trend-meaning").value.replace(/\s+/g, " ").trim();
    const zone = $("#trend-zone").value;
    const signalLines = $("#trend-signals").value.split(/\r?\n/).map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean);

    if (title.length < 4 || title.length > 80) {
      return { ok: false, error: "Il titolo deve avere tra 4 e 80 caratteri.", focus: "#trend-title" };
    }
    if (!Object.prototype.hasOwnProperty.call(CATEGORIES, category)) {
      return { ok: false, error: "Scegli una categoria per il tuo trend.", focus: 'input[name="category"]' };
    }
    if (meaning.length < 15 || meaning.length > 600) {
      return { ok: false, error: "La spiegazione deve avere tra 15 e 600 caratteri.", focus: "#trend-meaning" };
    }
    if (signalLines.length > 3) {
      return { ok: false, error: "Puoi indicare al massimo 3 segnali: uno per riga.", focus: "#trend-signals" };
    }
    if (signalLines.some((line) => line.length > 60)) {
      return { ok: false, error: "Ogni segnale può avere al massimo 60 caratteri.", focus: "#trend-signals" };
    }
    if (!Object.prototype.hasOwnProperty.call(ZONE_LABELS, zone)) {
      return { ok: false, error: "Scegli un luogo valido.", focus: "#trend-zone" };
    }

    return {
      ok: true,
      payload: {
        title,
        category,
        meaning,
        zone,
        signals: [...new Set(signalLines)],
      },
    };
  }

  async function handlePublishSubmit(event) {
    event.preventDefault();
    hidePublishError();

    const collected = collectPublishPayload();
    if (!collected.ok) {
      showPublishError(collected.error);
      const target = collected.focus ? $(collected.focus) : null;
      if (target) target.focus();
      return;
    }

    if (!isAuthed()) {
      state.pendingAction = () => {
        const form = $("#publish-form");
        if (form) form.requestSubmit();
      };
      openAuthModal("login");
      return;
    }

    const submit = $("#publish-submit");
    setButtonLoading(submit, true, "Pubblico…");

    let data = null;
    try {
      data = await api("/trends", {
        method: "POST",
        body: collected.payload,
        token: state.token,
        clearOn401: false,
      });
    } catch (error) {
      setButtonLoading(submit, false);
      if (error && error.status === 401) {
        clearSession();
        showToast("La sessione è scaduta. Accedi di nuovo per pubblicare.", "error");
        state.pendingAction = () => {
          const form = $("#publish-form");
          if (form) form.requestSubmit();
        };
        openAuthModal("login");
      } else {
        showPublishError(error && error.message ? error.message : "Non siamo riusciti a pubblicare il trend. Riprova.");
      }
      return;
    }

    setButtonLoading(submit, false);
    rememberTrend(data.trend);
    state.filters = { q: "", category: "", sort: "recent" };
    syncFilterControls();
    closeModal("publish-modal");
    resetPublishForm();
    showToast("Trend pubblicato sul radar.");
    await loadFeed();
    loadStats();
    openDetail(data.trend.id);
    if (isModalOpen("account-modal")) loadAccount();
  }

  // ---------------------------------------------------------------------
  // Dettaglio del trend
  // ---------------------------------------------------------------------

  function openDetail(id) {
    const trend = state.trendsById.get(id);
    if (!trend) {
      showToast("Questo trend non è più sul radar.", "error");
      loadFeed({ quiet: true });
      return;
    }
    state.detail = { trendId: id, reportOpen: false, reportReason: "spam", reportError: "", reportMessage: "" };
    renderDetail();
    openModal("detail-modal");
    const closeButton = $("#detail-modal .modal__close");
    if (closeButton) window.setTimeout(() => closeButton.focus({ preventScroll: true }), 80);
  }

  function renderDetail() {
    const container = $("#detail-content");
    if (!container) return;
    const trend = state.trendsById.get(state.detail.trendId);
    if (!trend) {
      if (isModalOpen("detail-modal")) closeModal("detail-modal");
      return;
    }

    const detail = state.detail;
    const cat = categoryOf(trend.category);
    const total = trend.stats.total;
    const confirm = trend.stats.confirm;
    const doubt = trend.stats.doubt;
    const yesPct = total ? (confirm / total) * 100 : 0;
    const noPct = total ? (doubt / total) * 100 : 0;

    let insightHtml = "";
    if (trend.authorIsMe) {
      insightHtml = `<div class="own-note">${icon("check", 18)}<span>L'hai pubblicato tu. Non puoi votarlo: lascia decidere gli altri. Puoi eliminarlo qui sotto.</span></div>`;
    } else {
      insightHtml = `<div class="detail-votes">${voteButtonsHtml(trend)}</div>`;
    }

    let footerHtml = "";
    if (trend.authorIsMe) {
      footerHtml = `<div class="detail-footer"><span></span><button class="link-btn link-btn--danger" type="button" data-action="delete-trend" data-id="${esc(trend.id)}">${icon("trash", 15)} Elimina trend</button></div>`;
    } else if (detail.reportMessage) {
      footerHtml = `<div class="detail-footer"><div class="report-success">${icon("check", 17)}<span>${esc(detail.reportMessage)}</span></div></div>`;
    } else {
      const reportBox = detail.reportOpen
        ? `<div class="report-box">
            <label for="report-reason">Perché vuoi segnalarlo?</label>
            <span class="select-wrap">
              <select id="report-reason">
                ${Object.entries(REPORT_REASONS).map(([value, label]) => `<option value="${value}"${detail.reportReason === value ? " selected" : ""}>${esc(label)}</option>`).join("")}
              </select>
              ${icon("arrowRight", 15).replace("class=\"icon\"", "class=\"icon select-wrap__icon\"")}
            </span>
            <button class="btn btn--dark btn--sm" id="report-submit" type="button" data-action="report-submit"${state.reportBusy ? " disabled" : ""}>${state.reportBusy ? '<span class="spinner" aria-hidden="true"></span>Invio…' : "Invia segnalazione"}</button>
            ${detail.reportError ? `<div class="alert alert--error form-alert">${esc(detail.reportError)}</div>` : ""}
            <p class="report-note">Dopo 3 segnalazioni diverse il trend esce dal radar. Usa la segnalazione per spam, offese o dati personali.</p>
          </div>`
        : "";
      footerHtml = `<div class="detail-footer"><button class="link-btn" type="button" data-action="report-toggle" aria-expanded="${detail.reportOpen}">${icon("flag", 15)} ${detail.reportOpen ? "Chiudi segnalazione" : "Segnala questo trend"}</button></div>${reportBox}`;
    }

    container.innerHTML = `<div class="detail-top">
        ${categoryPillHtml(trend)}
        ${badgeHtml(trend)}
      </div>
      <h2 class="detail-title" id="detail-title">${esc(trend.title)}</h2>
      <div class="detail-meta">${metaHtml(trend)}</div>
      <p class="detail-meaning">${esc(trend.meaning)}</p>
      ${trend.signals && trend.signals.length ? `<div class="detail-signals"><p class="detail-section-title">Come si riconosce</p>${signalsListHtml(trend)}</div>` : ""}
      <div class="detail-insight">
        <div class="insight-head"><span>Fiducia dei voti</span><strong>${trend.stats.confidence === null ? "—" : `${trend.stats.confidence}%`}</strong></div>
        <svg class="stack-svg" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">
          <rect class="stack-svg__bg" x="0" y="0" width="100" height="8" rx="4"></rect>
          ${yesPct > 0 ? `<rect class="stack-svg__yes" x="0" y="0" width="${yesPct.toFixed(2)}" height="8" rx="4"></rect>` : ""}
          ${noPct > 0 ? `<rect class="stack-svg__no" x="${yesPct.toFixed(2)}" y="0" width="${noPct.toFixed(2)}" height="8" rx="4"></rect>` : ""}
        </svg>
        <div class="insight-legend">
          <span><span class="legend-dot legend-dot--yes"></span>${confirm} ${confirm === 1 ? "conferma" : "conferme"}</span>
          <span><span class="legend-dot legend-dot--no"></span>${doubt} ${doubt === 1 ? "dubbio" : "dubbi"}</span>
        </div>
        <p class="insight-text">${total ? `${trend.stats.confidence}% di chi ha votato riconosce questo trend.` : "Nessuno ha ancora votato. Puoi iniziare tu, oppure lasciarlo crescere."}</p>
        ${insightHtml}
      </div>
      ${footerHtml}`;
  }

  function markVoteBusy(id, busy) {
    $$(`[data-action="vote"][data-id="${id}"]`).forEach((button) => {
      button.disabled = busy || button.dataset.own === "true";
      button.classList.toggle("is-busy", busy);
    });
  }

  async function handleVote(id, value) {
    if (!isAuthed()) {
      requireAuth(() => handleVote(id, value));
      return;
    }
    const trend = state.trendsById.get(id);
    if (!trend) {
      showToast("Questo trend non è più sul radar.", "error");
      return;
    }
    if (trend.authorIsMe) {
      showToast("Non puoi votare un trend che hai pubblicato tu.", "error");
      return;
    }
    if (state.pendingVotes.has(id)) return;

    const newValue = trend.myVote === value ? 0 : value;
    state.pendingVotes.add(id);
    markVoteBusy(id, true);

    try {
      const data = await api(`/trends/${id}/vote`, {
        method: "PUT",
        body: { value: newValue },
        token: state.token,
        clearOn401: false,
      });
      rememberTrend(data.trend);
      const index = state.trends.findIndex((item) => item.id === id);
      if (index >= 0) state.trends[index] = data.trend;
      renderFeed();
      if (isModalOpen("detail-modal") && state.detail.trendId === id) renderDetail();
      loadFeed({ quiet: true });
      loadStats();
    } catch (error) {
      if (error && error.status === 401) {
        clearSession();
        state.pendingAction = () => handleVote(id, value);
        openAuthModal("login");
        showToast("La sessione è scaduta. Accedi di nuovo per votare.", "error");
      } else if (error && error.status === 404) {
        state.trendsById.delete(id);
        state.trends = state.trends.filter((item) => item.id !== id);
        state.total = Math.max(0, state.total - 1);
        if (isModalOpen("detail-modal")) closeModal("detail-modal");
        renderFeed();
        loadFeed({ quiet: true });
        loadStats();
        showToast(error.message, "error");
      } else {
        showToast(error && error.message ? error.message : "Non siamo riusciti a registrare il voto. Riprova.", "error");
      }
    } finally {
      state.pendingVotes.delete(id);
      markVoteBusy(id, false);
    }
  }

  // ---------------------------------------------------------------------
  // Segnalazioni
  // ---------------------------------------------------------------------

  function toggleReport() {
    state.detail.reportOpen = !state.detail.reportOpen;
    state.detail.reportError = "";
    state.detail.reportMessage = "";
    renderDetail();
    if (state.detail.reportOpen) {
      window.setTimeout(() => {
        const select = $("#report-reason");
        if (select) select.focus({ preventScroll: true });
      }, 40);
    }
  }

  async function handleReportSubmit() {
    const id = state.detail.trendId;
    const trend = state.trendsById.get(id);
    if (!trend) return;

    if (!isAuthed()) {
      state.pendingAction = () => {
        state.detail.reportOpen = true;
        handleReportSubmit();
      };
      openAuthModal("login");
      return;
    }
    if (state.reportBusy) return;

    const reason = Object.prototype.hasOwnProperty.call(REPORT_REASONS, state.detail.reportReason)
      ? state.detail.reportReason
      : "spam";
    state.detail.reportError = "";
    state.detail.reportMessage = "";
    state.reportBusy = true;
    const button = $("#report-submit");
    if (button) {
      button.disabled = true;
      button.innerHTML = '<span class="spinner" aria-hidden="true"></span>Invio…';
    }

    try {
      const data = await api(`/trends/${id}/report`, {
        method: "POST",
        body: { reason },
        token: state.token,
        clearOn401: false,
      });
      state.reportBusy = false;
      if (data.hidden) {
        state.trendsById.delete(id);
        state.trends = state.trends.filter((item) => item.id !== id);
        state.total = Math.max(0, state.total - 1);
        closeModal("detail-modal");
        renderFeed();
        loadFeed({ quiet: true });
        loadStats();
        showToast("Grazie: il trend è stato nascosto dopo le segnalazioni.");
      } else {
        state.detail.reportOpen = false;
        state.detail.reportMessage = data.alreadyReported
          ? "Avevi già segnalato questo trend. Grazie."
          : "Segnalazione inviata. Grazie, la controlliamo.";
        renderDetail();
        showToast(data.alreadyReported ? "Avevi già segnalato questo trend." : "Segnalazione inviata.");
      }
    } catch (error) {
      state.reportBusy = false;
      if (error && error.status === 401) {
        clearSession();
        state.pendingAction = () => {
          state.detail.reportOpen = true;
          handleReportSubmit();
        };
        openAuthModal("login");
        showToast("La sessione è scaduta. Accedi di nuovo per segnalare.", "error");
      } else if (error && error.status === 404) {
        state.trendsById.delete(id);
        state.trends = state.trends.filter((item) => item.id !== id);
        closeModal("detail-modal");
        renderFeed();
        loadFeed({ quiet: true });
        showToast(error.message, "error");
      } else {
        state.detail.reportOpen = true;
        state.detail.reportError = error && error.message ? error.message : "Non siamo riusciti a inviare la segnalazione. Riprova.";
        renderDetail();
      }
    }
  }

  // ---------------------------------------------------------------------
  // Conferma ed eliminazione
  // ---------------------------------------------------------------------

  function openConfirm({ title, text, label = "Conferma", onConfirm }) {
    const titleEl = $("#confirm-title");
    const textEl = $("#confirm-text");
    const button = $("#confirm-ok");
    const errorBox = $("#confirm-error");
    if (titleEl) titleEl.textContent = title;
    if (textEl) textEl.textContent = text;
    if (button) {
      button.textContent = label;
      button.disabled = false;
      button.classList.remove("is-loading");
    }
    if (errorBox) errorBox.hidden = true;
    state.confirmCallback = onConfirm;
    openModal("confirm-modal");
  }

  async function handleConfirmOk() {
    const callback = state.confirmCallback;
    if (!callback) return;
    const button = $("#confirm-ok");
    const errorBox = $("#confirm-error");
    const previousLabel = button ? button.textContent : "";
    if (errorBox) errorBox.hidden = true;
    if (button) {
      button.disabled = true;
      button.innerHTML = '<span class="spinner" aria-hidden="true"></span><span>Attendi…</span>';
    }

    try {
      await callback();
      if (button) {
        button.disabled = false;
        button.textContent = previousLabel;
      }
      if (isModalOpen("confirm-modal")) closeModal("confirm-modal");
    } catch (error) {
      if (button) {
        button.disabled = false;
        button.textContent = previousLabel;
      }
      if (errorBox) {
        errorBox.textContent = error && error.message ? error.message : "Non è riuscito. Riprova.";
        errorBox.hidden = false;
      }
    }
  }

  function requestDeleteTrend(id) {
    const trend = state.trendsById.get(id);
    if (!trend) return;
    openConfirm({
      title: "Eliminare questo trend?",
      text: `«${trend.title}» e i voti ricevuti saranno cancellati per sempre.`,
      label: "Sì, elimina",
      onConfirm: async () => {
        try {
          await api(`/trends/${id}`, { method: "DELETE", token: state.token, clearOn401: false });
        } catch (error) {
          if (error && error.status === 401 && /Accedi/.test(error.message || "")) {
            clearSession();
            throw new Error("La sessione è scaduta. Chiudi, accedi di nuovo e riprova.");
          }
          if (error && error.status === 404) {
            state.trendsById.delete(id);
            state.trends = state.trends.filter((item) => item.id !== id);
            if (isModalOpen("detail-modal")) closeModal("detail-modal");
            renderFeed();
            loadFeed({ quiet: true });
            loadStats();
            return;
          }
          throw error;
        }

        state.trendsById.delete(id);
        state.trends = state.trends.filter((item) => item.id !== id);
        state.total = Math.max(0, state.total - 1);
        if (isModalOpen("detail-modal")) closeModal("detail-modal");
        renderFeed();
        showToast("Trend eliminato dal radar.");
        loadFeed({ quiet: true });
        loadStats();
        if (isModalOpen("account-modal")) await loadAccount();
      },
    });
  }

  // ---------------------------------------------------------------------
  // Profilo
  // ---------------------------------------------------------------------

  function openAccount() {
    if (!isAuthed()) {
      openAuthModal("login");
      return;
    }
    const email = $("#account-email");
    if (email) email.textContent = state.user.email;
    const dangerZone = $("#danger-zone");
    if (dangerZone) dangerZone.open = false;
    const password = $("#delete-account-password");
    if (password) password.value = "";
    const deleteError = $("#delete-account-error");
    if (deleteError) deleteError.hidden = true;
    openModal("account-modal");
    loadAccount();
  }

  async function loadAccount() {
    if (!isAuthed()) {
      if (isModalOpen("account-modal")) closeModal("account-modal");
      openAuthModal("login");
      return;
    }

    state.accountLoading = true;
    const loading = $("#account-loading");
    const content = $("#account-content");
    const errorBox = $("#account-error");
    if (loading) loading.hidden = false;
    if (content) content.hidden = true;
    if (errorBox) errorBox.hidden = true;

    try {
      const data = await api("/me", { token: state.token });
      state.accountLoading = false;
      state.accountData = data;
      if (data && data.user && data.user.email) {
        state.user = { ...state.user, ...data.user };
        saveSession({ token: state.token, user: state.user });
      }
      if (Array.isArray(data.myTrends)) data.myTrends.forEach(rememberTrend);
      renderAccount(data);
    } catch (error) {
      state.accountLoading = false;
      if (loading) loading.hidden = true;
      if (error && error.status === 401) {
        clearSession();
        if (isModalOpen("account-modal")) closeModal("account-modal");
        openAuthModal("login");
        showToast("La sessione è scaduta. Accedi di nuovo.", "error");
        return;
      }
      const errorText = $("#account-error-text");
      if (errorText) errorText.textContent = error && error.message ? error.message : "Non riusciamo a caricare il profilo. Riprova.";
      if (errorBox) errorBox.hidden = false;
    }
  }

  function renderAccount(data) {
    const email = $("#account-email");
    const since = $("#account-since");
    const trendCount = $("#account-trend-count");
    const voteCount = $("#account-vote-count");
    const trendsBox = $("#my-trends");
    const votesBox = $("#my-votes");
    const loading = $("#account-loading");
    const content = $("#account-content");
    const errorBox = $("#account-error");

    if (email) email.textContent = data.user.email;
    if (since) since.textContent = `Nel radar da ${formatMonthYear(data.user.createdAt)}`;
    if (trendCount) trendCount.textContent = formatCount(data.stats.trends);
    if (voteCount) voteCount.textContent = formatCount(data.stats.votes);

    if (trendsBox) {
      if (!data.myTrends.length) {
        trendsBox.innerHTML = `<div class="account-empty">Non hai ancora pubblicato nulla. <button class="link-btn" type="button" data-open="publish">Racconta il primo trend</button></div>`;
      } else {
        trendsBox.innerHTML = data.myTrends.map((trend) => {
          const cat = categoryOf(trend.category);
          return `<div class="account-row cat--${cat.key}">
            <span class="account-row__icon account-row__icon--trend" aria-hidden="true">${icon(cat.icon, 17)}</span>
            <div class="account-row__main">
              <button class="linklike account-row__title" type="button" data-action="open" data-id="${esc(trend.id)}">${esc(trend.title)}</button>
              <span class="account-row__sub">${esc(categoryOf(trend.category).label)} · ${esc(countsText(trend))}</span>
            </div>
            <button class="icon-btn icon-btn--danger" type="button" data-action="delete-trend" data-id="${esc(trend.id)}" aria-label="Elimina il trend: ${esc(trend.title)}">${icon("trash", 17)}</button>
          </div>`;
        }).join("");
      }
    }

    if (votesBox) {
      if (!data.myVotes.length) {
        votesBox.innerHTML = `<div class="account-empty">Non hai ancora votato. Apri un trend dal radar e scegli «Confermo» oppure «Non lo conosco».</div>`;
      } else {
        votesBox.innerHTML = data.myVotes.map((vote) => {
          const yes = vote.value === 1;
          return `<div class="account-row">
            <span class="account-row__icon account-row__icon--${yes ? "yes" : "no"}" aria-hidden="true">${icon(yes ? "check" : "question", 17)}</span>
            <div class="account-row__main">
              <span class="account-row__title">${esc(vote.title)}</span>
              <span class="account-row__sub">${yes ? "Hai confermato questo trend" : "Hai detto: non lo conosco"}</span>
            </div>
          </div>`;
        }).join("");
      }
    }

    if (errorBox) errorBox.hidden = true;
    if (loading) loading.hidden = true;
    if (content) content.hidden = false;
  }

  async function logout() {
    const token = state.token;
    closeMobileNav();
    if (token) {
      try {
        await api("/auth/logout", { method: "POST", token });
      } catch (_) {
        /* il token locale viene comunque rimosso */
      }
    }
    clearSession();
    if (isModalOpen("account-modal")) closeModal("account-modal");
    showToast("Sei uscito dal radar.");
    await loadFeed({ quiet: true });
    loadStats();
  }

  function handleDeleteAccount() {
    const errorBox = $("#delete-account-error");
    const input = $("#delete-account-password");
    if (errorBox) errorBox.hidden = true;
    const password = input ? input.value : "";
    if (!password) {
      if (errorBox) {
        errorBox.textContent = "Inserisci la password per confermare.";
        errorBox.hidden = false;
      }
      if (input) input.focus();
      return;
    }

    openConfirm({
      title: "Eliminare il tuo account?",
      text: "Account, trend pubblicati e voti saranno cancellati per sempre. Non si può annullare.",
      label: "Elimina account",
      onConfirm: async () => {
        try {
          await api("/me", { method: "DELETE", token: state.token, body: { password } });
        } catch (error) {
          if (error && error.status === 401 && /Accedi/.test(error.message || "")) {
            clearSession();
            throw new Error("La sessione è scaduta. Chiudi, accedi di nuovo e riprova.");
          }
          throw error;
        }
        clearSession();
        if (isModalOpen("account-modal")) closeModal("account-modal");
        if (isModalOpen("detail-modal")) closeModal("detail-modal");
        showToast("Account eliminato. I tuoi dati sono stati cancellati.");
        loadFeed();
        loadStats();
      },
    });
  }

  // ---------------------------------------------------------------------
  // Navigazione mobile
  // ---------------------------------------------------------------------

  function closeMobileNav() {
    const nav = $("#mobile-nav");
    const toggle = $("#menu-toggle");
    if (nav) nav.hidden = true;
    if (toggle) {
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "Apri il menu");
    }
  }

  function toggleMobileNav() {
    const nav = $("#mobile-nav");
    const toggle = $("#menu-toggle");
    if (!nav || !toggle) return;
    const willOpen = nav.hidden;
    nav.hidden = !willOpen;
    toggle.setAttribute("aria-expanded", String(willOpen));
    toggle.setAttribute("aria-label", willOpen ? "Chiudi il menu" : "Apri il menu");
  }

  // ---------------------------------------------------------------------
  // Eventi
  // ---------------------------------------------------------------------

  function handleDocumentClick(event) {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    if (target.closest("#mobile-nav a")) closeMobileNav();

    const openControl = target.closest("[data-open]");
    if (openControl) {
      event.preventDefault();
      if (openControl.closest("#mobile-nav")) closeMobileNav();
      const what = openControl.getAttribute("data-open");
      if (what === "publish") openPublish();
      else if (what === "auth") openAuthModal("login");
      else if (what === "account") openAccount();
      return;
    }

    const closeControl = target.closest("[data-close-modal]");
    if (closeControl) {
      const modal = closeControl.closest(".modal");
      if (modal) closeModal(modal.id);
      return;
    }

    const actionControl = target.closest("[data-action]");
    if (actionControl) {
      const action = actionControl.getAttribute("data-action");
      const id = actionControl.getAttribute("data-id");
      switch (action) {
        case "open":
          if (id) openDetail(id);
          break;
        case "vote": {
          const value = Number(actionControl.getAttribute("data-value"));
          if (id && (value === 1 || value === -1)) handleVote(id, value);
          break;
        }
        case "delete-trend":
          if (id) requestDeleteTrend(id);
          break;
        case "report-toggle":
          toggleReport();
          break;
        case "report-submit":
          handleReportSubmit();
          break;
        case "clear-filters":
          resetFilters();
          loadFeed();
          break;
        case "retry-feed":
          loadFeed();
          loadStats();
          break;
        case "logout":
          event.preventDefault();
          logout();
          break;
        default:
          break;
      }
      return;
    }

    if (!target.closest("#mobile-nav") && !target.closest("#menu-toggle")) {
      const nav = $("#mobile-nav");
      if (nav && !nav.hidden) closeMobileNav();
    }
  }

  function handleDocumentKeydown(event) {
    if (event.key === "Escape") {
      const nav = $("#mobile-nav");
      if (nav && !nav.hidden) {
        closeMobileNav();
        return;
      }
      if (state.modalStack.length) {
        event.preventDefault();
        closeModal();
      }
      return;
    }

    if (event.key === "Tab") {
      trapFocus(event);
      return;
    }

    if (event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey && !state.modalStack.length) {
      const active = document.activeElement;
      const typing = active && (
        active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.tagName === "SELECT" || active.isContentEditable
      );
      if (!typing) {
        event.preventDefault();
        closeMobileNav();
        const search = $("#search-input");
        if (search) search.focus();
      }
    }
  }

  function bindEvents() {
    document.addEventListener("click", handleDocumentClick);
    document.addEventListener("keydown", handleDocumentKeydown);
    document.addEventListener("change", (event) => {
      const target = event.target;
      if (target && target.id === "report-reason") {
        state.detail.reportReason = target.value;
        state.detail.reportError = "";
      }
    });

    const menuToggle = $("#menu-toggle");
    if (menuToggle) menuToggle.addEventListener("click", toggleMobileNav);

    const search = $("#search-input");
    if (search) {
      search.addEventListener("input", () => {
        window.clearTimeout(state.searchTimer);
        state.searchTimer = window.setTimeout(() => {
          const value = search.value.replace(/\s+/g, " ").trim();
          if (value === state.filters.q) return;
          state.filters.q = value;
          loadFeed();
        }, 280);
      });
      search.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          window.clearTimeout(state.searchTimer);
          if (search.value) {
            search.value = "";
            if (state.filters.q) {
              state.filters.q = "";
              loadFeed();
            }
          } else {
            search.blur();
          }
        } else if (event.key === "Enter") {
          event.preventDefault();
          window.clearTimeout(state.searchTimer);
          const value = search.value.replace(/\s+/g, " ").trim();
          if (value !== state.filters.q) {
            state.filters.q = value;
            loadFeed();
          }
        }
      });
    }

    const sort = $("#sort-select");
    if (sort) {
      sort.addEventListener("change", () => {
        state.filters.sort = sort.value;
        loadFeed();
      });
    }

    const chips = $("#category-chips");
    if (chips) {
      chips.addEventListener("click", (event) => {
        const target = event.target instanceof Element ? event.target.closest("[data-category]") : null;
        if (!target) return;
        const category = target.getAttribute("data-category") || "";
        if (category === state.filters.category) return;
        state.filters.category = category;
        syncFilterControls();
        loadFeed();
      });
    }

    const refreshBtn = $("#refresh-btn");
    if (refreshBtn) {
      refreshBtn.addEventListener("click", () => {
        loadFeed();
        loadStats();
      });
    }

    const retryBtn = $("#retry-btn");
    if (retryBtn) {
      retryBtn.addEventListener("click", () => {
        loadFeed();
        loadStats();
      });
    }

    const authForm = $("#auth-form");
    if (authForm) authForm.addEventListener("submit", handleAuthSubmit);

    const authTabs = $$(".auth-tab");
    authTabs.forEach((tab, index) => {
      tab.addEventListener("click", () => setAuthMode(tab.getAttribute("data-auth-mode")));
      tab.addEventListener("keydown", (event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        const nextIndex = (index + (event.key === "ArrowRight" ? 1 : -1) + authTabs.length) % authTabs.length;
        const nextTab = authTabs[nextIndex];
        nextTab.focus();
        setAuthMode(nextTab.getAttribute("data-auth-mode"));
      });
    });

    const passwordToggle = $("#password-toggle");
    if (passwordToggle) {
      passwordToggle.addEventListener("click", () => {
        const input = $("#auth-password");
        setPasswordVisibility(input ? input.type === "password" : false);
      });
    }

    const publishForm = $("#publish-form");
    if (publishForm) publishForm.addEventListener("submit", handlePublishSubmit);

    const titleInput = $("#trend-title");
    const meaningInput = $("#trend-meaning");
    if (titleInput) titleInput.addEventListener("input", updatePublishCounters);
    if (meaningInput) meaningInput.addEventListener("input", updatePublishCounters);

    const confirmOk = $("#confirm-ok");
    if (confirmOk) confirmOk.addEventListener("click", handleConfirmOk);

    const accountRetry = $("#account-retry-btn");
    if (accountRetry) accountRetry.addEventListener("click", loadAccount);

    const deleteAccountBtn = $("#delete-account-btn");
    if (deleteAccountBtn) deleteAccountBtn.addEventListener("click", handleDeleteAccount);

    window.addEventListener("scroll", () => {
      const header = $(".site-header");
      if (header) header.classList.toggle("is-scrolled", window.scrollY > 8);
    }, { passive: true });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 860) closeMobileNav();
    });
  }

  async function validateSession() {
    const token = state.token;
    if (!token) return;
    try {
      const data = await api("/me", { token });
      if (state.token !== token) return;
      if (data && data.user) {
        state.user = { ...state.user, ...data.user };
        saveSession({ token, user: state.user });
        syncAuthUI();
      }
    } catch (error) {
      if (error && error.status === 401 && state.token === token) {
        clearSession();
        if (isModalOpen("account-modal")) closeModal("account-modal");
        loadFeed({ quiet: true });
      }
    }
  }

  function init() {
    const saved = loadSession();
    if (saved) {
      state.token = saved.token;
      state.user = saved.user;
    }
    if (REPO_URL) $$("[data-repo-link]").forEach((link) => { link.href = REPO_URL; });
    const year = $("#year");
    if (year) year.textContent = String(new Date().getFullYear());

    syncAuthUI();
    syncFilterControls();
    bindEvents();
    renderSkeletons();
    loadFeed();
    loadStats();
    if (state.token) validateSession();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }

})();
