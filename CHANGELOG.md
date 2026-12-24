# Changelog

## [1.0.3] - 2026-12-24

- Corretto: con riflessi attivi le carrozzerie potevano diventare nere con un alone bianco, per esempio in gruppo sul traguardo. L'ombreggiatura della vernice usciva di scala sui triangoli visti di taglio e la mappa dei riflessi moltiplicava il pixel guasto; ora il valore è limitato e la mappa scarta i pixel non validi.
- Il deploy su Cloudflare parte dalla pubblicazione di una release su GitHub.

## [1.0.2] - 2026-12-24

- Licenza MIT per il codice; i materiali di terzi mantengono la loro ([CREDITS.md](CREDITS.md)).
- Crediti: attribuzione completa dei rilievi (Copernicus EU-DEM, USGS, NOAA), prima indicati solo come «Terrain Tiles», anche nel gioco.
- Informativa accettata dal titolare: tolta la dicitura «bozza». Il testo non cambia.
- Prova dell'audio riparata (non partiva per un `require` mancante) e aggiunta alla CI; `foto.cjs`, che è uno strumento, passa da `test/` a `tools/`. `node --test` esegue ora tutta la suite.

## [1.0.1] - 2026-12-24

- La cancellazione dei dati scaduti parte dalle richieste invece che da un cron: l'account ha già usato i 5 cron gratuiti e alla pubblicazione della 1.0.0 la pulizia non si era attivata. Informativa aggiornata.
- Chi arriva sul sito in `http` passa subito a `https`.
- Anteprima dei link sui social: immagine 1200×630 generata dal gioco (`tools/social.cjs`), titolo e descrizione.
- Corretto: un pixel non valido poteva annerire mezzo schermo attraverso il bloom.
- Avvio: la schermata iniziale restava ferma a lungo su «Pronti» (segnalato da iPhone). Shader e immagini si preparano a piccoli passi, la barra mostra l'avanzamento vero e si muove sempre, e la schermata sparisce solo a gioco disegnato.

## [1.0.0] - 2026-12-24

- Corretti dalla revisione prima della pubblicazione: log di invocazione spenti (avrebbero conservato IP e identificativo), limiti di richieste anche in lettura e tetti al database, niente ripetizioni libere nella sfida del giorno, Esc nel replay, gamepad nel replay, detriti dopo il replay, lega scaduta, link fantasma e menu, titolo sopra l’auto dopo il garage, riparazione ad auto distrutta.
- Sfide online facoltative (Worker e D1): fantasma via link, sfida del giorno con tre tentativi, lega settimanale tra amici; nessun nome o account, dati a scadenza e cancellabili.
- Intestazioni di sicurezza (CSP) sulle pagine.
- Replay da regia TV (teleobiettivo, rallentatore, elicottero) e clip verticale dei 10 secondi migliori, registrata e salvata solo sul dispositivo.
- Incidenti veri in modalità simulazione: ala che vola, sospensione piegata, forature, detriti, fumo, safety car con penalità, ritiri e riparazione ai box.
- Sfide: bacio al guard rail a punti, settori viola e verdi con tempo ideale, prove a medaglie sulle 19 curve, nemesi che ricorda i sorpassi, ingegnere di pista sulle frenate, garage sbloccabile solo guidando.
- Codice: `main.js` diviso in moduli, formattazione con Prettier, tipi JSDoc controllati in CI.
- three.js e font serviti dal sito: chi gioca non contatta più server di terzi.
- Abitacolo rifatto: guanti con dita, braccia con gomito, volante che gira con lo sterzo, specchietti che riflettono davvero.
- Corretto: in retromarcia l'immagine si bloccava, perché l'audio riceveva una velocità negativa e produceva un valore non valido. Ora c'è la prova `test:retro`, eseguita anche in CI.
- CI: le action sono fissate a uno SHA completo, così un tag spostato non cambia il codice eseguito.
- README rinnovato con screenshot del gioco (`docs/img/`), tabella dei comandi e limiti noti, per presentare il progetto a chi arriva sul repo.
