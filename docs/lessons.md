# Lezioni

- 2026-12-24 — `test/audio.cjs` era rotto dal primo commit e nessuno script lo eseguiva. Ogni file in `test/` deve girare in CI: prima di consegnare, eseguire anche `node --test` sull'intera cartella.
- 2026-12-24 — Su iPhone il caricamento sembrava bloccato: «Pronti» compariva prima della compilazione degli shader. Un indicatore di avanzamento si toglie dopo il primo fotogramma, e prima di pubblicare si misura l'avvio con CPU rallentata (blocchi del thread principale).
- 2026-12-24 — L'abitacolo è stato consegnato senza mani ed è stato l'utente ad accorgersene. Prima di dichiarare fatta una vista, guardare la schermata e chiedersi cosa un pilota si aspetta di vedere.
