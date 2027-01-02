Il modello è definito in `dati/modello/`, un file per tipo di nota; la sintassi è descritta in `dati/README.md`. I test ne verificano la coerenza. Gli utenti possono estenderlo con `_gdr/tipi.yaml`, che contiene solo le differenze e si applica con _Impostazioni → GDR Nucleo → Rileggi_.

## Struttura di una nota

```text
---
tipo: personaggio          tipo della nota, obbligatorio
genere: principale         variante del tipo
in_breve: …                campi e assi
si_trova_in:               relazioni, sempre come elenco di collegamenti
  - "[[Porto Nebbia]]"
svelata: true              proprietà di servizio
---

blocco gdr-scheda          la scheda, sempre in testa e senza contenuto

## Per i giocatori         testo pubblicabile
## Altri titoli            testo libero, riservato al master

blocco gdr-legami          relazioni e collegamenti in arrivo, senza contenuto
```

L'ordine delle proprietà e i titoli aggiuntivi sono liberi. Il plugin legge e modifica soltanto le proprietà che conosce, mantiene le altre e non sposta il testo.

I blocchi con contenuto sono in YAML, a eccezione delle tabelle:

| Blocco         | Nota                 | Contenuto                                                                                                                             |
| -------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `gdr-sessione` | sessione             | `apertura`, `scene` (`testo`, `fatta`), `segreti` (`testo`, `svelato`), `note`, `giocatori`, `prove`, `lasciati`, `contati`, `diario` |
| `gdr-scontro`  | scontro              | `combattenti` (`nome`, `quanti`, `nota`, `voce`, `pf`), `turni`                                                                       |
| `gdr-scene`    | avventura e missione | `scene` (`scena`, `leggi`, `master`, `avversari`, `bottino`, `scontro`)                                                               |
| `gdr-stanze`   | luogo                | `stanze` (`numero`, `nome`, `pianta`, `vista`, `nasconde`, `bottino`, `visitata`)                                                     |
| `gdr-esagoni`  | luogo e mondo        | `terreno`, `km`, `caselle` (`luogo`, `testo`), `fiumi`, `vie` e i progressi del gruppo                                                |
| `gdr-elenco`   | qualsiasi            | `tipo`, `dove` (`campo`, `come`, `valore`), `mostra`, `ordina`, `rovescia`                                                            |
| `gdr-tabella`  | tabella, o qualsiasi | Una voce per riga                                                                                                                     |

Proprietà di servizio più comuni:

| Proprietà                       | Significato                                           |
| ------------------------------- | ----------------------------------------------------- |
| `svelata`, `mappa_svelata`      | La nota, o la sua mappa, è pubblicata per i giocatori |
| `immagine`, `mappa`, `stemma`   | Immagini della nota                                   |
| `aliases`, `tags`               | Soprannomi ed etichette, nel formato di Obsidian      |
| `passi`, `passi_totali`, `ogni` | Orologio: posizione, durata, avanzamento automatico   |
| `statblock`, `name`, `image`    | Proprietà lette da Atlas VTT                          |

L'elenco completo è `RISERVATE` in `src/cuore/modello/chiavi.ts`.

### Stabilità dei nomi

`test/contratto.json` elenca i nomi già presenti nelle note degli utenti: tipi, generi, campi, opzioni, relazioni, assi e campi dei giochi. `npm run check` si interrompe se uno di questi non esiste più. Per rinominarlo o eliminarlo occorre un passaggio in `src/cuore/migrazioni.ts`. I nomi nuovi si aggiungono con `npm run contract`.

## Campi e relazioni

- Un **campo** contiene un valore; una **relazione** indica un'altra nota. Un dato che può avere una nota propria va definito come relazione.
- Ogni campo è definito una sola volta nel vocabolario `campi`. Un tipo può modificarne etichetta, esempio, opzioni e riservatezza, non la struttura.
- Ruolo, motivo e durata di una relazione sono scritti nel testo del collegamento: `[[Corsari|capitano, fino al 1015]]`. Una relazione è considerata conclusa se inizia con «ex» o se la data è trascorsa.

Proprietà delle relazioni:

| Proprietà   | Effetto                                                                |
| ----------- | ---------------------------------------------------------------------- |
| `unico`     | È ammesso un solo valore                                               |
| `esclude`   | Incompatibile con un'altra relazione                                   |
| `catena`    | Transitiva, senza cicli; per esempio luogo contenuto in un altro luogo |
| `per`       | Nome diverso in base al tipo di origine                                |
| `svelabile` | Può comparire nel materiale per i giocatori                            |

## Definizione di un tipo

| Chiave      | Descrizione                                                                                   |
| ----------- | --------------------------------------------------------------------------------------------- |
| `per`       | Campi disponibili solo per alcuni generi. Il prefisso `-` indica un'esclusione                |
| `base`      | Campi mostrati inizialmente. Gli altri si aggiungono dalla rispettiva sezione                 |
| `sezioni`   | Raggruppamento tematico di campi e relazioni. Ogni elemento appartiene a una sola sezione     |
| `linguette` | Raggruppamento delle sezioni, fino a quattro oltre a «Panoramica»                             |
| `assi`      | Scale da 1 a 5 tra due estremi, riservate al master. `generi` ne adatta le parole a un genere |
| `pannelli`  | Meccaniche mostrate nella scheda, implementate in `src/viste/meccaniche.tsx`                  |
| `scheda`    | Immagine, dati brevi e relazioni in evidenza                                                  |
| `voce`      | Il testo è mostrato al centro, tra il riepilogo e i dettagli                                  |
| `domande`   | Campi proposti finché la nota è incompleta                                                    |
| `aggiungi`  | Note collegate che si possono creare dalla scheda                                             |
| `orologio`  | Abilita il conto alla rovescia                                                                |
| `famiglia`  | Categoria mostrata nella Home                                                                 |

I campi di tipo `righe` sono elenchi con stato, salvati come testo: `[x] Bruciano il molo`, `[2/6] Comprare il porto`.

## Profili

`dati/modello/profili.yaml` assegna un'etichetta alle combinazioni di assi, per tipo:

```yaml
profili:
  fazione:
    potere occulto: { se: [notorieta<3, influenza>3], chiede: Quale autorità ufficiale obbedisce senza saperlo? }
```

`se` richiede almeno due condizioni; `per` limita l'etichetta ad alcuni generi o, con il prefisso `-`, ne esclude. I criteri di assi ed etichette sono in testa ai rispettivi file; `test/profilo.test.ts` verifica che ogni combinazione estrema, in ogni genere, abbia un'etichetta. In `_gdr/tipi.yaml` la stessa chiave ne aggiunge altre; un'etichetta lasciata vuota viene rimossa. Le etichette sono calcolate in `src/cuore/profilo.ts`; nella nota resta solo il tag, aggiornato da `src/servizi/profili.ts`.

## Casi particolari

- **Campagne:** le informazioni relative a un gruppo sono nella nota `campagna` (`rapporti`, `svelate`, `scoperti`, `oggi`), quelle comuni nella nota del mondo. `Indice.sovrapponi` le unisce in lettura; la scrittura avviene tramite `Campagne.segna`.
- **Avventure:** missioni e sessioni fanno riferimento all'avventura con la relazione `avventura` e restano note indipendenti.
- **Scene:** l'elenco è nel campo `scene`; testo da leggere, note, avversari e tesoro sono nel blocco `gdr-scene`, riconosciuti dal testo della scena.
- **Diramazioni:** le relazioni `riesce` e `fallisce` tra missioni. `cuore/diramazioni.ts` ne ricava le missioni aperte, in attesa o non raggiungibili, senza modificare `status`.
- **Stanze:** sono salvate nel blocco `gdr-stanze` del luogo. Una stanza può diventare una nota di genere `stanza`.
- **Bottino:** `spartito` registra l'assegnazione degli oggetti; `cassa` i fondi del gruppo.
- **Ereditarietà:** usanze, divieti e leggi sono letti da cultura, popolo, divinità e luoghi superiori tramite `servizi/eredita.ts`, senza essere copiati.

## Migrazioni

`cuore/migrazioni.ts` contiene i passaggi tra le versioni del modello. All'avvio il plugin aggiorna le note e conserva una copia di quelle modificate in `_gdr/copie/`, in formato `.txt`. I campi dei moduli di gioco non sono interessati.

Per rinominare un campo:

1. aggiungere una voce a `CAMPI`, che associa il nome precedente a quello attuale per tipo di nota;
2. aggiungere un passaggio in coda a `PASSI`;
3. eliminare la riga corrispondente da `test/contratto.json` ed eseguire `npm run contract` e `npm run generate:types`.

`CAMPI` è applicato anche a `_gdr/tipi.yaml`, ai filtri salvati, ai blocchi `gdr-elenco` e alle avventure importate, che possono continuare a usare i nomi precedenti.

I collegamenti contenuti in campi di testo e blocchi sono aggiornati da `servizi/manutenzione.ts`. Le viste di `Tutto il mondo.base` sono rigenerate dal modello finché l'utente non le modifica.
