## Principi

1. **Il nucleo è indipendente dal regolamento.** I valori di gioco sono salvati in `gioco.<id>` o, per le note che sono statblock, tra le proprietà. Un test ne verifica il rispetto.
2. **La nota è l'unica fonte dei dati.** Campi e relazioni sono nel frontmatter; sessioni, scontri e tabelle nei rispettivi blocchi `gdr-…`. Lo stato dell'interfaccia non viene salvato nelle note.
3. **Ogni relazione è registrata una sola volta.** La relazione inversa è calcolata.
4. **Gli errori sono isolati e segnalati.** Un blocco con YAML non valido mostra l'errore e non viene riscritto; il malfunzionamento di un componente non interrompe gli altri.
5. **Le informazioni riservate non vengono esposte.** Il sito include solo le note con `svelata: true` e, di queste, la sezione «Per i giocatori», i campi senza `segreto` e le relazioni `svelabile` tra note pubblicate.
6. **I plugin esterni sono facoltativi.** In assenza di Atlas VTT, Maps o Excalidraw, le funzioni che ne dipendono lo segnalano.

## Componenti del plugin

| File                      | Funzione                                                                |
| ------------------------- | ----------------------------------------------------------------------- |
| `main.tsx`                | Creazione dei servizi, avvio e chiusura                                 |
| `dati-plugin.ts`          | Impostazioni e stato salvati dal plugin                                 |
| `comandi.ts`, `eventi.ts` | Registrazione dei comandi e degli eventi di Obsidian                    |
| `impostazioni.ts`         | Pagina delle impostazioni                                               |
| `obsidian-interno.d.ts`   | Tipi delle funzioni di Obsidian non documentate, tutte facoltative      |
| `cuore/modello/`          | Lettura, unione e interrogazione del modello dati                       |
| `servizi/indice.ts`       | Note del mondo, relazioni dirette e inverse, ricerca                    |
| `servizi/note.ts`         | Unico punto di scrittura delle note                                     |
| `viste/scheda.tsx`        | Scheda di una nota: `lettura*.tsx` la mostrano, `campi.tsx` la modifica |
| `viste/gestione*.tsx`     | Gestione del mondo                                                      |

Il modello e i moduli sono convertiti da YAML durante la compilazione; all'avvio vengono letti solo i file YAML dell'utente.

## Atlas VTT

`src/servizi/atlas.ts` è l'unico punto di integrazione. Usa l'API pubblica di Atlas e scrive direttamente nei suoi file solo nei casi non coperti dall'API:

| Dati                         | Percorso                                    | Momento                                          |
| ---------------------------- | ------------------------------------------- | ------------------------------------------------ |
| Incontri                     | `encounters/` della raccolta                | «Porta in Atlas», «Porta il gruppo in Atlas»     |
| Condizioni e unità di misura | `collection.json`                           | Una sola volta, se la raccolta non ha un sistema |
| Segnaposti dei luoghi        | `pins` della scena                          | «Metti i luoghi sulla mappa»                     |
| Contenuto delle stanze       | Nota del dungeon, tra marcatori `%%gdr:…%%` | A ogni modifica delle stanze                     |
| Modelli di statblock         | `statblock-templates/`                      | All'avvio, se non modificati dall'utente         |

Questi punti vanno verificati a ogni aggiornamento di Atlas, la cui API è ancora in versione 0.

Suddivisione delle responsabilità:

- **GDR** gestisce il mondo, la preparazione, il calcolo della difficoltà, le resistenze e le ricompense.
- **Atlas** gestisce iniziativa, turni, punti ferita e condizioni durante il combattimento. L'API di Atlas 0.26 non espone questi dati: a fine scontro GDR li legge dal file della scena.
- **Statblock:** i personaggi di D&D sono statblock nativi di Atlas. Le proprietà in italiano sono lette da entrambi i plugin tramite il modello in `dati/atlas/`.
- **Missioni:** usano le stesse proprietà di Atlas e nascono nascoste ai giocatori.
- **Dadi:** i tiri usano i dadi 3D di Atlas, se disponibile. I tiri con esito di successo o fallimento sono eseguiti dal plugin.

## Fantasy Map Generator

Il file `.map` resta nel vault nel formato originale. GDR ne riscrive solo nomi e descrizioni.

| File                                | Funzione                                                   |
| ----------------------------------- | ---------------------------------------------------------- |
| `cuore/azgaar/mappa.ts`, `celle.ts` | Lettura dei file `.map` e JSON e ricostruzione delle celle |
| `cuore/azgaar/nascite.ts`           | Conversione degli elementi in note, relazioni e stemmi     |
| `cuore/azgaar/disegno.ts`           | Disegno della mappa                                        |
| `cuore/azgaar/ritorno.ts`           | Scrittura delle modifiche nel file originale               |
| `servizi/azgaar.ts`                 | Importazione, aggiornamento e rimozione                    |

Le note importate sono identificate dalla proprietà `azgaar`, per esempio `citta:12`. `_gdr/azgaar.json` conserva l'ultimo valore importato: un aggiornamento modifica un campo solo se nella nota corrisponde ancora a quel valore. Nessuna nota viene eliminata.

La compatibilità è verificata con la versione 1.165 del generatore. In caso di modifiche al formato, il punto di partenza è `RIGHE` in `mappa.ts`.

## Tempo

La logica è in `cuore/calendario.ts` e `cuore/tempo.ts`. La data corrente è nelle impostazioni del plugin o nella nota della campagna.

- **Orologi:** note con `passi_totali`. `presagi` descrive ogni passo, `ogni` l'intervallo in giorni, `mosso_il` la data dell'ultimo avanzamento.
- **Avanzamento:** gli effetti sono mostrati in anteprima e applicati dopo la conferma.
- **Cronologia:** ricavata dai campi definiti come `data` in ogni tipo. Le date non riconosciute sono elencate separatamente.
