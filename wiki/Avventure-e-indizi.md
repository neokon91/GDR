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

Per aggiungere un indizio, selezionare la scena di destinazione e premere «Indizio che conduce qui», quindi indicare la scena in cui si trova. Gli eventi che non dipendono dai giocatori si contrassegnano con «Succede comunque».

## Dettagli delle scene

Selezionando una scena si possono compilare quattro campi facoltativi:

| Campo              | Uso durante il gioco                                  |
| ------------------ | ----------------------------------------------------- |
| Testo da leggere   | Mostrato in evidenza nella linguetta «Gioca»          |
| Note per il master | Visibili solo al master                               |
| Avversari          | «Prepara lo scontro» li inserisce in una nota Scontro |
| Tesoro             | Dopo la scena, può essere assegnato ai personaggi     |

Gli avversari si separano con una virgola e possono indicare la quantità: `scheletri x3, goblin`.

## Diramazioni delle missioni

Lo schema delle diramazioni collega ogni missione a quelle che si aprono in caso di successo o di fallimento.

![Diramazioni delle missioni](immagini/diramazioni.webp)

Selezionare una missione e premere «Se riesce…» o «Se fallisce…», quindi scegliere una missione esistente o scrivere il nome di una nuova. La stessa missione indicata in entrambi i casi si apre comunque.

| Indicazione           | Significato                                            |
| --------------------- | ------------------------------------------------------ |
| In attesa             | Dipende dall'esito di una missione non ancora conclusa |
| Non più raggiungibile | La missione precedente si è conclusa diversamente      |
| Linea più spessa      | Percorso seguito dal gruppo                            |

Le missioni in attesa o non raggiungibili non sono proposte durante la preparazione della sessione. Alla conclusione di una missione, la linguetta «Gioca» elenca quelle che si aprono: «Rendi disponibile» le mostra ai giocatori. Lo stato non cambia mai automaticamente.

Lo schema è disponibile anche nella singola missione, che mostra la propria catena, e nella campagna.

## Dicerie

«Diceria», nella scheda di una missione, propone una voce con cui il gruppo può venirne a sapere e un personaggio dei dintorni che la racconta. Il testo si basa su committente, luogo, avversario e ricompensa della missione e si può modificare.

La diceria diventa un indizio collegato alla missione e noto a chi la racconta. È proposta durante la preparazione della sessione e quando il gruppo si trova in quel luogo.

## Svolgimento

«Comincia l'avventura» rende disponibili le scene tra le proposte della sessione. Una scena risulta giocata quando viene contrassegnata nella linguetta «Gioca». Completate le missioni, «Concludi» registra l'esito nella cronologia.

«Stampa l'avventura», nel menu «⋯» dell'avventura, genera un documento completo per il master, compresi i segreti.

## Condivisione

«Condividi con un master», nello stesso menu, esporta l'avventura in un file nella cartella `Documenti`.

![Selezione delle note da esportare](immagini/condividi.webp)

L'esportazione comprende le note necessarie al gioco, selezionabili singolarmente. Sono esclusi:

- lo stato della campagna: scene giocate, indizi trovati, esiti;
- i contenuti provenienti da un manuale, di cui resta solo il nome.

I testi vengono esportati senza modifiche: prima della condivisione è opportuno verificare eventuali riferimenti al proprio gruppo.

Per importare il file, eseguire il comando «Importa un'avventura» dalla tavolozza dei comandi (Ctrl+P). In caso di nomi già presenti si può scegliere se mantenere le note esistenti o conservare entrambe.
