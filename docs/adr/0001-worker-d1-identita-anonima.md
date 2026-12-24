# 1. Sfide online con Worker, D1 e identità anonima

Data: 2026-12-24 · Stato: accettata (da confermare dal proprietario)

## Contesto
Fantasma via link, sfida del giorno e lega richiedono di conservare dati tra persone diverse. Il sito è già su Cloudflare.

## Decisione
Un solo Worker accanto ai file statici, database D1 in giurisdizione UE, identificativo casuale del browser di cui il server conserva l'impronta, nomi generati.

## Alternative scartate
- **Account con email o social**: dati personali in più, recupero password, un fornitore in più.
- **Dati nel link, senza server**: un giro non sta in un URL e non permette classifiche.
- **KV**: coerenza ritardata, inadatta a «tre tentativi».
- **Durable Objects**: servono per la gara in diretta, che non è nell'ambito.

## Costo
Schema da migrare se un domani arrivano account. Tempi non verificabili. Identità persa se si svuota il browser. Legame con Cloudflare.
