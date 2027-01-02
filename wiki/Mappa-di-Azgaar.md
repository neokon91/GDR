GDR importa i mondi creati con [Fantasy Map Generator](https://azgaar.github.io/Fantasy-Map-Generator/) e mantiene allineate le note e la mappa.

## Importazione

1. In Fantasy Map Generator, scegliere «Save» e poi «machine» per scaricare il file `.map`.
2. In GDR, selezionare «Mappa di Azgaar» al primo avvio oppure «Mappa di Azgaar» nella nota del mondo.
3. Indicare il numero di regni e di città da importare. Gli elementi esclusi restano sulla mappa e possono essere aggiunti in seguito.

Vengono create le note di regni, città, culture, divinità e culti, con stemmi e relazioni. La mappa è associata alla nota del mondo.

Elementi facoltativi:

- **Province**: le suddivisioni dei regni importati.
- **Luoghi notevoli**: rovine, vulcani, miniere, monti sacri, sedi di gilda.
- **Storia**: guerre, battaglie, alleanze e vassallaggi, come eventi datati e collegati ai regni coinvolti. Compaiono nella cronologia. L'anno della mappa è proposto come data del mondo.

## Versioni supportate

L'importazione è verificata con i file prodotti dalle versioni da 1.112 a 1.165, comprese le griglie esagonali, triangolari e a rombi. La storia è disponibile nei file più recenti.

Sono accettati anche i file JSON («Export», «JSON»). La versione «Minimal» non contiene il terreno: mancano l'immagine della mappa, il clima e gli esagoni. Le modifiche alle note si possono riportare soltanto nei file `.map`.

## Sincronizzazione

| Modifica                                   | Effetto                                                                                                                                                             |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mappa modificata nel generatore            | Salvare il file nella cartella `Mappe` sostituendo il precedente. Un avviso propone l'aggiornamento delle note; i testi inseriti dall'utente non vengono modificati |
| Nome o descrizione breve modificati in GDR | Possono essere riportati nel file della mappa. La versione precedente è conservata in `_gdr/copie`                                                                  |
| Confini, strade e terreno                  | Modificabili solo in Fantasy Map Generator                                                                                                                          |

## Mappa accanto alle note

Su computer, il plugin [Fantasy Map Generator](https://github.com/Azgaar/Fantasy-Map-Generator/tree/master/obsidian-plugin) di Azgaar mostra la mappa in un riquadro di Obsidian. È facoltativo, richiede una connessione a internet e si installa seguendo le istruzioni nella sua pagina.

Con il plugin attivo, selezionare «Apri la mappa accanto alle note» nella finestra «Mappa di Azgaar». Da quel momento:

- un clic su città, regni, culture e luoghi notevoli apre la nota corrispondente;
- aprendo una nota, la mappa si sposta sul luogo;
- le modifiche salvate dal riquadro sono rilevate da GDR, che propone l'aggiornamento delle note.

Nelle note vengono scritte le proprietà `fmg_id` e `fmg_map`, usate da quel plugin. Ogni regno è associato alla nota del territorio.

Dopo avere riportato modifiche dalle note alla mappa, ricaricarla nel riquadro con «Reload the map from its file», nel menu «⋯».

## Utilizzo in gioco

«Sposta il gruppo» calcola la distanza sulla mappa e propone i giorni di viaggio. Dalla stessa mappa si possono generare le [[mappe a esagoni|Esagoni]] di una regione.
