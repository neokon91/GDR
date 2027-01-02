# Dati del plugin

File YAML inclusi nel plugin durante la compilazione (`strumenti/yaml.mjs`) e letti dagli strumenti. Nessuno contiene testi di manuali non liberi.

| Percorso                  | Contenuto                                                           |
| ------------------------- | ------------------------------------------------------------------- |
| `modello/campi.yaml`      | Vocabolario dei campi: ogni campo è definito una sola volta         |
| `modello/assi.yaml`       | Scale da 1 a 5 tra due poli                                         |
| `modello/profili.yaml`    | Etichette ricavate da combinazioni di assi                          |
| `modello/relazioni.yaml`  | Relazioni tra note, con i tipi ammessi ai due capi                  |
| `modello/tipi/`           | Un file per tipo di nota. L'ordine è in `src/cuore/modello-base.ts` |
| `pacchetti/profondo.yaml` | Tipi facoltativi: cultura, popolo, divinità, epoca e altri          |
| `moduli/`                 | Un file per gioco: campi, tiri, schede e regole in numeri           |
| `aggiunte/`               | Regole facoltative applicabili a qualsiasi gioco                    |
| `atlas/`                  | Modelli di statblock per Atlas VTT                                  |
| `calendario.yaml`         | Calendario predefinito                                              |
| `carattere.yaml`          | Tratti casuali dei personaggi                                       |
| `spunti.yaml`             | Risposte di esempio alle domande delle schede, per tipo e campo     |
| `generatori/`             | Generatori, un file per gruppo. La sintassi è in `tavolo.yaml`      |

## Regole

1. Un campo è un valore, una relazione è un'altra nota. Se il valore può avere una nota propria, è una relazione.
2. Un campo ha lo stesso significato ovunque. Un tipo può cambiarne etichetta, esempio, opzioni e riservatezza, mai la forma.
3. Il testo discorsivo va nella nota. I campi contengono solo ciò che si consulta durante il gioco.
4. Le chiavi sono scritte nelle note degli utenti: non si rinominano senza una migrazione in `src/cuore/migrazioni.ts`. Le etichette si possono cambiare liberamente.
5. Le chiavi sono nomi e descrivono il contenuto del campo: `obiettivo`, non `vuole`. La chiave corrisponde all'etichetta, salvo i casi in cui un tipo la adatta.
6. `status`, `kind` e `rewards` sono in inglese perché sono le proprietà delle missioni di Atlas VTT.

Per estendere il modello in un vault si crea `_gdr/tipi.yaml`, con le chiavi `campi`, `assi`, `relazioni` e `tipi`.

## Chiavi di un campo

| Chiave    | Valore                                                                                      |
| --------- | ------------------------------------------------------------------------------------------- |
| `tipo`    | `testo` (predefinito), `numero`, `si_no`, `scelta`, `scelte` (più di una), `lista`, `righe` |
| `aiuto`   | Esempio mostrato quando il campo è vuoto                                                    |
| `base`    | Visibile anche se vuoto. Può essere un elenco di generi                                     |
| `per`     | Solo per i generi indicati, oppure quando è selezionato il campo `si_no` indicato           |
| `segreto` | Escluso dal materiale per i giocatori                                                       |
| `opzioni` | Elenco, oppure `valore: descrizione`. Obbligatorio per `scelta` e `scelte`                  |
| `libera`  | Con `scelta` e `scelte`: le opzioni sono suggerimenti e si può scrivere altro               |
| `poli`    | Mostra come asse una scelta con cinque opzioni ordinate                                     |

## Chiavi di un tipo

| Chiave                                  | Valore                                                                                                                                                                                   |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `nome`, `icona`, `cartella`, `famiglia` | Nome, icona Lucide, cartella delle note, gruppo in «Crea» e nella Home                                                                                                                   |
| `uno`                                   | Nota unica: non si crea da «Crea» e non si collega                                                                                                                                       |
| `data`                                  | Campo usato dalla cronologia                                                                                                                                                             |
| `vita`                                  | I due campi con la data d'inizio e di fine: nascita e morte, fondazione e scioglimento                                                                                                   |
| `orologio`                              | Il tipo può avere un orologio                                                                                                                                                            |
| `nasce`                                 | Proprietà iniziali della nota                                                                                                                                                            |
| `generi`                                | Varianti del tipo, con la descrizione. `genere` ne cambia l'etichetta                                                                                                                    |
| `stanze`                                | Generi che possono contenere un elenco di stanze                                                                                                                                         |
| `scheda`                                | Panoramica: `riga` valori brevi, `legami` relazioni in alto, `citazione` frase, `forte` riquadri in evidenza, `vista` note collegate, `verso` riquadri in sequenza, `immagine`, `colore` |
| `voce`                                  | `domande` guida per i campi; `aggiungi`: note collegate che si possono creare                                                                                                            |
| `pannelli`                              | Meccaniche mostrate in Panoramica                                                                                                                                                        |
| `linguette`                             | Linguette della scheda, con le sezioni e i pannelli che contengono                                                                                                                       |
| `sezioni`                               | Gruppi di campi e relazioni. Ogni campo è in una sola sezione                                                                                                                            |
| `assi`                                  | Assi del tipo. Con `per`, solo di alcuni generi                                                                                                                                          |
| `campi`                                 | Campi del tipo, dal vocabolario                                                                                                                                                          |

In `sezioni`, `legami` e `vista`, un trattino davanti al nome indica la relazione inversa.
