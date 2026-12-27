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

## Livelli e incantesimi

| Chiave           | Contenuto                                                                                                                                    |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `regole.livelli` | Livelli con aumento di caratteristica (`aumenti`), livello della `sottoclasse`, del `dono` e `massimo`                                       |
| `regole.magia`   | `caratteristica` di ogni classe; `breve`: classi che recuperano gli slot nel riposo breve; `come`: progressioni per le classi personalizzate |

Le tabelle delle classi sono nel catalogo, in `gioco.progressione`: `aumenti`, `slot`, `trucchetti`, `preparati` e `risorse`. Una risorsa indica `nome`, `quante` per livello (oppure il nome di una caratteristica) e `breve`, il recupero nel riposo breve.

Un incantesimo descrive i propri tiri in `gioco.lancio`:

| Chiave   | Valore                                                                 |
| -------- | ---------------------------------------------------------------------- |
| `come`   | `attacco`, `salvezza` o `cura`                                         |
| `contro` | Caratteristica del tiro salvezza; `meta` se chi riesce subisce la metà |
| `danni`  | Elenco di `dadi` e `tipo`; `mod` aggiunge il modificatore              |
| `piu`    | Incremento per ogni livello di slot superiore                          |
| `cresce` | Trucchetto che aumenta al 5º, 11º e 17º livello                        |
| `volte`  | Numero di attacchi; `raggi` indica come aumentano (`slot` o `livello`) |

In assenza di `lancio`, i valori sono ricavati dal testo.

## Raccolte di contenuti

Una raccolta è un file JSON con le chiavi `formato: "gdr-contenuti"`, `versione: 1`, `id`, `nome`, `gioco` e `voci`. Ogni voce contiene `id`, `nome`, `genere`, `riga` e `testo` in Markdown. `tipo` permette di importarla come nota; `gioco` ne contiene i valori.

## Contenuti nel vault

Una nota con la proprietà `catalogo` è una voce del catalogo e non fa parte del mondo. I valori ammessi sono `classe`, `sottoclasse`, `specie`, `background`, `talento`, `incantesimo`, `mostro`, `oggetto`, `equipaggiamento`, `condizione` e `regola`.

I campi di ogni genere sono definiti in `src/cuore/propri.ts`; il blocco delle statistiche dei mostri è interpretato da `src/cuore/blocco.ts`. `manuale` indica la fonte ed esclude la voce dalle esportazioni; `basato_su` conserva l'attribuzione della voce originale.
