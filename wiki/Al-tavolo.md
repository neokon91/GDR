## Preparazione

La linguetta «Prepara» riporta la conclusione della sessione precedente e propone elementi ricavati dal mondo: scene delle avventure in corso, orologi, missioni attive, scontri pronti e personaggi presenti nel luogo in cui si trova il gruppo.

«Rimasto in sospeso» elenca ciò che le sessioni precedenti hanno lasciato aperto:

- scene previste e non giocate, per tre sessioni;
- segreti e indizi non scoperti, anche di molte sessioni prima;
- ricompense dell'ultima sessione non ancora assegnate.

«Riprendi» aggiunge l'elemento alla sessione nuova, «Riprendi tutto» li aggiunge insieme. La × esclude un elemento dall'elenco senza modificare le sessioni precedenti.

## Gioco

La linguetta «Gioca» raccoglie appunti, personaggi in scena, scene, scontri e viaggio. I nomi delle note esistenti diventano collegamenti durante la scrittura.

![Linguetta «Gioca»](immagini/sessione.webp)

- **Scene:** i dettagli compilati nell'avventura compaiono accanto alla scena in corso. «Prepara lo scontro» crea lo scontro con gli avversari indicati.
- **Missioni:** lo stato si aggiorna dalla sessione. Alla conclusione sono elencate le missioni che si aprono.
- **Improvvisa:** genera persone, locande, dicerie, incontri, tesori, inseguimenti e altro; «Tutti i generatori» apre l'elenco completo, descritto in [[Profili, generatori e tabelle|Profili-e-generatori]]. Ogni riga può essere rigenerata singolarmente; «Crea la nota» aggiunge il risultato al mondo.
- **Dividi lo schermo:** nel menu «⋯», affianca la sessione e le note consultate.
- **Prove lunghe e contatori:** registrano successi, fallimenti e tempo reale trascorso, per esempio la durata di una torcia.

I titoli delle sezioni le richiudono e le riaprono: la scelta è conservata per le sessioni successive. «Improvvisa» e «Tabelle» sono inizialmente richiuse. _Impostazioni → GDR Nucleo → Sezioni richiuse_ ripristina la disposizione iniziale.

## Regole e valori del gruppo

![Gruppo, regole fissate e condizioni](immagini/regole.webp)

- **Il gruppo:** punti ferita e valori di uso frequente. I punti ferita accettano un valore assoluto o una variazione, per esempio `-7` o `+5`.
- **Regole e note:** le voci cercate restano fissate da una sessione all'altra. «Stampa» genera fogli A5 con regole e condizioni.
- **Condizioni:** un clic ne mostra il testo.

## Compagni di viaggio

«Viaggia con il gruppo», nel menu «⋯» della scheda, aggiunge un personaggio non giocante o una creatura al gruppo della campagna attiva. Dal riquadro «Il gruppo» della Home, «Aggiungi un compagno» cerca una nota esistente o ne crea una nuova.

I compagni seguono gli spostamenti del gruppo, compaiono tra i personaggi in scena e possono essere trasferiti sulla mappa di Atlas insieme ai personaggi giocanti. In «Chiudi» sono riportati obiettivo e limite morale di ciascuno: «Si avvicina» e «Si allontana» propongono la variazione dell'atteggiamento verso il gruppo, applicata e registrata solo dopo la conferma.

## Accampamento

![Accampamento del gruppo](immagini/accampamento.webp)

«Accampamento», nella sezione «Viaggio ed esplorazione» o dalla ricerca dei comandi, gestisce una notte all'aperto.

- **Turni di guardia:** la notte ha quattro turni. Selezionando un nome lo si sposta al turno successivo o al riposo completo.
- **Notte:** un tiro determina se avviene qualcosa, in base al rischio, e in quale turno. Gli eventi usano creature, tracce e luoghi vicini al gruppo.
- **Intorno al fuoco:** propone una domanda per personaggio, con preferenza per quelle legate ai campi compilati della scheda. La risposta, facoltativa, è annotata nella sessione.
- **Riposo lungo:** elenca ciò che ogni personaggio recupera. Si può escludere chi non ha riposato.

«Concludi la notte» applica il riposo, scrive il riepilogo negli appunti e propone l'avanzamento di un giorno.

## Botteghe e merce rubata

Le note di edifici, quartieri e insediamenti hanno il riquadro «In vendita»: l'assortimento si genera dal catalogo o si scrive a mano, e gli acquisti sono pagati dalla cassa del gruppo. «Il gruppo vende» elenca gli oggetti rivendibili; gioielli e opere d'arte usano il valore indicato nella nota.

- **Rubato:** interruttore della scheda di un oggetto, nella linguetta «Provenienza». Al momento della vendita un tiro determina se l'oggetto è riconosciuto: la probabilità dipende dalla sua notorietà.
- **Acquista merce rubata:** interruttore di edifici e quartieri, nella linguetta «Società». Un ricettatore paga una quota inferiore, un quarto del prezzo in D&D, e riconosce solo gli oggetti celebri.

Se l'oggetto è riconosciuto la vendita non avviene e il fatto è annotato nella sessione. La reputazione peggiora solo dopo conferma.

## Dadi e catalogo nelle note

| Sintassi                     | Risultato                           |
| ---------------------------- | ----------------------------------- |
| `` `dado: 2d6+3` ``          | Pulsante per eseguire il tiro       |
| `` `voce: palla di fuoco` `` | Collegamento alla voce del catalogo |

## Chiusura

- **Riassunto per i giocatori:** comprende le scene giocate, gli indizi trovati e gli appunti selezionati. In fondo riporta la descrizione breve dei personaggi citati, solo se la loro nota è già pubblicata per i giocatori. «Copia per la chat» lo copia come testo semplice.
- **Appunti dei giocatori:** si possono incollare dalla chat e restano separati da quelli del master.
- **Ricompense:** esperienza e monete sono calcolate dagli scontri e dalle missioni e assegnate con un'unica operazione.
- **Avanza il tempo:** mostra in anteprima gli effetti su orologi, scadenze e festività prima di applicarli.
- **Turno delle fazioni:** «Proponi le mosse» suggerisce un'azione per ogni fazione con un obiettivo in corso, a partire da quelle vicine al gruppo.

### Mosse delle fazioni

| Mossa                 | Quando è proposta                              | Effetto alla conferma                                           |
| --------------------- | ---------------------------------------------- | --------------------------------------------------------------- |
| Avanza                | La fazione ha un obiettivo in corso            | Un passo; due se è influente e in posizione salda               |
| Ostacola              | Una fazione nemica ha un obiettivo già avviato | La rivale perde un passo. Più probabile per le fazioni violente |
| Contrasti interni     | La fazione è poco unita                        | L'obiettivo perde un passo                                      |
| Rafforza la posizione | La posizione è debole                          | La posizione torna salda                                        |

Ogni mossa si può confermare, sostituire o scartare. Le note cambiano solo alla conferma, che aggiunge una riga agli appunti della sessione e si può annullare. Le fazioni che avanzano con il calendario sono escluse.
