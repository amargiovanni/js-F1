# Abitacolo: mani, braccia e volante

## Problema
In vista abitacolo le mani sono capsule senza dita, le braccia tubi staccati e il volante non gira.

## Criteri di accettazione
1. Mani guantate con cinque dita che avvolgono le impugnature del volante.
2. Braccia in tuta con gomito, collegate alle mani a ogni angolo di sterzo.
3. Il volante, con display e mani, ruota in proporzione allo sterzo, dal lato giusto.
4. Una prova automatica verifica rotazione e posizione delle mani sul volante.
5. Nessun file in più da scaricare e nessun costo aggiunto nelle altre viste.
6. Gli specchietti non sono più rettangoli grigi piatti.

## Dati e norme
Nessun dato personale, nessun modello di IA, nessun nuovo servizio esposto. GDPR, AI Act, CRA, PLD,
EAA, NIS2 e DPIA: non applicabile a questa modifica, che è solo grafica.

## Scelta
Guanti modellati in `car.js` attorno alle impugnature, maniche coniche e cinematica inversa a
due segmenti. Nessun materiale esterno. Provati e scartati: le mani dell'avatar Microsoft
Rocketbox `Fire_Male_01` (polso largo e aperto, illeggibile in prima persona) e le primitive
originali (senza dita).
