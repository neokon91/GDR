Una nota Avventura (_Crea → Avventura_) raccoglie missioni, avversari, luoghi, scene e possibili conclusioni. Il suo uso è facoltativo: le missioni possono essere giocate anche singolarmente.

## Schema delle scene

La linguetta «Schema» rappresenta le scene dell'avventura e gli indizi che le collegano. Ogni scena occupa una riga e deve citare almeno un luogo o un personaggio tra doppie parentesi quadre, per esempio `Il banco del [[Mercante di braci]]`. Se la nota citata non esiste, può essere creata selezionando la scena.

![Schema delle scene](immagini/schema.webp)

| Elemento           | Significato                                                      |
| ------------------ | ---------------------------------------------------------------- |
| Linea continua     | Un indizio trovato in una scena conduce a un'altra               |
| Linea tratteggiata | I luoghi delle due scene sono collegati                          |
| Bordo rosso        | Nessun indizio conduce alla scena                                |
| Bordo arancione    | Un solo indizio conduce alla scena. Se ne consigliano almeno tre |

Per aggiungere un indizio, selezionare la scena di destinazione e premere «Un indizio che porta qui», quindi indicare la scena in cui si trova. Gli eventi che non dipendono dai giocatori si contrassegnano con «Succede comunque».

## Svolgimento

«Comincia l'avventura» rende disponibili le scene tra le proposte della sessione. Una scena risulta giocata quando viene contrassegnata nella linguetta «Gioca». Completate le missioni, «Concludi» registra l'esito nella cronologia.

«Stampa l'avventura» genera un documento completo per il master, compresi i segreti.

## Condivisione

«Condividi con un master» esporta l'avventura in un file nella cartella `Documenti`.

![Selezione delle note da esportare](immagini/condividi.webp)

L'esportazione comprende le note necessarie al gioco, selezionabili singolarmente. Sono esclusi:

- lo stato della campagna: scene giocate, indizi trovati, esiti;
- i contenuti provenienti da un manuale, di cui resta solo il nome.

I testi vengono esportati senza modifiche: prima della condivisione è opportuno verificare eventuali riferimenti al proprio gruppo.

Per importare il file, eseguire il comando «Importa un'avventura» dalla tavolozza dei comandi (Ctrl+P). In caso di nomi già presenti si può scegliere se mantenere le note esistenti o conservare entrambe.
