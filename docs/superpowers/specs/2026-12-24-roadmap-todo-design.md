# Le voci del TODO: progetto

Ambito scelto dal proprietario: tutta la sezione «Per farne una droga» (1-10), «Il gioco» 2 e 3
(la 3 solo in simulazione), tutta la sezione «Codice». Poi merge, pubblicazione su
`monaco.margio.uk` e riepilogo via email.

## Criteri di accettazione
1. `main.js` è diviso in moduli per compito; righe leggibili (Prettier); tipi JSDoc controllati in CI.
2. Bacio al guard rail: punti e moltiplicatore crescono con vicinanza e velocità; un tocco azzera.
3. Settori viola e verdi e tempo ideale dalla somma dei settori migliori.
4. 19 curve: prova per curva con bronzo, argento, oro e ripartenza immediata.
5. Nemesi: un avversario tarato appena sopra il giocatore, che ricorda i sorpassi e li richiama.
6. Ingegnere di pista: messaggi da telemetria vera (punti di frenata), voce solo se locale.
7. Garage: livree, caschi e numeri sbloccati guidando; mai a pagamento.
8. Clip automatica: i 10 secondi migliori in verticale, salvabili o condivisibili, senza upload.
9. Replay TV: teleobiettivi, rallentatore, elicottero.
10. Incidenti (solo simulazione): ala che si stacca, detriti, fumo, perdita di carico e assetto
    coerenti con l'urto, safety car.
11. Fantasma via link, sfida del giorno (3 tentativi, classifica giornaliera, serie di giorni),
    lega tra amici: Worker e D1, ogni ingresso validato, nessun accesso in scrittura a dati altrui.
12. Nessuna risorsa di terzi a runtime: three.js e font serviti dal sito.
13. Ogni funzione ha una prova automatica; interfaccia usabile da tastiera, su desktop e telefono.

## Dati personali e norme
- Nessun nome libero, email o account. Il nome pilota è generato da elenchi fissi.
- Identificativo casuale creato nel browser; il server ne conserva solo l'hash SHA-256.
- Nessun indirizzo IP salvato dall'applicazione. Cloudflare lo tratta per servire il sito.
- Conservazione: classifiche del giorno 30 giorni, fantasmi e leghe 90 giorni.
- Base proposta: art. 6(1)(b) GDPR (servizio richiesto dal giocatore). **Bozza da far rivedere.**
- Gioco gratuito, senza profilazione né pubblicità; nessun dato di categorie particolari; possibili
  minori, per questo niente testo libero. DPIA: screening in `compliance/gdpr/`.
- AI Act: l'avversario «nemesi» è logica a regole, non un modello. CRA/PLD/EAA/NIS2: stato in
  `compliance/COMPLIANCE.md`.

## Limiti accettati
- I tempi sono dichiarati dal browser: il server controlla solo la plausibilità. Un utente esperto
  può barare.
- La «sfida del giorno» non varia il meteo: il gioco non ha la pioggia (voce non richiesta).
