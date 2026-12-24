# Sicurezza

Aggiornato al 2026-12-24, versione 1.0.0.

## Cosa è esposto

- Sito statico `public/` (nessun accesso, nessun account).
- API `/api/*` in un Cloudflare Worker, con database D1.
- La cancellazione dei dati scaduti parte dalle richieste all'API, al massimo una volta l'ora per istanza (niente cron: i 5 gratuiti dell'account sono occupati).

## Flusso dei dati

browser → Cloudflare (sito e API) → D1. Il gioco non chiama altri server. Impostazioni, record e identificativo restano in `localStorage`. Le clip restano sul dispositivo finché chi gioca non le condivide.

## Minacce e controlli

| Minaccia | Controllo | Prova |
|---|---|---|
| Scrivere o cancellare dati altrui | la riga è scelta dall'impronta dell'identificativo, mai da un campo della richiesta | `test/worker.test.mjs` |
| Richiesta da un altro sito | `Origin` obbligatorio e uguale su ogni scrittura | idem |
| Iniezione SQL | solo query parametrizzate; identificativi con formato fisso | idem |
| XSS da dati del server | `textContent`, nessun testo libero (nomi generati), CSP senza script esterni | `test/online.cjs` sotto CSP |
| Abuso di risorse | limiti per IP (30 scritture e 120 letture al minuto), corpo ≤ 80 kB, 5 fantasmi a testa e 5000 in tutto, 5000 leghe, scadenze | `test/worker.test.mjs` |
| Dati nei log | log di invocazione spenti; in errore si registra solo il nome dell'eccezione | idem |
| Catena di fornitura | versioni esatte, lockfile, action fissate a SHA, `contents: read`, three.js copiato nel repo | `npm audit`: 0 |
| Incorniciamento, MIME | `frame-ancestors 'none'`, `nosniff`, HSTS, `Referrer-Policy`, `Permissions-Policy` | verifica con `wrangler dev` |

## OWASP Top 10

Controllo manuale sull'edizione **2021** (quella usata come griglia; non ho verificato se ne esista una successiva).

| Voce | Esito |
|---|---|
| A01 Accessi | per riga, provato; le leghe si leggono con il codice (10 caratteri casuali) |
| A02 Crittografia | TLS di Cloudflare; identificativo da `crypto.getRandomValues`, conservato come SHA-256 |
| A03 Iniezioni | vedi sopra |
| A04 Progetto | **rischio accettato**: i tempi sono dichiarati dal browser |
| A05 Configurazione | `workers_dev` e anteprime spenti, header di sicurezza |
| A06 Componenti | 0 vulnerabilità note alla data |
| A07 Identificazione | identificativo anonimo, nessuna password |
| A08 Integrità | CI con SHA; deploy da release, solo per tag su `main`; token Cloudflare nei segreti di GitHub |
| A09 Registrazione | **carenza nota**: senza log non si indaga un abuso; restano le metriche di Cloudflare |
| A10 SSRF | il Worker non fa richieste in uscita |

## Rischi aperti

0. Se nessuno usa le sfide online, i dati scaduti restano su D1 fino alla richiesta successiva; un fantasma scaduto non è comunque più leggibile.
1. `http://` risponde: il gioco passa da solo a HTTPS, ma il primo caricamento è in chiaro finché sulla zona non si attiva «Always Use HTTPS».
1. Classifiche falsificabili da chi chiama l'API a mano.
2. L'identificativo non si recupera: chi svuota il browser non può più cancellare i propri dati prima della scadenza.
3. Un abuso distribuito su molti IP può esaurire le quote gratuite: le sfide online si fermano, il gioco no.
4. `style-src 'unsafe-inline'` nella CSP, per gli stili scritti nella pagina.
5. Nessuna revisione di sicurezza esterna; una revisione interna fatta da un agente il 2026-12-24.
