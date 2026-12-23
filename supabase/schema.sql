-- RadarTrendScuola - schema database
-- Eseguire su un progetto Supabase nuovo (SQL Editor o `supabase db push`).
-- Tutte le tabelle sono in public ma con RLS attiva e nessuna policy:
-- solo la Edge Function (service_role) può leggerle o scriverle.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tabelle
-- ---------------------------------------------------------------------------

create table public.radar_users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now()
);

create table public.radar_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.radar_users(id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);

create index radar_sessions_user_idx on public.radar_sessions (user_id);
create index radar_sessions_expires_idx on public.radar_sessions (expires_at);

create table public.radar_trends (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references public.radar_users(id) on delete cascade,
  title text not null check (char_length(title) between 4 and 80),
  category text not null check (category in ('oggetti', 'look', 'gesti', 'social', 'musica', 'sport', 'altro')),
  meaning text not null check (char_length(meaning) between 15 and 600),
  zone text not null check (zone in ('tutti', 'aule', 'corridoi', 'cortile', 'bar', 'ingresso', 'fuori', 'online')),
  signals text[] not null default '{}' check (cardinality(signals) <= 3),
  is_example boolean not null default false,
  created_at timestamptz not null default now(),
  hidden_at timestamptz
);

create index radar_trends_created_idx on public.radar_trends (created_at desc);
create index radar_trends_author_idx on public.radar_trends (author_id);

create table public.radar_votes (
  trend_id uuid not null references public.radar_trends(id) on delete cascade,
  user_id uuid not null references public.radar_users(id) on delete cascade,
  value smallint not null check (value in (-1, 1)),
  created_at timestamptz not null default now(),
  primary key (trend_id, user_id)
);

create index radar_votes_trend_idx on public.radar_votes (trend_id);
create index radar_votes_user_idx on public.radar_votes (user_id);

create table public.radar_reports (
  id uuid primary key default gen_random_uuid(),
  trend_id uuid not null references public.radar_trends(id) on delete cascade,
  user_id uuid not null references public.radar_users(id) on delete cascade,
  reason text not null check (reason in ('spam', 'offensivo', 'dati_personali', 'altro')),
  created_at timestamptz not null default now(),
  unique (trend_id, user_id)
);

create index radar_reports_trend_idx on public.radar_reports (trend_id);

create table public.radar_rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  count integer not null default 0
);

-- ---------------------------------------------------------------------------
-- Sicurezza: nessun accesso diretto con anon o authenticated
-- ---------------------------------------------------------------------------

alter table public.radar_users enable row level security;
alter table public.radar_sessions enable row level security;
alter table public.radar_trends enable row level security;
alter table public.radar_votes enable row level security;
alter table public.radar_reports enable row level security;
alter table public.radar_rate_limits enable row level security;

revoke all on table public.radar_users from anon, authenticated;
revoke all on table public.radar_sessions from anon, authenticated;
revoke all on table public.radar_trends from anon, authenticated;
revoke all on table public.radar_votes from anon, authenticated;
revoke all on table public.radar_reports from anon, authenticated;
revoke all on table public.radar_rate_limits from anon, authenticated;

grant all on table public.radar_users to service_role;
grant all on table public.radar_sessions to service_role;
grant all on table public.radar_trends to service_role;
grant all on table public.radar_votes to service_role;
grant all on table public.radar_reports to service_role;
grant all on table public.radar_rate_limits to service_role;

-- Limite richieste atomico. Restituisce true se la richiesta è consentita.
create or replace function public.radar_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  insert into public.radar_rate_limits (key, window_start, count)
  values (p_key, now(), 1)
  on conflict (key) do update
    set count = case
          when public.radar_rate_limits.window_start < now() - make_interval(secs => p_window_seconds)
            then 1
          else public.radar_rate_limits.count + 1
        end,
        window_start = case
          when public.radar_rate_limits.window_start < now() - make_interval(secs => p_window_seconds)
            then now()
          else public.radar_rate_limits.window_start
        end
  returning count into v_count;

  return v_count <= p_limit;
end;
$$;

revoke all on function public.radar_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.radar_rate_limit(text, integer, integer) to service_role;

-- ---------------------------------------------------------------------------
-- Esempi di partenza (badge "Esempio" nell'app, nessun voto)
-- ---------------------------------------------------------------------------

delete from public.radar_trends where is_example = true;

insert into public.radar_trends (id, title, category, meaning, zone, signals, is_example, created_at)
values
  (
    '00000000-0000-4000-8000-000000000001',
    'Elastico nero al polso',
    'oggetti',
    $txt$Non ha un significato ufficiale. Per alcuni è un accessorio, per altri un promemoria: una persona, una promessa o un periodo da ricordare. Il senso vero lo decide chi lo porta.$txt$,
    'tutti',
    array[$sig$Elastico sottile, spesso doppio$sig$, $sig$Portato tutti i giorni$sig$, $sig$A volte con un nodo o un piccolo oggetto$sig$],
    true,
    now() - interval '2 hours'
  ),
  (
    '00000000-0000-4000-8000-000000000002',
    'Cuffie al collo anche senza musica',
    'look',
    $txt$Un dettaglio che si vede spesso tra una lezione e l'altra. Può essere comodità o un modo per dire "sono qui, ma non mi disturbare". Non è una regola: dipende da chi lo porta.$txt$,
    'corridoi',
    array[$sig$Cuffie appoggiate al collo$sig$, $sig$Spesso senza musica accesa$sig$, $sig$Look simile tra più classi$sig$],
    true,
    now() - interval '5 days'
  ),
  (
    '00000000-0000-4000-8000-000000000003',
    'Borraccia piena di adesivi',
    'oggetti',
    $txt$Ogni adesivo racconta un pezzo di strada: gite, concerti, squadre, progetti. Serve a riconoscere la propria borraccia tra quelle uguali e a mostrare un po' di sé senza dire una parola.$txt$,
    'aule',
    array[$sig$Adesivi su tutta la borraccia$sig$, $sig$Spesso raccolti in gita o agli eventi$sig$, $sig$Borracce identiche ma personalizzate$sig$],
    true,
    now() - interval '4 days'
  ),
  (
    '00000000-0000-4000-8000-000000000004',
    'Saluto con il pugno chiuso',
    'gesti',
    $txt$Un modo rapido per salutarsi tra amici, soprattutto quando ci si incrocia in corridoio. Non è una sfida: è solo un'abitudine che si tramanda tra classi e gruppi.$txt$,
    'corridoi',
    array[$sig$Pugno chiuso in avanti$sig$, $sig$Si risponde con lo stesso gesto$sig$, $sig$Tipico del cambio d'ora$sig$],
    true,
    now() - interval '3 days'
  ),
  (
    '00000000-0000-4000-8000-000000000005',
    'Playlist prima dell''interrogazione',
    'musica',
    $txt$Una o due canzoni ascoltate insieme per scaricare la tensione prima di una verifica o di un'interrogazione. Il brano cambia, il rito resta lo stesso.$txt$,
    'aule',
    array[$sig$Stessa canzone ascoltata in gruppo$sig$, $sig$Prima di una verifica o interrogazione$sig$, $sig$Il brano cambia, il rito resta$sig$],
    true,
    now() - interval '2 days'
  ),
  (
    '00000000-0000-4000-8000-000000000006',
    'Zaino con il portachiavi penzolante',
    'look',
    $txt$Un dettaglio facile da notare tra zaini tutti uguali. Spesso è un ricordo, un regalo o un simbolo di un gruppo. Serve anche a riconoscere il proprio zaino in mezzo agli altri.$txt$,
    'ingresso',
    array[$sig$Portachiavi agganciato alla cerniera$sig$, $sig$Spesso peluche o medaglietta$sig$, $sig$Si nota tra zaini uguali$sig$],
    true,
    now() - interval '1 day'
  );
