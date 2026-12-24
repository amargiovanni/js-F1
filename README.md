# Giro di Monaco

Gioco di corse 3D nel browser sul circuito cittadino di Monaco: palazzi, porto, galleria e 19 curve ricostruiti da dati aperti. Three.js e moduli ES, nessuna compilazione.

## Provarlo in locale

```sh
npm run dev      # http://localhost:8080
```

Serve un browser con WebGL 2.

## Struttura

- `public/`: il gioco, cioè tutto ciò che va online
  - `js/pad.js` gamepad, volanti e vibrazione; `menu.js` schermate dei comandi
  - `js/main.js` ciclo di gioco, telecamere, interfaccia; `physics.js` fisica a quattro ruote; `track.js` tracciato e muri; `world.js` città; `nature.js` pubblico e alberi; `car.js` auto; `audio.js` suoni
  - `tex/` immagini, modelli e audio già pronti; `world.json` mappa generata
- `tools/`: script che generano mappa, modelli, pubblico, alberi e audio (`tools/data` contiene i dati di partenza della mappa)
- `test/`: prove automatiche di fisica, muri, gara completa, geometria, comandi touch, gamepad e volante

## Test

```sh
npm install
npm run test:fisica && npm run test:muri      # solo Node
npm run test:gara                             # con Chromium di Playwright
```

## Deploy su Cloudflare

`wrangler.jsonc` pubblica la cartella `public` come sito statico. Collegando il repo a Cloudflare: nessun comando di build, comando di deploy `npx wrangler deploy`, branch di produzione `main`.

Crediti e licenze dei materiali: [CREDITS.md](CREDITS.md).
