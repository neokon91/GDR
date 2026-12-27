Un modulo definisce campi, tiri e scheda di un regolamento. Quelli inclusi sono in `dati/moduli/`, quelli dell'utente in `_gdr/moduli/`. _Impostazioni → GDR Nucleo → Un altro gioco_ genera un modulo di base.

Un file che inizia con `modifica: dnd55` cambia solo le chiavi indicate del modulo originale e permette di applicare regole della casa.

## Scheda

`schede` è un modello Handlebars che produce Markdown. Le funzioni seguenti omettono i valori assenti:

| Funzione                       | Esempio                                | Risultato              |
| ------------------------------ | -------------------------------------- | ---------------------- |
| `fila`, `righe`                | `{{fila "CA" ca "PF" (su pf pf_max)}}` | **CA** 16 · **PF** 4/9 |
| `su`, `nota`                   | `{{nota pf dadi}}`                     | 21 (6d6)               |
| `mod`, `segno`                 | `{{mod forza}}`                        | +3                     |
| `piu`, `meno`, `per`, `uguale` | `{{piu a b}}`                          | Operazioni e confronto |
| `coppie`, `voci`               | `{{voci "Azioni" azioni}}`             | Titolo ed elenco       |

## Gradi di successo

`gradi` elenca gli esiti dal più raro al più comune, per esempio `{ nome: Successo arduo, se: "<= valore/2" }`. La condizione può usare il totale, `dado` o `valore`; più condizioni si uniscono con «e». `gradi: { margine: 10 }` si applica ai confronti con una difficoltà. `5d6s6` conta i risultati uguali a 6.

## Valori derivati dal mondo

`agganci` definisce i valori che la scheda ricava dalle relazioni:

| Chiave   | Effetto                                     |
| -------- | ------------------------------------------- |
| `prendi` | Copia un campo                              |
| `voce`   | Aggiunge un'azione o un tratto              |
| `somma`  | Usa il valore migliore e aggiunge gli altri |

I valori inseriti manualmente hanno la precedenza e ogni valore derivato indica la propria origine. Negli statblock i valori sono copiati nelle proprietà; `agganci.<gioco>.segno` registra quelli derivati, così da aggiornarli con la fonte.

## Regole numeriche

Difficoltà, valori dei mostri, influenza, terreni e botteghe sono in `regole`, interpretate da `cuore/regole.ts`. I pannelli privi di regole corrispondenti non vengono mostrati. Gli errori sono segnalati nelle impostazioni.

## Raccolte di contenuti

Una raccolta è un file JSON con le chiavi `formato: "gdr-contenuti"`, `versione: 1`, `id`, `nome`, `gioco` e `voci`. Ogni voce contiene `id`, `nome`, `genere`, `riga` e `testo` in Markdown. `tipo` permette di importarla come nota; `gioco` ne contiene i valori.

## Contenuti nel vault

Una nota con la proprietà `catalogo` è una voce del catalogo e non fa parte del mondo. I valori ammessi sono `classe`, `sottoclasse`, `specie`, `background`, `talento`, `incantesimo`, `mostro`, `oggetto`, `equipaggiamento`, `condizione` e `regola`.

I campi di ogni genere sono definiti in `src/cuore/propri.ts`; il blocco delle statistiche dei mostri è interpretato da `src/cuore/blocco.ts`. `manuale` indica la fonte ed esclude la voce dalle esportazioni; `basato_su` conserva l'attribuzione della voce originale.
