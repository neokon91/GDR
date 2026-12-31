# Gestione del mondo

La gestione del mondo riunisce in una schermata la creazione, la compilazione e il controllo delle note. Si apre da «Gestisci», nella Home, dall'icona nella barra laterale o dal comando «Apri la gestione del mondo».

## Tipi e controlli

La colonna di sinistra elenca i tipi di nota con il numero e la completezza media. In fondo, i «Controlli» raccolgono quanto richiede attenzione:

- **Proprietà illeggibili:** note con un errore di scrittura nelle proprietà, con la riga e il motivo. «Correggi» risolve gli errori con una sola soluzione; una copia della nota resta in `_gdr/copie/note`.
- **Copie in conflitto:** versioni diverse della stessa nota conservate dalla sincronizzazione. «Confronta» mostra le differenze campo per campo e permette di recuperare dalla copia quanto serve.
- **Nominate, da creare:** nomi scritti tra `[[ ]]` che non hanno una nota. Scegliendo il tipo, la nota viene creata e aperta per la compilazione.
- **Citate, da collegare:** note che ne citano altre nel testo senza una relazione. Le relazioni possibili si scelgono dall'elenco; quella suggerita dal testo («vi comanda», «rivale di», «ha sede a») è in evidenza. «Applica i legami in evidenza» le assegna tutte in una volta e si annulla in un solo passaggio.
- **Date da verificare:** date che si contraddicono.
- **Elementi mancanti:** per esempio missioni senza committente, fazioni senza obiettivo o indagini con pochi indizi.

Sessioni, tabelle e campagne si gestiscono nelle rispettive schermate.

## Elenco

La casella in alto cerca tra i nomi. Se il nome non esiste, Invio crea la nota nel tipo selezionato.

I filtri mostrano le note da completare, complete o senza collegamenti; l'ordine può seguire completezza, data di modifica, nome o numero di collegamenti.

«Seleziona» permette di agire su più note dello stesso tipo:

- **Assegna il genere** a tutte;
- **Collega a…** la stessa nota, con la stessa relazione, per esempio gli abitanti di un villaggio;
- **Genera il profilo**, un valore per ogni asse ancora vuoto. I valori già scelti non cambiano.

Ogni operazione si annulla in una volta sola.

## Filtri

«Nuovo filtro», nella colonna di sinistra, compone una tabella delle note che soddisfano più condizioni, per esempio i personaggi ostili con ambizione alta che vivono a Porto Nebbia. «Filtra per campo», sopra un elenco, parte dal tipo già selezionato.

- **Condizioni:** si scelgono tra i campi del tipo, compresi quelli del sistema di gioco, le relazioni in entrambe le direzioni, le etichette del profilo e la pubblicazione. Più condizioni «è» sullo stesso campo valgono come alternative; le altre si sommano.
- **Relazioni indirette:** «è, anche indirettamente» segue i passaggi intermedi. Chi sta al molo sta anche nel porto e nella città che lo contengono.
- **Colonne:** un clic sull'intestazione ordina la tabella, un secondo inverte l'ordine.
- **Salvataggio:** con un nome il filtro resta nella colonna di sinistra, con il numero di note aggiornato.

### Elenchi nelle note

«Inserisci in una nota» aggiunge la tabella a una nota, dove resta sempre aggiornata. Lo stesso elenco si crea da «Aggiungi → Elenco filtrato» in una scheda, già impostato sulle note legate a quella aperta, oppure con il comando «Inserisci un elenco filtrato». «Modifica il filtro» cambia condizioni e colonne senza scrivere codice.

«Questa nota», tra i valori di una relazione, indica la nota in cui si trova l'elenco.

Gli elenchi sono riservati al master: non compaiono nel sito dei giocatori. Per viste a schede, raggruppamenti o formule resta disponibile `Tutto il mondo.base`, con le Basi di Obsidian.

## Compilazione

La colonna di destra contiene i campi della nota selezionata, a partire da quelli vuoti. La lampadina propone alcune risposte coerenti con il profilo; «Suggerimenti per tutti i campi» ne propone una per ogni campo vuoto. Seguono le prime righe del testo, dove `[[` propone le note esistenti, i collegamenti e gli assi. Le note citate compaiono con le relazioni possibili. «Precedente» e «Successiva» scorrono l'elenco nell'ordine e con i filtri scelti.

«Apri la scheda» mostra la nota completa, per esempio per aggiungere le scene di un'avventura o i partecipanti di uno scontro.

## Completezza

La percentuale considera il genere, la descrizione breve, le domande e i campi principali del tipo, un testo, almeno un collegamento e il profilo. I campi facoltativi non incidono. È un'indicazione: una comparsa può restare incompleta.

## Schermi stretti

Su telefono, e nelle finestre strette, la scheda sostituisce l'elenco. «Elenco» riporta alla nota da cui si era partiti.
