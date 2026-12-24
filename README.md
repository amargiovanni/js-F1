<div align="center">

# 🏁 Giro di Monaco

**Una monoposto, il circuito cittadino di Monte Carlo e sette avversari. Tutto nel browser.**

### ▶ [Gioca su monaco.margio.uk](https://monaco.margio.uk)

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

## Per farne una droga

| | |
|:-:|:-:|
| ![Safety car dopo un incidente in simulazione](docs/img/incidente.jpg) | ![Il replay ripreso dall’elicottero](docs/img/replay.jpg) |
| **Incidenti veri** e safety car, in simulazione | **Replay** da regia TV |
| ![In gara: punti del bacio al guard rail e la nemesi via radio](docs/img/sfide.jpg) | ![La griglia delle 19 curve con le medaglie](docs/img/curve.jpg) |
| **Bacio al guard rail** e **nemesi** | **Le 19 curve**, a medaglie |

- 🧱 **Bacio al guard rail**: punti per ogni muro sfiorato, moltiplicatore che cresce, un tocco azzera
- 🟣 **Settori** viola e verdi con tempo ideale
- 🥇 **Le 19 curve**: una prova secca per curva, bronzo, argento e oro, ripartenza immediata
- 😈 **La nemesi**: un avversario appena più veloce di te, che ricorda i sorpassi e te li rinfaccia
- 🎙️ **Ingegnere di pista**: legge i tuoi punti di frenata veri
- 🧰 **Garage**: livree, caschi e numeri si sbloccano guidando, mai pagando
- 👻 **Fantasma via link**: mandi il tuo giro, l’amico corre contro la tua auto trasparente
- 📅 **Sfida del giorno**: stessa curva per tutti, tre tentativi, classifica e serie
- 🏆 **Lega tra amici**: un link, una settimana, una classifica
- 🎬 **Replay TV** e **clip verticale** dei 10 secondi migliori, registrata solo sul tuo dispositivo

## Cosa c'è dentro

- 🏎️ **Gara** di 3 giri contro 7 avversari (Tranquilli, Tosti, Spietati) o **giro lanciato** contro il tuo record
- 🧲 **Fisica a quattro ruote**: temperatura gomme, scia, boost ERS, danni
- 🛟 **Aiuti** (ABS, trazione, controsterzo) oppure **simulazione**, con cambio automatico o manuale
- 💥 Solo in simulazione: ala che vola, sospensione piegata, forature, detriti, safety car, riparazione ai box
- 🎥 Cinque telecamere in pista, più teleobiettivo ed elicottero nel replay
- 🔊 Motore, gomme, cordoli, riverbero in galleria e pubblico
- 🎮 Tastiera, touch, gamepad con vibrazione, volante con taratura guidata
- ⚙️ Tre livelli di grafica, che scendono da soli se il dispositivo fatica

## Provalo

```sh
git clone https://github.com/amargiovanni/js-F1.git
cd js-F1
npm ci
npm run dev      # http://localhost:8080, solo il gioco
```

Servono Node 24 o successivo e un browser con **WebGL 2**. three.js e i font sono nel repository: il gioco non contatta server di terzi. Per le sfide online in locale:

```sh
npx wrangler d1 migrations apply js-f1 --local
npx wrangler dev
```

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
| `public/js/main.js` | avvio e ciclo di gioco |
| `public/js/race.js` · `camera.js` · `input.js` | gara · telecamere · comandi |
| `public/js/physics.js` · `track.js` | fisica a quattro ruote · tracciato e muri |
| `public/js/logic.js` | regole pure, condivise col server |
| `public/js/challenge.js` · `crash.js` · `replay.js` · `online.js` | sfide · incidenti · replay e clip · parte online |
| `public/js/world.js` · `nature.js` · `car.js` | città · pubblico e alberi · auto |
| `worker/index.js` · `migrations/` | API (Cloudflare Worker) · database D1 |
| `tools/` | script che generano mappa, modelli, pubblico, alberi, audio e copiano three.js |
| `test/` | prove automatiche |

### Test

```sh
npm ci
npx playwright install chromium

npm run test:tipi        # tipi JSDoc
npm run test:formato     # Prettier
npm run test:logica      # regole, danni, server e migrazioni
npm run test:fisica      # giri di riferimento
npm run test:muri        # fuzz contro i muri
# in Chromium:
for t in gara geometria touch gamepad retro abitacolo sfide incidenti replay online accessibilita regressioni avvio audio; do npm run test:$t; done
```

### Deploy su Cloudflare

Parte da solo quando si pubblica una release GitHub (`.github/workflows/deploy.yml`): il tag deve essere su `main` e uguale alla versione di `package.json`. Applica le migrazioni, pubblica e controlla che il sito serva i file nuovi. Bozze e pre-release non pubblicano nulla.

Servono due segreti del repository (Settings → Secrets and variables → Actions):

- `CLOUDFLARE_API_TOKEN`: token dal modello «Edit Cloudflare Workers», limitato a questo account e alla zona `margio.uk`, con in più il permesso Account → D1 → Edit;
- `CLOUDFLARE_ACCOUNT_ID`: l'identificativo dell'account.

A mano:

```sh
npx wrangler d1 migrations apply js-f1 --remote
npx wrangler deploy
```

`wrangler.jsonc` pubblica `public/` come sito statico e il Worker sulle sole rotte `/api/*`, su `monaco.margio.uk`. Per annullare il database: `migrations/down/`.

## Limiti noti

- Gamepad e volanti sono provati solo con dispositivi simulati nei test.
- I tempi delle classifiche sono dichiarati dal browser: il server controlla solo che siano plausibili.
- Voce, audio e condivisione della clip non sono stati provati su dispositivi veri.
- La sfida del giorno cambia curva, non meteo.

## Documenti

[Progetto](docs/superpowers/specs/2026-12-24-roadmap-todo-design.md) · [piano](docs/superpowers/plans/2026-12-24-roadmap-todo.md) · [esecuzione e prove](docs/superpowers/execution/2026-12-24-roadmap-todo.md) · [sicurezza](docs/security.md) · [segnalare una vulnerabilità](SECURITY.md) · [conformità](compliance/COMPLIANCE.md) · [decisioni](docs/adr/)

Cosa arriva dopo è in [TODO.md](TODO.md); le modifiche in [CHANGELOG.md](CHANGELOG.md).

## Licenza e crediti

Codice sotto [licenza MIT](LICENSE). Mappa, modelli, suoni e caratteri mantengono la propria licenza.

Dati di mappa © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL). Auto: [F1 2022 concept car](https://sketchfab.com/3d-models/47bd9f66d55141958e09b7c75edfdab4) di The_3D_Dude, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), modificata. Elenco completo di materiali e licenze in [CREDITS.md](CREDITS.md).

Piloti, squadre e marchi nel gioco sono inventati. Gioco non ufficiale, senza legami con la Formula 1 o l'Automobile Club de Monaco.
