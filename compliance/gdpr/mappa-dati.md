# Mappa dei dati (bozza)

| Dato | Dove | Scopo | Base proposta | Conservazione |
|---|---|---|---|---|
| Identificativo casuale (32 esadecimali) | browser; sul server solo SHA-256 | riconoscere le proprie righe | art. 6(1)(b) | browser: finché non si cancella; server: come le righe |
| Nome da pilota generato | non salvato: si ricava dall'impronta | classifiche | art. 6(1)(b) | — |
| Tempo e tentativi della sfida del giorno | D1 `daily` | classifica e serie | art. 6(1)(b) | 30 giorni |
| Fantasma (tempo e traiettoria a 10 Hz) | D1 `ghosts` | sfida via link | art. 6(1)(b) | 90 giorni, al massimo 5 a testa |
| Tempi di lega | D1 `league_times`, `leagues` | classifica tra amici | art. 6(1)(b) | 90 giorni |
| Indirizzo IP | limite di richieste, in memoria di Cloudflare | difesa dagli abusi | art. 6(1)(f) | non salvato dall'applicazione |
| Impostazioni e record locali | `localStorage` | funzionamento del gioco | — (restano sul dispositivo) | finché non si cancellano |

Cancellazione: pulsante «Cancella i miei dati» (`DELETE /api/me`). Accesso: non c'è una funzione di esportazione; le righe si trovano solo conoscendo l'identificativo.

I dati scaduti si cancellano alla prima richiesta all'API dopo la scadenza (al massimo una pulizia l'ora per istanza).
