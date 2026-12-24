# Changelog

## Non rilasciato

### 2026-12-24

- Codice: `main.js` diviso in moduli, formattazione con Prettier, tipi JSDoc controllati in CI.
- three.js e font serviti dal sito: chi gioca non contatta più server di terzi.
- Abitacolo rifatto: guanti con dita, braccia con gomito, volante che gira con lo sterzo, specchietti che riflettono davvero.
- Corretto: in retromarcia l'immagine si bloccava, perché l'audio riceveva una velocità negativa e produceva un valore non valido. Ora c'è la prova `test:retro`, eseguita anche in CI.
- CI: le action sono fissate a uno SHA completo, così un tag spostato non cambia il codice eseguito.
- README rinnovato con screenshot del gioco (`docs/img/`), tabella dei comandi e limiti noti, per presentare il progetto a chi arriva sul repo.
