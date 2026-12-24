# Esecuzione: voci del TODO (2026-12-24)

## Cosa è stato fatto, per fase
| Fase | Commit |
|---|---|
| 1 vendor, divisione di `main.js`, tipi | `ba1c829` |
| 2 regole pure, muri, settori, garage, 3 curve, nemesi, ingegnere | `815c0c6` e precedente |
| 4 incidenti e safety car · replay e clip | `b229d64` · `8553c13` |
| 5 Worker e D1 | `70ca411` |
| 6 accessibilità · correzioni di revisione · documenti | `f47dbf3` · `0ccc3b0` · questo |

## Scostamenti
- Le prove sulle curve durano circa 8-14 secondi, non 15.
- La sfida del giorno non varia il meteo (la pioggia non era nell'ambito).
- L'halo nell'abitacolo non è cambiato: rifatti mani, braccia, volante e specchi.
- L'informativa e il codice della parte online sono stati scritti senza una revisione umana. Aggiornamento del 2026-12-24: il titolare ha accettato l'informativa.
- La spec non nominava il cron di cancellazione e i tetti al database: aggiunti.

## Migrazione e rollback (D1 locale, `wrangler` 4.177.0)
`apply` → 8 oggetti (tabelle e indici); `migrations/down/0001_online.sql` → 0; `apply` → 8.

## Runtime locale (`wrangler dev`)
CSP e header presenti sulla pagina; `_headers` e il sorgente del Worker rispondono 404; scrittura da altra origine 403; oltre il limite 429; il browser contatta solo il sito.

## Revisione
Un agente in sola lettura ha rivisto il ramo (`70ca411`): 11 rilievi. Corretti 1-9 e 11, con prove in `test/regressioni.cjs`, `incidenti.cjs`, `worker.test.mjs`. Il 10 (tempi dichiarati dal browser) resta un limite accettato. Il rilievo 9 (titolo sopra l'auto) è corretto nel codice, senza prova visiva dedicata.

## Prove sull'albero finale del ramo
```
tipi: exit 0, 0 righe ok
formato: exit 0, 0 righe ok
logica: exit 0, 26 righe ok
fisica: exit 0, 0 righe ok
muri: exit 0, 0 righe ok
gara: exit 0, 0 righe ok
geometria: exit 0, 0 righe ok
touch: exit 0, 0 righe ok
gamepad: exit 0, 13 righe ok
retro: exit 0, 0 righe ok
abitacolo: exit 0, 0 righe ok
sfide: exit 0, 19 righe ok
incidenti: exit 0, 12 righe ok
replay: exit 0, 10 righe ok
online: exit 0, 11 righe ok
accessibilita: exit 0, 68 righe ok
regressioni: exit 0, 4 righe ok
```
Cancelli di mandato: il repository non ne dichiara; non eseguiti. CI e verifica sul sito pubblicato: annotate sotto quando avvengono.

## CI (PR #2, commit `79c04bb`)
13 job su 13 passati. `geometria` è stato rilanciato due volte: il mirror apt di Ubuntu scaricava 22 MB in oltre 14 minuti e il job finiva fuori tempo prima di avviare la prova. Nessuna soglia modificata.

## Pubblicazione
PR #2 unita in `main` (`fee38bd`) con 13 job su 13; versione 1.0.0 pubblicata su `monaco.margio.uk` il 2026-12-24. D1 di produzione creato in giurisdizione UE, migrazione applicata (4 tabelle, 4 indici).
- Verificato sul sito: 200, header di sicurezza, 401 senza identificativo, 403 da altra origine, sorgente del Worker 404, gara avviata in Chromium senza errori, solo `monaco.margio.uk` contattato.
- Emerso: cron rifiutato (limite di 5 per account, codice 10072) e `http` senza passaggio a `https`. Corretti nella 1.0.1.

## Aggiunte nella 1.0.1
- Richiesta del proprietario: anteprima dei link sui social. Generata con `node tools/social.cjs`.
- Preparandola è emerso un difetto: un pixel non valido annerisce mezzo schermo attraverso il bloom. Fermato in `guardBloom`; 36 inquadrature di controllo senza macchie. **Non** individuato il materiale che genera il pixel.
- Avvio, segnalato dal proprietario su iPhone. Misura con CPU rallentata 4 volte, viewport 390×763: prima un blocco di 923 ms **dopo** la fine dichiarata del caricamento; dopo la correzione nessun blocco oltre 250 ms in quella fase, durata totale circa uguale (3,1 → 3,0 s). Resta un blocco di circa 0,8 s mentre si costruiscono i palazzi, con l'animazione in movimento. Su iPhone vero: **non verificato**.
- Suite completa sul ramo `fix/data-retention-without-cron`: 18 comandi (con `test:avvio`), tutti con uscita 0. Il controllo dei tipi era fallito sul primo commit del ramo ed è stato corretto nel successivo.

## Rilascio 1.0.1 (2026-12-24)
PR #3 unita (`c94bba5`) con 14 job su 14; tag e release `v1.0.1`; Worker versione `d7368d57`. Sul sito: gioco avviato in Chromium senza errori e senza altri host; fantasma creato, riletto, non cancellabile da un altro identificativo, poi cancellato; pagina e immagine di anteprima servite agli user agent di Facebook, X, LinkedIn, WhatsApp, Slack, Telegram e Discord. Non verificato: la resa dell'anteprima dentro le app.

## Licenza (1.0.2, 2026-12-24)
Il titolare ha chiesto la MIT se compatibile. Controllati i materiali in CREDITS.md: MIT, CC0, CC BY 4.0, OFL 1.1 e ODbL convivono con codice MIT perché restano separati e con la propria licenza. Le licenze di f1-circuits e Terrain Tiles sono state lette alla fonte il 2026-12-24; le altre sono quelle già annotate nei crediti, non rilette.

## Rilascio 1.0.2 (2026-12-24)
Con il sì del proprietario: PR #5 unita (`2cd17c5`) con 15 job su 15; tag e release `v1.0.2`; Worker versione `55ea23cc`. `node --test` sull'intera cartella: 47 su 47. Sul sito: gara avviata in Chromium senza errori e senza altri host, informativa senza «bozza», crediti completi, immagine social 200, API senza identificativo 401.

## Rilascio 1.0.3 (2026-12-24)
- Individuato il materiale che generava i pixel non validi, rimasto ignoto nella 1.0.1: la vernice delle auto. L'ombreggiatura (`mk.r`) veniva estrapolata oltre 1 sui triangoli visti di taglio e la mappa dei riflessi moltiplicava il pixel guasto. Valore limitato e filtro in `guardReflections`; nella scena del traguardo, in locale, i pixel non validi passano da migliaia a zero.
- PR #7 unita (`734958f`) con 15 job su 15; 19 comandi `test:*` su 19 in locale; tag e release `v1.0.3`.
- Primo deploy automatico dalla release (`.github/workflows/deploy.yml`): riuscito, nessuna migrazione da applicare, Worker versione `0c92de67`. Sul sito: i 28 file JavaScript coincidono con il repository, gioco avviato in Chromium senza errori e senza altri host. La scena del traguardo **non** è stata ripetuta sul sito.

## Non verificato
Dispositivi veri, audio e voce a orecchio, condivisione della clip dal telefono, gamepad sui riquadri nuovi (solo simulato), prestazioni, lettore di schermo.
