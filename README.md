<div align="center">

# 🏁 Giro di Monaco

**Una monoposto, il circuito cittadino di Monte Carlo e sette avversari. Tutto nel browser.**

[![Test](https://github.com/amargiovanni/js-F1/actions/workflows/test.yml/badge.svg)](https://github.com/amargiovanni/js-F1/actions/workflows/test.yml)
![three.js](https://img.shields.io/badge/three.js-0.170.0-000?logo=threedotjs&logoColor=white)
![WebGL 2](https://img.shields.io/badge/WebGL-2-990000?logo=webgl&logoColor=white)
![Build](https://img.shields.io/badge/build-nessuna-2ea44f)

![Schermata iniziale: la monoposto in griglia davanti alla scritta Monaco](docs/img/menu.jpg)

[Cosa c'è dentro](#cosa-cè-dentro) · [Provalo](#provalo) · [Comandi](#comandi) · [Sotto il cofano](#sotto-il-cofano) · [Crediti](#crediti)

</div>

## Si spengono i semafori

![Partenza: griglia di otto monoposto e semafori rossi accesi](docs/img/partenza.jpg)

Palazzi, porto, galleria e 19 curve ricostruiti da dati aperti. Da Sainte-Dévote ad Anthony Noghès, passando per il Casinò, il tornantino e le Piscine.

| | |
|:-:|:-:|
| ![Inseguimento verso il Casinò, con la tribuna piena](docs/img/casino.jpg) | ![Sotto la galleria a 270 km/h](docs/img/tunnel.jpg) |
| **Casino**, tribune piene | **Tunnel**, a tutto gas |
| ![Il tornantino visto dalla regia TV](docs/img/fairmont.jpg) | ![Scintille contro il muro alle Piscine](docs/img/piscina.jpg) |
| **Tornantino Fairmont**, regia TV | **Piscine**, un filo troppo stretto |
| ![Vista dall'abitacolo con volante e halo](docs/img/abitacolo.jpg) | ![Vista T-cam in salita a Beau Rivage](docs/img/tcam.jpg) |
| **Abitacolo**, halo e display sul volante | **T-cam**, su per Beau Rivage |

## Cosa c'è dentro

- 🏎️ **Gara** di 3 giri contro 7 avversari (Tranquilli, Tosti, Spietati) o **giro lanciato** contro il tuo record
- 🧲 **Fisica a quattro ruote**: temperatura gomme, scia, boost ERS, danni all'ala anteriore
- 🛟 **Aiuti** (ABS, trazione, controsterzo) oppure **simulazione**, con cambio automatico o manuale
- 🎥 **Cinque telecamere**: inseguimento, T-cam, abitacolo, muso, regia TV
- ⏱️ Classifica in diretta, distacco dal giro migliore, minimappa e nomi delle curve
- 🔊 Motore, gomme, cordoli, riverbero in galleria e pubblico
- 🎮 Tastiera, touch, gamepad con vibrazione, volante con taratura guidata
- ⚙️ Tre livelli di grafica, che scendono da soli se il dispositivo fatica

## Provalo

```sh
git clone https://github.com/amargiovanni/js-F1.git
cd js-F1
npm run dev      # http://localhost:8080
```

Servono Node, un browser con **WebGL 2** e la rete: `npm run dev` scarica `http-server` la prima volta, e il gioco carica three.js da jsDelivr e i font da Google Fonts.

## Comandi

| Azione | Tastiera | Gamepad (Xbox / PlayStation) |
|---|---|---|
| Gas / freno | <kbd>↑</kbd> <kbd>↓</kbd> o <kbd>W</kbd> <kbd>S</kbd> | RT / LT · R2 / L2 |
| Sterzo | <kbd>←</kbd> <kbd>→</kbd> o <kbd>A</kbd> <kbd>D</kbd> | Levetta sinistra |
| Boost ERS | <kbd>Spazio</kbd> o <kbd>Maiusc</kbd> sinistro | A · ✕ |
| Marcia su / giù (manuale) | <kbd>E</kbd> / <kbd>Q</kbd> | RB / LB · R1 / L1 |
| Cambia vista | <kbd>C</kbd> | Y · △ |
| Ripara l'auto | <kbd>R</kbd> | B · ○ |
| Pausa | <kbd>Esc</kbd> o <kbd>P</kbd> | Menu · Options |
| Audio | <kbd>M</kbd> | |

| Il telefono diventa il volante | Ogni comando si prova a schermo |
|:-:|:-:|
| ![Gioco sul telefono in orizzontale: sterzo a sinistra, pedali a destra](docs/img/telefono.jpg) | ![Schermata Comandi con lo schema del gamepad](docs/img/comandi.jpg) |

## Sotto il cofano

[three.js](https://threejs.org) e moduli ES, **nessuna compilazione**: i file di `public/` sono quelli che vanno online.

| Percorso | Contenuto |
|---|---|
| `public/js/main.js` | ciclo di gioco, telecamere, interfaccia |
| `public/js/physics.js` · `track.js` | fisica a quattro ruote · tracciato e muri |
| `public/js/world.js` · `nature.js` · `car.js` | città · pubblico e alberi · auto |
| `public/js/pad.js` · `menu.js` · `audio.js` | gamepad, volanti, vibrazione · schermate · suoni |
| `public/tex/` · `public/world.json` | immagini, modelli e audio pronti · mappa generata |
| `tools/` | script che generano mappa, modelli, pubblico, alberi e audio |
| `test/` | prove automatiche |

### Test

```sh
npm ci
npx playwright install chromium

npm run test:fisica     # giri di riferimento        (solo Node)
npm run test:muri       # fuzz contro i muri         (solo Node)
npm run test:gara       # gara completa              (Chromium)
npm run test:geometria  # geometria della città      (Chromium)
npm run test:touch      # comandi touch              (Chromium)
npm run test:gamepad    # gamepad e volante simulati (Chromium)
npm run test:retro      # retromarcia senza errori    (Chromium)
npm run test:abitacolo  # volante, braccia, specchi   (Chromium)
```

### Deploy su Cloudflare

`wrangler.jsonc` pubblica la cartella `public` come sito statico. Collegando il repo a Cloudflare: nessun comando di build, comando di deploy `npx wrangler deploy`, branch di produzione `main`.

## Limiti noti

- Gamepad e volanti sono provati solo con dispositivi simulati nei test.

Cosa arriva dopo è in [TODO.md](TODO.md); le modifiche in [CHANGELOG.md](CHANGELOG.md).

## Crediti

Dati di mappa © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL). Auto: [F1 2022 concept car](https://sketchfab.com/3d-models/47bd9f66d55141958e09b7c75edfdab4) di The_3D_Dude, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), modificata. Elenco completo di materiali e licenze in [CREDITS.md](CREDITS.md).

Piloti, squadre e marchi nel gioco sono inventati. Gioco non ufficiale, senza legami con la Formula 1 o l'Automobile Club de Monaco.
