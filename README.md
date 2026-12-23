# Radar — I trend del Buonarroti

Osservatorio studentesco anonimo dei trend dell'Istituto Tecnico Buonarroti di Trento.
Si pubblica un segnale visto in corridoio (un gesto, un oggetto, una frase), si vota
**Confermo** o **Non lo conosco**, e il radar mostra quanto la scuola riconosce quel trend.

- Sito online: <https://matthiasdantone-3ds.github.io/RadarTrendScuola/>
- Repository: <https://github.com/MatthiasDantone-3DS/RadarTrendScuola>

Progetto studentesco indipendente, **non ufficiale** e non affiliato all'istituto.
I sei trend marcati **Esempio** sono contenuti dimostrativi, non segnalazioni reali.

## Funzioni

- Consultazione anonima del radar: ricerca, filtri per categoria, ordinamento e aggiornamento.
- Registrazione, accesso e uscita con email e password.
- Pubblicazione di un trend con titolo, categoria, significato, segnali e zona.
- Un solo voto per account per trend: **Confermo** (+1), **Non lo conosco** (-1), cambio voto o rimozione.
- I propri trend non si possono votare; si possono eliminare dal dettaglio o dal profilo.
- Segnalazione di un trend; dopo 3 segnalazioni distinte il trend esce dal radar.
- Profilo privato con email, trend pubblicati, voti dati ed eliminazione dell'account con password.
- Interfaccia in italiano, responsive, con menu e finestre a scomparsa su telefono.

## Architettura

```text
Browser (GitHub Pages: solo file statici)
   │  HTTPS, endpoint senza chiavi
   ▼
Supabase Edge Function "api"  ──►  PostgreSQL (Supabase, schema public)
   │  service_role solo lato server
   └─ Argon2id per le password, token di sessione opachi
```

- **Frontend**: HTML, CSS e JavaScript vanilla in `index.html`, `styles.css`, `app.js`, `config.js`.
  Nessun build step. `config.js` contiene solo l'URL pubblico dell'API e il link al repository.
- **API**: `supabase/functions/api/index.ts`, una Edge Function Deno. Espone `/trends`, `/stats`,
  `/auth/signup`, `/auth/login`, `/auth/logout`, `/me`, `/me/trends`, `/me/delete`, voti e segnalazioni.
- **Database**: tabelle `radar_users`, `radar_sessions`, `radar_trends`, `radar_votes`,
  `radar_reports`, `radar_rate_limits`, definite in `supabase/schema.sql`.
- **Font**: Fraunces e Manrope da Google Fonts, con riserva di font di sistema. Tutto il resto
  (icone SVG, stili, script) è locale.

## Sicurezza e privacy

- **Password**: salvate solo come hash **Argon2id** (`t=2`, `m=19456` KiB, `p=1`, `dkLen=32`),
  con sale casuale di 16 byte e formato PHC. La password in chiaro non viene mai salvata.
  Lunghezza 8–128 caratteri, con almeno una lettera e un numero.
- **Sessioni**: token casuali opachi; nel database finisce solo il loro hash SHA-256.
  Il browser conserva il token in `localStorage` (`radar_session_v1`), non la password.
  Logout ed eliminazione account revocano le sessioni.
- **Email privata**: non compare nel feed, nel dettaglio pubblico né nelle risposte pubbliche.
  Le risposte dell'API non includono email altrui, hash o identificativi dell'autore.
- **Nessuna chiave nel browser**: il frontend chiama solo l'Edge Function.
  La chiave `service_role` resta nelle variabili d'ambiente di Supabase.
- **Row Level Security**: attiva su tutte le tabelle, senza policy pubbliche; i privilegi sono
  revocati da `anon` e `authenticated` e concessi solo a `service_role`.
- **Rate limit**: limiti lato server su registrazione, accesso, pubblicazione, voto, segnalazione
  ed eliminazione account; le chiavi sono hash di IP, email o ID utente, mai valori in chiaro.
- **CSP**: `index.html` imposta una Content Security Policy restrittiva: script solo locali, stili
  locali più Google Fonts, font solo da `fonts.gstatic.com`, connessioni solo verso l'API.
  Nessuno script inline.
- Nessun cookie pubblicitario, nessun tracker e nessuna analytics nel sito.

## Struttura dei file

```text
index.html                      pagina unica (home, radar, regole, modali)
styles.css                      stile responsive
app.js                          logica del browser (API, voto, modali, profilo)
config.js                       URL pubblici (nessun segreto)
favicon.svg                     icona
.nojekyll                       impedisce l'elaborazione Jekyll su GitHub Pages
supabase/schema.sql             tabelle, RLS, RPC di rate limit, 6 esempi
supabase/functions/api/index.ts Edge Function dell'API
```

## Avvio locale

Il frontend è statico e usa l'API già pubblicata:

```bash
python3 -m http.server 8080
# aprire http://localhost:8080
```

Per ricreare il backend da zero:

1. Creare un progetto Supabase e eseguire `supabase/schema.sql` nell'SQL Editor.
2. Distribuire `supabase/functions/api/index.ts` come funzione `api`.
   La funzione deve avere `verify_jwt = false`: l'autenticazione è gestita dai token di sessione
   dell'app, non dai JWT Supabase. La funzione usa automaticamente `SUPABASE_URL` e
   `SUPABASE_SERVICE_ROLE_KEY` fornite dall'ambiente Supabase.
3. Aggiornare `apiUrl` in `config.js` con l'indirizzo della nuova funzione.

## Pubblicazione

Il sito è pubblicato con GitHub Pages dal branch `main`, cartella radice.
In **Settings → Pages** del repository: *Deploy from a branch*, branch `main`, cartella `/`.
Il file `.nojekyll` evita l'elaborazione Jekyll.

## Verifiche eseguite

- Test dell'API con chiamate HTTP reali: 36 casi superati (registrazione, duplicati, login
  corretto/errato, sessione, ricerca e filtri, pubblicazione, validazione, voto e cambio voto,
  segnalazioni, permessi, eliminazione trend e account, revoca sessione).
- Verifica nel database: password memorizzate come `$argon2id$...`, nessuna password in chiaro.
- Test nel browser con Playwright contro il backend reale: registrazione di due account,
  pubblicazione, voto **Confermo**, cambio in **Non lo conosco**, rimozione voto, segnalazione,
  eliminazione del proprio trend, eliminazione account con password errata e corretta.
- Controllo visivo e di overflow su desktop (1440 px) e telefono (390 px), menu mobile e
  finestre a scomparsa.
- Al termine delle prove gli account, i trend e i voti di test sono stati rimossi:
  restano i 6 trend di esempio, senza utenti reali.

## Limiti noti

- Non c'è verifica dell'email né recupero password via email: chi dimentica la password
  deve creare un nuovo account.
- Le segnalazioni sono automatiche (3 segnalazioni distinte nascondono il trend); non c'è una
  interfaccia di moderazione manuale.
- I test automatici e visivi sono stati eseguiti su Chromium; Safari e Firefox non sono stati testati.
- I font arrivano da Google Fonts: senza rete il sito funziona, ma usa i font di sistema.
- Il progetto non è un servizio ufficiale dell'Istituto Tecnico Buonarroti di Trento.
