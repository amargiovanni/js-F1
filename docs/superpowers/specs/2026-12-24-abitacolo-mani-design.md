# Abitacolo: mani, braccia e volante

## Problema
In vista abitacolo le mani sono capsule senza dita, le braccia tubi staccati e il volante non gira.

## Criteri di accettazione
1. Mani guantate con cinque dita che avvolgono le impugnature del volante.
2. Braccia in tuta con gomito, collegate alle mani a ogni angolo di sterzo.
3. Il volante, con display e mani, ruota in proporzione allo sterzo, dal lato giusto.
4. Una prova automatica verifica rotazione e posizione delle mani sul volante.
5. Il file aggiunto pesa meno di 300 KB e non aumenta il costo delle altre viste.
6. Gli specchietti non sono più rettangoli grigi piatti.

## Dati e norme
Nessun dato personale, nessun modello di IA, nessun nuovo servizio esposto. Geometria derivata
da Microsoft Rocketbox `Fire_Male_01` (MIT, già citato in CREDITS.md). GDPR, AI Act, CRA, PLD,
EAA, NIS2 e DPIA: non applicabile a questa modifica, che è solo grafica.

## Scelta
Lo script di bake estrae braccia e guanti, piega le dita e salva un JSON compatto; il gioco
muove le braccia con una cinematica inversa a due segmenti. Scartato: caricare l'FBX a runtime
(pesante) e modellare le dita con primitive (poco realistico).
