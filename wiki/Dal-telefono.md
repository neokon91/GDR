Il vault è compatibile con Obsidian per Android e iOS.

![Home, scheda e sessione su telefono](immagini/telefono.webp)

## Funzioni disponibili

| Funzione                            |     Computer     |     Telefono     |
| ----------------------------------- | :--------------: | :--------------: |
| Creazione e modifica delle note     |        Sì        |        Sì        |
| Sessione, dadi, regole fissate      |        Sì        |        Sì        |
| Catalogo e contenuti personalizzati |        Sì        |        Sì        |
| Mappe a esagoni e piante            |        Sì        |        Sì        |
| Immagini per i giocatori            | Seconda finestra | A schermo intero |
| Atlas VTT                           |        Sì        |        No        |
| Azioni degli avversari              |     In Atlas     |  Nello scontro   |
| Turni e iniziativa                  |     In Atlas     |  Nello scontro   |
| Punti ferita degli avversari        |     In Atlas     |  Nello scontro   |

Le mappe di Atlas sono visibili nelle schede come immagini, con l'elenco dei luoghi.

## Modifica delle note

![Elenco dei campi e modifica di un campo](immagini/telefono-modifica.webp)

Un tocco su un valore della scheda, o su un campo da compilare, apre una finestra dedicata. «Avanti», o il tasto Invio della tastiera, salva e passa al campo successivo; «Cita» inserisce il collegamento a un'altra nota. Le scelte sono mostrate come pulsanti: un secondo tocco rimuove il valore.

«Modifica» elenca tutti i campi con il loro valore, divisi per sezione. Le righe con il segno «+» sono relazioni e collegano altre note. In alto, «Testo» porta al testo della nota e «Immagine» ne sceglie il ritratto o la copertina.

Il comando «Modifica i campi di questa nota» apre la stessa finestra. Nei vault nuovi è nella barra sopra la tastiera; negli altri si aggiunge dalle impostazioni di Obsidian per la barra degli strumenti dei dispositivi mobili.

## Scontri

![Uno scontro dal telefono: punti ferita e azioni](immagini/telefono-scontro.webp)

Nelle note Scontro, «Azioni» apre la scheda rapida di un avversario: attacchi con vantaggio o svantaggio, danni normali o critici, tiri salvezza e ricarica. I valori sono ricavati dal testo delle azioni, anche per i mostri aggiunti dall'utente. Il pulsante compare quando Atlas non è disponibile.

«Avvia i turni» tira l'iniziativa degli avversari, una volta per gruppo; quella dei personaggi si inserisce con il valore comunicato dai giocatori. «Turno successivo» avanza, conta i round e salta gli avversari a 0 punti ferita.

Sotto ogni avversario sono elencati i punti ferita di ciascun esemplare: `-7` sottrae danni, `+5` cura, un numero senza segno sostituisce il valore. Gli esemplari a 0 sono barrati.

## Appunto rapido

Il comando «Appunto rapido nella sessione in corso» apre un campo di testo da qualunque nota. L'appunto è salvato nell'ultima sessione, senza aprirla, e i nomi delle note diventano collegamenti. Se non esiste una sessione, viene creata al salvataggio.

- **Barra di navigazione:** da Obsidian 1.16, in «Impostazioni → Interfaccia → Navigazione», è possibile aggiungere il comando alla barra in basso.
- **Schermata Home, iOS:** nelle impostazioni del plugin, «Collegamenti per il telefono» copia l'indirizzo. Nell'app Comandi rapidi si crea un comando con l'azione «Apri URL», si incolla l'indirizzo e si sceglie «Aggiungi a schermata Home».
- **Schermata Home, Android:** occorre un'app che crei icone da un indirizzo.

Con lo stesso metodo si apre la sessione in corso. Un comando può aggiungere un testo dettato con `&testo=` in fondo all'indirizzo: il testo compare nel campo ed è salvato solo dopo la conferma. Obsidian 1.13 chiede anche il permesso di eseguire l'azione: per non ripeterlo, selezionare «Don't ask again».

## Sincronizzazione

Il vault è una cartella di file e può essere sincronizzato con Obsidian Sync o con un servizio equivalente. Prima di aprire Obsidian su un altro dispositivo occorre attendere il completamento della sincronizzazione, per evitare copie in conflitto della stessa nota. Se ne compaiono, la Home le segnala e [[la gestione del mondo|Gestione-del-mondo]] permette di confrontarle con la nota.

Con Obsidian Sync le impostazioni dei plugin si sincronizzano solo se la voce corrispondente è attiva. In caso contrario GDR riconosce comunque il mondo dalle note e recupera le impostazioni dalla copia conservata in `_gdr/copie`.
