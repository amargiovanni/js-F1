# Accessibilità (bozza, 2026-12-24)

**Ambito**: tutte le schermate di `monaco.margio.uk`. La guida vera e propria è un gioco d'azione visivo.

## Scansione automatica
`npm run test:accessibilita`: axe-core 4.14.1, regole WCAG 2.0, 2.1 e 2.2 A/AA, su 10 schermate (menu, sfide online, garage, comandi, opzioni, curve, in pista, pausa, fine gara, replay) a 1280×720 e 360×740. Esito: 68 controlli passati, nessuna violazione rilevata.

## Tastiera
Provata **dalla stessa prova automatica** (non a mano): apertura e chiusura dei riquadri con Invio ed Esc, ritorno del fuoco, scelta modalità, partenza, pausa, uscita dal replay.

## Non verificato
- Prova manuale da tastiera e con lettore di schermo.
- Contrasto del testo sopra la scena 3D (axe non lo calcola).
- Contenuti vuoti, lunghi e in errore: coperti solo per classifiche vuote, lega scaduta e server che non risponde.
- Riduzione del movimento e rischio di chinetosi.

## Dichiarazione
Non pubblicata: la norma non risulta applicabile (vedi [stato](../COMPLIANCE.md)) e le verifiche manuali mancano.
