# Novità

## 0.17.0

**Modello dati**

- I nomi interni di 75 campi sono stati uniformati: ora descrivono il contenuto e corrispondono all'etichetta mostrata, per esempio `obiettivo` al posto di `vuole` e `aggancio` al posto di `gancio`. Al primo avvio le note esistenti sono aggiornate automaticamente; valori e testo non cambiano e una copia delle note modificate resta in `_gdr/copie`.
- I nomi precedenti restano validi in `_gdr/tipi.yaml`, nei filtri salvati, nei blocchi `gdr-elenco` e nelle avventure importate. Le query scritte a mano per altri plugin, come Dataview, vanno aggiornate.

**Correzioni**

- Rimozione di una mappa di Azgaar: le note che non è stato possibile spostare nel cestino sono elencate tra quelle rimaste.
- Riepilogo del master: complicazione e minaccia delle avventure sono di nuovo incluse.

**Sviluppo**

- Il modello e i moduli di gioco sono convertiti da YAML durante la compilazione e non più a ogni avvio.
- Componenti, servizi e test di grandi dimensioni suddivisi per responsabilità. Le regole ESLint si applicano anche a strumenti e test.

## 0.16.0

**Novità**

- Modifica da telefono e tablet: un tocco su un valore lo apre in una finestra dedicata, sopra la tastiera, con le opzioni come pulsanti, i suggerimenti e «Avanti» per passare al campo successivo. «Modifica» mostra tutti i campi della nota con il loro valore, le relazioni e l'accesso a testo e immagine.
- Comando «Modifica i campi di questa nota». Nei vault nuovi è presente nella barra sopra la tastiera, insieme a collegamenti, creazione di note e appunto rapido.
- Compagni di viaggio: «Viaggia con il gruppo», nel menu di personaggi e creature, li aggiunge al gruppo della campagna attiva. Seguono gli spostamenti, compaiono fra i personaggi in scena e, alla chiusura della sessione, il loro atteggiamento cambia solo dopo conferma, tenendo conto di obiettivo e limite morale.
- Accampamento: turni di guardia, evento notturno secondo il rischio, domande per i personaggi ricavate dalle schede e riposo lungo per tutto il gruppo. La notte è annotata nella sessione e si annulla in un'unica operazione.
- Merce rubata: l'interruttore «Rubato» degli oggetti e «Acquista merce rubata» di botteghe e quartieri. Un ricettatore paga meno e non fa domande; altrove l'oggetto può essere riconosciuto, con probabilità legata alla sua notorietà. Le conseguenze sulla reputazione richiedono una conferma.
- Oggetti di valore: gioielli e opere d'arte con un valore indicato nella nota si vendono in bottega.
- Tono della campagna: gli assi speranza, leggerezza, letalità, intrigo e ambiguità orientano generatori, suggerimenti, dicerie e notti all'aperto. In loro assenza valgono quelli del mondo.
- Mappe di Azgaar: supporto verificato fino alla versione 1.165. «Storia» importa guerre, battaglie, alleanze e vassallaggi come eventi datati e collegati ai regni; l'anno della mappa è proposto come data del mondo.
- Plugin «Fantasy Map Generator» di Azgaar per Obsidian, facoltativo e solo per computer: «Apri la mappa accanto alle note» associa le note agli elementi della mappa. Un clic su una città ne apre la nota; aprendo una nota, la mappa si sposta sul luogo.
- Preparazione della sessione: tra le proposte compaiono i conflitti in corso nel mondo.
- Scheda del personaggio su schermi stretti: classe, sottoclasse e background hanno più spazio.

**Correzioni**

- Mappe di Azgaar con griglia esagonale, triangolare, a rombi o regolare: terreno, clima e immagine della mappa sono importati correttamente.
- Mappe di Azgaar: riconosciute le nuove forme di governo, le fedi, i luoghi notevoli e le stirpi delle culture. Se il file non contiene il terreno, la finestra di importazione lo segnala.
- «Sposta il gruppo» indica distanza e durata del viaggio anche se il mondo non ha ancora una data. La data della prima sessione diventa quella del mondo.
- Luogo iniziale consigliato: sono preferiti gli insediamenti più popolosi.
- Gli esempi di data seguono l'anno del mondo o della mappa.
- Le copie della mappa in `_gdr/copie` hanno estensione `.map.bak`, per non essere aperte al posto dell'originale.

**Atlas VTT**

- Aggiornato alla versione 0.26.2, che corregge un blocco dei token 3D su Windows.

**Sviluppo**

- Commenti del codice riscritti in forma tecnica e uniforme.

## 0.15.0

**Novità**

- Mosse delle fazioni: alla chiusura della sessione «Proponi le mosse» suggerisce che cosa ha fatto ogni fazione. Una mossa può far avanzare un obiettivo, ostacolare una rivale, rafforzare la posizione o rallentare per contrasti interni, secondo profilo, metodi e rivalità. Ogni mossa si conferma, si sostituisce o si scarta: le note cambiano solo alla conferma.
- Dicerie: «Diceria», nella scheda di una missione, propone come il gruppo può venirne a sapere e chi lo racconta. Usa committente, luogo, avversario e ricompensa della missione, e crea un indizio collegato.
- «Mostra ai giocatori»: dal menu contestuale del testo, copia il brano selezionato, o il paragrafo in cui si trova il cursore, nella sezione «Per i giocatori».
- Vocaboli: le parole registrate nelle lingue sono riconosciute nel testo delle note e mostrano il significato.
- Aspetto: titoli di sezione, etichette e campi da compilare hanno lo stesso stile in tutte le schede, su uno sfondo più chiaro. «Aggiungi» compare una sola volta per nota.
- Mappa dei rapporti: un menu mostra solo famiglia, appartenenza, alleanze o conflitti.

**Correzioni**

- Conferma di più mosse insieme: i progressi riportati negli appunti corrispondono al risultato e l'annullamento rimuove anche la riga della sessione.
- «Nomi nuovi» non propone più i titoli inseriti dal plugin negli appunti.

**Sviluppo**

- Comandi npm con nomi convenzionali, ESLint con le regole del catalogo dei plugin di Obsidian, EditorConfig e descrizione di ogni modulo.

## 0.14.0

**Novità**

- Schede riordinate: ogni linguetta mostra sempre le stesse sezioni, nello stesso ordine. Campi e note collegate sono allineati in un'unica griglia; sotto, «Da compilare» e «Collega» elencano per nome ciò che manca. Selezionando un nome si scrive o si collega in quel punto. I pulsanti «+» ripetuti sono sostituiti da un solo «Aggiungi», che cerca fra tutto.
- «Modifica» conserva la disposizione della lettura: stesse sezioni, stesse colonne.
- Scelte multiple: economia, servizi, difese, metodi, temi, argomenti esclusi e altri dodici campi si compilano selezionando una o più voci. «Altro…» ne aggiunge di proprie, che vengono poi riproposte nelle altre note. I testi già scritti restano invariati.
- Menu a tendina: governo, clima, successione, livello tecnologico, orari e altri undici campi propongono le risposte più comuni, con «Altro…» per il testo libero.
- Interruttori: i campi sì o no sono sempre visibili e si cambiano con un tocco. Nuovi: «Visitato dal gruppo» per i luoghi, «Identificato» e «Maledetto» per gli oggetti, «Clandestina» per le fazioni.
- Percorso: la scheda di un personaggio giocante registra livelli, oggetti, stato e appartenenze ottenuti o perduti, con la sessione in cui è accaduto. Si possono aggiungere annotazioni. La pagina del giocatore riporta livelli e oggetti.
- Filtri: «è» riconosce ogni voce di una scelta multipla.
- Impostazioni divise per argomento e comprese nella ricerca di Obsidian.

**Correzioni**

- iPhone e iPad con iOS precedente alla 16.4: il plugin si avvia correttamente.
- Eventi di viaggio: il clima del luogo non è più proposto come evento.

## 0.13.0

**Novità**

- Copie in conflitto: quando la sincronizzazione conserva due versioni di una nota, la copia non compare più come una seconda persona o un secondo luogo. La Home la segnala e una finestra confronta le due versioni, campo per campo.
- Proprietà illeggibili: le note con un errore di scrittura nelle proprietà sono elencate con la riga e il motivo. Gli errori con una sola soluzione si correggono con un pulsante.
- Sito dei giocatori: tre aspetti nuovi, Bosco, Abisso e Brace. Da telefono «Indice» resta in alto, l'elenco riprende dal punto in cui era stato lasciato e i gruppi lunghi si aprono a richiesta. La ricerca comprende anche i testi. Le mappe si aprono a tutta altezza e si scorrono con il dito, anche su iPhone.
- Atlas VTT 0.26: token in tre dimensioni, modifica di più token insieme, salvataggi più sicuri. I personaggi del gruppo portati in Atlas compaiono tra i giocatori e hanno la vista sulla mappa.
- Filtri: tabelle di note secondo più condizioni, su campi, relazioni in entrambe le direzioni, etichette e valori del gioco. Si salvano nella gestione del mondo o si inseriscono in una nota, dove restano aggiornate.
- Creazione guidata: il cursore parte dal nome, «guer» diventa «Guerriero» e gli aumenti del background sono già proposti.

**Correzioni**

- Schermi stretti: la tabella del gruppo in «Gioca» e le statistiche dei personaggi non superano più la larghezza della pagina.
- Vault esistenti: una nota personale con la proprietà `tipo` non impedisce più di creare il mondo, e l'aspetto di Obsidian resta invariato. La procedura è nella guida all'installazione.
- Un file di impostazioni danneggiato non impedisce più l'avvio del plugin: sono ripristinate le ultime impostazioni valide.
- Su due dispositivi, le impostazioni ricevute dall'altro sono lette subito. In precedenza potevano essere sovrascritte con quelle vecchie.
- Un vault aperto su un dispositivo privo delle impostazioni del plugin riconosce il mondo esistente, invece di proporne la creazione.

## 0.12.0

**Novità**

- «Gestione del mondo»: una schermata per creare, completare e ordinare le note. Mostra i tipi con la loro completezza, l'elenco con filtri e la scheda da compilare, con passaggio diretto alla nota successiva. Riunisce i controlli prima nella Home, i nomi citati senza una nota, le citazioni ancora senza relazione e le date da verificare.
- «Modalità app»: il menu del mondo prende il posto dell'elenco dei file, con ricerca, schermate e note per tipo. La barra di stato e gli altri strumenti di Obsidian non necessari sono nascosti. È attiva nei mondi nuovi; negli altri si attiva dalle impostazioni.
- Temi: Ardesia, Pergamena, Bosco, Abisso, Brace e Alto contrasto, ciascuno in versione chiara e scura. Valgono per tutto il vault, si scelgono dal menu del mondo o dalle impostazioni e si applicano subito. Ardesia è il tema dei mondi nuovi; gli altri conservano l'aspetto di Obsidian.
- Citazioni da collegare: la relazione suggerita dalla frase, per esempio «vi comanda» o «rivale di», è in evidenza. «Applica i legami in evidenza» le assegna tutte insieme.
- Operazioni su più note: genere, collegamento e profilo si assegnano a tutte quelle selezionate, con un solo annullamento.
- Scontri: gli avversari senza grado di sfida ricevono le statistiche direttamente dalla scheda dello scontro; chi risulta morto è segnalato.
- Pannello sulla mappa: «Posa il gruppo sulla mappa». Alla chiusura della sessione è segnalata l'avventura con tutte le missioni concluse.
- Catalogo: se la ricerca non dà risultati sono proposti i nomi simili.
- Chiusura della sessione: se un appunto indica che un personaggio è morto, catturato o scomparso, oppure che una fazione si è sciolta, «Stato da aggiornare» propone di riportarlo nella nota.
- Un'avventura risulta in corso da quando è aggiunta a una sessione, o da quando il gruppo ne accetta una missione.
- Creazione dei personaggi: «Crea e aggiungi un altro», per preparare il gruppo in un solo passaggio. Classe, specie e livello compaiono in testa alla scheda.
- Etichette del profilo: le combinazioni di assi ricevono un nome, per esempio «potere occulto» o «regia nell'ombra», con i valori da cui deriva e una domanda. Diventano anche tag nel ramo `profilo/`, disattivabili dalle impostazioni.
- Assi: solo quelli pertinenti, con parole adatte al tipo di nota, per esempio per la gerarchia di un regno, di un culto o di una banda. Dieci assi nuovi, tra cui idealismo, socievolezza, sicurezza e ricchezza. I valori generati restano vicini a quelli delle note collegate.
- Confronto tra due profili, con attriti e affinità; «Mappa dei profili» e raggruppamento per etichetta nella Home.
- Generatori: da 7 a 53, in una finestra dedicata con ricerca. Stabiliscono prima il profilo e scelgono voci coerenti.
- «Completa con suggerimenti», nel menu di una scheda: una proposta per ogni campo vuoto.
- Tabelle: intervalli come nei manuali, dado a scelta, tiri su altre tabelle all'interno di una frase, tre risultati insieme, elenchi incollati o copiati da quelli del plugin.
- «Segnala un problema», nelle impostazioni: apre un modulo su GitHub con versioni e dispositivo già compilati, senza nomi o testi delle note.
- Appunto rapido: funziona anche senza una sessione, che viene creata al salvataggio. Il testo ricevuto da un collegamento del telefono non si perde più.
- Nomi nuovi: il tipo di nota si ricava dalle parole vicine, per esempio «la guardia Tolo» o «la taverna del Gatto Nero». Gli altri tipi restano disponibili con «Altro».
- La preparazione propone anche personaggi, luoghi, fazioni e oggetti citati nella sessione precedente.
- Scontri: i partecipanti si possono scrivere come `3 goblin`, `tre lupi`, `un ogre` o `2d4 topi`, oltre a `goblin x3`.
- Alla chiusura della sessione sono indicati gli avversari esclusi dal calcolo dell'esperienza perché privi di grado di sfida.
- Nuovo mondo: tra i sistemi di gioco è disponibile «Nessuno, solo worldbuilding», per chi usa il vault come enciclopedia. La Home mostra solo il mondo; sessioni e gruppo compaiono quando se ne crea uno. La scelta si cambia dalle impostazioni.
- Una creatura creata da uno scontro si apre sulle statistiche, già pronte da compilare.
- Scene: riscrivere il testo di una scena direttamente nella nota ne conserva i dettagli e il collegamento con le sessioni ancora da giocare.
- «Ripristina la scheda» e «Assegna un tipo» sono disponibili anche nel menu della nota. La prima voce riporta la scheda in una nota da cui il blocco è stato cancellato.

**Modifiche ai dati**

- Quattro assi avevano un nome contrario al loro valore: `tradizione: 5` indicava la massima innovazione. Le chiavi diventano `innovazione`, `civilta`, `irreversibile` e, per le fazioni, `notorieta`. Le note esistenti si aggiornano all'avvio; i valori non cambiano. Chi usa questi assi in `_gdr/tipi.yaml` deve aggiornarne il nome.
- L'asse «Intelletto» dei popoli indica ora il tipo di sapere, da pratico a teorico.

**Correzioni**

- Quando un pulsante apre una casella, per esempio «Concludi» in un'avventura, il cursore vi si sposta. In precedenza il testo digitato subito dopo poteva finire nella nota.
- Un'avventura senza scene ma con una missione collegata è ora proposta nella preparazione.
- Suggerimenti, tabelle e generatori: i nomi delle note ricevono l'articolo e la preposizione corretti, per esempio «all'Ordine del Prisma» o «dal Sodalizio».
- «Rimasto in sospeso» considerava solo la sessione precedente. Ora segreti e indizi non scoperti restano nell'elenco finché non sono ripresi o esclusi; le scene non giocate, per tre sessioni. Accanto a ciascuna voce è indicata la sessione di provenienza.
- Un'avventura con tutte le scene giocate restava in corso senza avvisi. Preparazione, Home e scheda chiedono ora di indicarne l'esito e la preparazione propone l'avventura successiva.
- Ogni nuova sessione apriva una scheda in più. Ora prende il posto della precedente.
- Nella scheda di un'avventura sono visibili le ultime quattro sessioni; le altre sono richiudibili.
- Il numero accanto al nome delle linguette e lo stato della nota avevano un contrasto insufficiente.
- I nomi riservati di Windows, come «Con» o «Aux», impedivano di creare la nota.
- Motti e frasi tipiche già tra virgolette erano mostrati con virgolette doppie.
- «Primi passi» restava visibile anche a campagna avviata.
- Nella Home, il livello di un personaggio senza classe era un numero senza etichetta.

## 0.11.0

Schermate più leggere: in vista le azioni principali, il resto a un clic. Campi e dati delle note non cambiano.

**Novità**

- «Primi passi», nella Home di un mondo nuovo: cinque operazioni, dalla prima nota alla prima sessione, ciascuna con il collegamento alla schermata giusta. Il riquadro scompare al termine.
- «Rimasto in sospeso», nella preparazione della sessione: scene non giocate, segreti e indizi non scoperti e ricompense non assegnate della sessione precedente si riprendono con un clic.
- Soprannomi: un campo per gli altri nomi di una nota, riconosciuti dalla ricerca e negli appunti. I risultati indicano il nome che ha prodotto la corrispondenza.
- «Per i giocatori», nel menu «⋯» della Home e della sessione: sito, bacheca delle missioni, secondo schermo, pagine personali e carte in un'unica finestra. L'aspetto del sito si sceglie qui e non più nelle impostazioni.
- Bacheca delle missioni: quelle disponibili o attive, scelte dal master, nel sito, sul secondo schermo o in chat.
- Diario dei giocatori: gli appunti dei giocatori di una sessione si possono pubblicare nel sito.
- Libro del mondo: tutte le note in un volume con copertina, indice e cronologia, da stampare o salvare in PDF. È disponibile in due edizioni, per il master e per i giocatori.
- Suggerimenti: accanto alle domande delle schede, tre risposte di esempio fra cui scegliere. Una nota di tipo Tabella con il nome del tipo e del campo, per esempio «Luogo, atmosfera», le sostituisce con le proprie.
- Il riassunto per i giocatori riporta chi sono i personaggi citati, se già pubblicati.
- Sito dei giocatori: «Personaggi incontrati» elenca i personaggi citati nelle sessioni pubblicate, dai più recenti, con descrizione breve e sessione.
- La preparazione avvisa quando le scene in programma superano quelle giocabili in una serata.
- «Aggiungi»: un solo pulsante in ogni scheda, con ricerca, per note collegate, campi, immagini, mappe e orologi. Sostituisce «Crea o collega», «Da scrivere» e «Aggiungi». Accanto compaiono al massimo tre proposte, scelte fra ciò che manca. Un campo si apre nella sua linguetta, pronto da compilare.
- Menu «⋯» per le azioni meno frequenti in schede, Home, sessione, scontri, avventure, gruppo e mappe a esagoni.
- Lo schermo del master è unito a «Gioca»: punti ferita del gruppo, regole fissate e condizioni sono sezioni della sessione. I collegamenti già salvati sul telefono restano validi.
- Sezioni richiudibili in Home e sessione. La disposizione è conservata e si ripristina dalle impostazioni.
- Le note già avviate mostrano una domanda alla volta. Nelle linguette i temi vuoti sono ridotti al nome.
- «Crea» elenca i tipi principali e quelli in uso; gli altri si aprono con «Altri tipi».
- Impostazioni divise per argomento.

**Correzioni**

- Il sito dei giocatori mostrava il ruolo nella storia dei personaggi pubblicati, per esempio «antagonista».
- Un personaggio citato con un soprannome era riconoscibile dal collegamento nel sito e nelle pagine personali.
- Una scena riformulata nell'avventura restava con il testo precedente nella sessione già preparata: risultava estranea all'avventura ed era proposta di nuovo.
- Un campo che si legge nella parte alta della scheda, scelto dalla parte bassa, non si apriva.

## 0.10.0

Mappa politica nel tempo, appunto rapido dal telefono e Atlas VTT 0.25.

**Per aggiornare** creare una copia della cartella del vault, chiudere Obsidian, estrarre `gdr-aggiornamento-0.10.0.zip` nel vault e riaprire. Vengono sostituiti il plugin e il catalogo; note, impostazioni e il file Leggimi restano invariati. Atlas VTT si aggiorna a parte, da _Impostazioni → Plugin di terze parti_.

**Novità**

- Appunto rapido: un comando apre un campo di testo da qualunque nota e salva nella sessione in corso. Si può aggiungere alla barra di navigazione di Obsidian.
- Mappa politica: nelle mappe a esagoni, «Politica» mostra i territori di chi controlla i luoghi, in un anno a scelta. L'estensione è regolabile e il mare fa da confine.
- Atlas VTT 0.25: nuovi anelli per i token, inventari e più turni per round. Nel menu di un token, «Apri la nota» apre la nota del personaggio o della creatura.
- Collegamenti per il telefono, nelle impostazioni: aprono l'appunto rapido, la sessione in corso o lo schermo del master da un'icona della schermata Home. Il testo ricevuto da un collegamento è salvato solo dopo la conferma.

**Correzioni**

- Nel giorno di un passaggio di potere risultava in carica anche il predecessore.
- Nella Cronologia, il cursore dell'anno non raggiungeva la fine della barra.
- Passando il puntatore su orologi, mappe a esagoni e mappa dei rapporti, Obsidian registrava un errore nella console.
- L'impostazione «Caratteri antichi» era visibile solo con più raccolte di Atlas.

## 0.9.0

La storia del mondo: date, età, successioni e una cronologia per i giocatori. Sul telefono, scontri con turni e iniziativa.

**Per aggiornare** creare una copia della cartella del vault, chiudere Obsidian, estrarre `gdr-aggiornamento-0.9.0.zip` nel vault e riaprire. Vengono sostituiti il plugin e il catalogo; note, impostazioni e il file Leggimi restano invariati.

**Novità**

- Date di nascita e morte per i personaggi, di fondazione e fine per luoghi, fazioni e oggetti. L'età è calcolata dalla data corrente del mondo.
- Cronologia: nascite, morti e fondazioni compaiono accanto agli eventi e si possono escludere. L'albero genealogico riporta gli anni.
- Il mondo in una data: nella Cronologia si sceglie un anno e si consultano le epoche in corso, i personaggi in vita con la loro età, le fazioni con chi le guidava, i luoghi con chi li controllava e gli eventi più vicini.
- Guide e controllo nel tempo: ogni fazione elenca chi l'ha guidata e ogni luogo chi l'ha controllato. «Cambia guida» chiude il periodo precedente e apre quello nuovo alla data corrente.
- Storia del mondo nel sito dei giocatori e nelle pagine personali: una cronologia con le sole note pubblicate, fino alla data corrente. Gli eventi futuri, i campi riservati e le date di morte sono esclusi.
- Turni senza Atlas, per esempio dal telefono: iniziativa, round e punti ferita dei personaggi nella nota dello scontro.
- Date da verificare: in «Da completare» e nella scheda sono elencate le date che si contraddicono, per esempio un figlio nato prima del genitore o un evento che coinvolge un personaggio già morto. Ogni segnalazione si può ignorare.
- Se la data dell'ultima sessione è successiva a quella del mondo, un pulsante avanza il tempo fino a quel giorno.

**Correzioni**

- L'indicazione «succede comunque» non compare più nel riassunto e nelle scene riportate da sessioni create con versioni precedenti.

## 0.8.0

Pagina personale per ogni giocatore e scontri giocabili dal telefono, senza Atlas.

**Per aggiornare** creare una copia della cartella del vault, chiudere Obsidian, estrarre `gdr-aggiornamento-0.8.0.zip` nel vault e riaprire. Vengono sostituiti il plugin e il catalogo; note, impostazioni e il file Leggimi restano invariati.

**Novità**

- Azioni dei mostri senza Atlas, per esempio dal telefono: dallo scontro si aprono attacchi, danni, tiri salvezza e ricarica, con vantaggio, svantaggio e danni critici. Sono compresi i mostri aggiunti dall'utente.
- Punti ferita degli avversari senza Atlas: un contatore per ogni esemplare, con danni e cure scritti come `-7` e `+5`.
- Pagina del giocatore: un file per ogni personaggio, consultabile dal telefono, con scheda, incantesimi completi, contatori per punti ferita, slot e risorse, e il sito della campagna.
- Testi riservati a un solo giocatore: una sezione intitolata «Per» seguito dal nome del personaggio compare solo nella sua pagina.
- Risorse di classe nella scheda da stampare.
- Testi dell'applicazione rivisti: avvisi, spiegazioni, errori ed etichette dei campi più brevi e uniformi. Le proprietà delle note non cambiano.

**Correzioni**

- Sul telefono la riga dei partecipanti a uno scontro e la data della sessione erano illeggibili.
- La data di una sessione scritta senza anno viene completata, come negli altri campi.
- Una scena proposta alla sessione non riporta più l'indicazione «succede comunque», che compariva nel riassunto per i giocatori.

## 0.7.0

Personaggi fino al 20º livello, dettagli delle scene, diramazioni delle missioni e nuovi grafici.

**Per aggiornare** creare una copia della cartella del vault, chiudere Obsidian, estrarre `gdr-aggiornamento-0.7.0.zip` nel vault e riaprire. Vengono sostituiti il plugin e il catalogo; note, impostazioni e il file Leggimi restano invariati.

**Personaggi**

- Avanzamento di livello guidato: punti ferita, sottoclasse, aumenti di caratteristica, privilegi, slot e incantesimi. Il gruppo può avanzare insieme. La creazione guidata applica gli aumenti previsti fino al livello scelto.
- Incantesimi nella scheda, con CD, bonus per colpire e slot. Selezionando un incantesimo si tirano attacco, danni o cura; i dadi seguono lo slot utilizzato o il livello del personaggio.
- Risorse di classe, per esempio Ira, Incanalare Divinità e Punti Stregoneria, con recupero nei riposi brevi e lunghi. Se ne possono aggiungere altre.
- Armatura e scudo determinano la classe armatura. Sono selezionabili anche le armature possedute dal personaggio nel mondo.

**Avventure e missioni**

- Ogni scena può contenere un testo da leggere, note riservate, avversari e tesoro. I dettagli compaiono durante il gioco e gli avversari generano lo scontro.
- Diramazioni delle missioni: per ognuna si indicano quelle che si aprono in caso di successo o di fallimento. Lo schema distingue le missioni in attesa e quelle non più raggiungibili, che non vengono proposte e non impediscono di concludere l'avventura.

**Grafici**

- Mappa dei rapporti: ogni fazione è un'area che contiene i propri membri; selezionando un nome si leggono i suoi rapporti sulle linee.
- Albero genealogico con ritratti, coppie e linee di discendenza.
- Linea del tempo con epoche a fasce, eventi sopra e sotto l'asse e collegamenti tra cause ed effetti.
- Grafo di Obsidian preimpostato nei vault nuovi: un colore per tipo di nota, cartelle di servizio escluse.

**Correzioni**

- Dati dell'SRD: slot e incantesimi preparati di chierico, paladino e stregone; usi di Incanalare Divinità; Punti Concentrazione del monaco; classe armatura dell'armatura di cuoio borchiato; balestra del bruto.
- Le ultime lettere di un appunto, di una scena o di una stanza non vanno più perse uscendo subito dal campo con il computer sotto carico.
- Rinominare una scena non ne perde i collegamenti.

## 0.6.0

Creazione guidata dei personaggi, contenuti personalizzati nel catalogo, schema delle avventure e nuovo aspetto dell'interfaccia.

**Per aggiornare** creare una copia della cartella del vault, chiudere Obsidian, estrarre `gdr-aggiornamento-0.6.0.zip` nel vault e riaprire. Vengono sostituiti il plugin e il catalogo; note, impostazioni e il file Leggimi restano invariati.

La documentazione illustrata è disponibile nel [wiki](https://github.com/neokon91/GDR/wiki).

**Personaggi**

- Creazione guidata con classe, specie e background dal catalogo. Punteggi con serie standard, acquisto a punti o tiro dei dadi; punti ferita, tiri salvezza, abilità e tratti sono calcolati. Le scelte in sospeso e le voci assenti dal catalogo sono segnalate prima della conferma.
- Generatore di tratti caratteriali per personaggi e PNG: paure, credenze, legami, difetti e altri. Le voci si possono sostituire con proprie note Tabella.
- «Numeri del gruppo»: griglia per inserire i valori di tutti i personaggi.
- Nuovi campi «Credenza» e «Legame».

**Avventure**

- Schema delle scene e degli indizi che le collegano, con segnalazione delle scene irraggiungibili o collegate da un solo indizio. Le note citate nelle scene si possono creare dallo schema.
- Esportazione e importazione delle avventure. Lo stato della campagna e i contenuti dei manuali sono esclusi.

**Catalogo**

- Aggiunta di classi, sottoclassi, specie, background, talenti, incantesimi, mostri, oggetti, condizioni e regole. Il blocco delle statistiche di un mostro è interpretato automaticamente.
- Varianti delle voci esistenti, con attribuzione dell'originale.
- Esportazione dei contenuti personalizzati, esclusi quelli contrassegnati come provenienti da un manuale.

**Mappe a esagoni**

- Fiumi, strade e mare, disegnati, importati da Azgaar o generati. «Collega i luoghi» traccia le strade lungo il percorso più agevole.
- «Popola la regione» assegna scoperte casuali agli esagoni vuoti.
- Le mappe portate in Atlas sono coperte dalla nebbia, tranne gli esagoni esplorati.

**Interfaccia**

- Home ridisegnata, con la mappa del mondo, ritratti, stemmi e punti ferita del gruppo.
- Copertina nelle note dei luoghi; iniziali al posto dei ritratti mancanti.
- Ritratti e stemmi nella mappa dei rapporti.
- Carattere d'epoca per i titoli, disattivabile nelle impostazioni.

**Correzioni**

- Una scena inserita nella scaletta di una sessione non risulta più giocata nell'avventura finché non viene contrassegnata in «Gioca».
- Il riassunto per i giocatori non riporta più l'avventura o il personaggio da cui proviene una scena, se non sono pubblicati.
- Prestazioni migliorate con un numero elevato di note, verificate con 5.000.
- I nomi vicini al bordo delle mappe a esagoni non vengono più troncati.
- «Note da creare» non propone più frasi racchiuse tra due collegamenti.

## 0.5.0

Esplora una regione a esagoni, tieni tutto a portata di mano al tavolo, e manda ai giocatori lettere, mappe e riassunti.

**Per aggiornare** fai una copia della cartella, chiudi Obsidian, scompatta `gdr-aggiornamento-0.5.0.zip` sopra il tuo vault e riapri. Cambiano il plugin e il catalogo; note e impostazioni restano, e anche il tuo Leggimi: quello nuovo è nel pacchetto intero. Per cominciare da zero scarica invece `gdr-vault-0.5.0.zip`.

**Novità**

- **La mappa che i giocatori riempiono:** sul loro schermo e nel sito, la mappa mostra i luoghi che hai pubblicato, la strada fatta sessione dopo sessione e dove si trova il gruppo. Nel sito un tocco sul nome apre la pagina.
- **Documenti da consegnare:** un oggetto o un indizio di tipo «documento» diventa una lettera con il sigillo di chi la manda, un bando, un avviso di taglia, una pagina di diario o di libro. Lo mostri ai giocatori, lo stampi o lo pubblichi nel sito.
- **Carte da stampare:** oggetti, incantesimi, personaggi e creature diventano carte da ritagliare, nove per foglio. «Aggiungi alle carte» è nel catalogo e nelle schede; i campi riservati restano fuori.
- **Schermo del master:** le regole e le note che ti servono sempre, le condizioni, il gruppo con i PF da aggiornare, gli orologi, il viaggio e le tabelle in una pagina sola, dal computer e dal telefono. Regole e condizioni si stampano anche su carta, due pagine A5 per foglio.
- **Mappe a esagoni:** una regione, o il mondo intero, si divide in esagoni da esplorare. Il terreno viene dalla mappa di Azgaar, anche solo per i dintorni di una città, oppure a caso o disegnato da te. In ogni esagono scrivi che cosa c'è o ci metti un luogo. Al tavolo sposti il gruppo con un tocco: conta le ore di marcia, scopre la strada e segna dove siete. I giocatori vedono solo gli esagoni esplorati, sullo schermo, nella chat e nel sito. Con «Porta in Atlas» diventa una scena con la griglia già allineata.
- **Eventi di viaggio più in vista:** quello che esce da «Tira un evento» compare subito sotto il pulsante.
- **Una scoperta:** un nuovo generatore per quello che si trova viaggiando.
- **Per la chat del gruppo:** un documento o la mappa dei giocatori si copia come immagine, il riassunto della sessione come testo senza segni. Dal telefono, dove il sistema lo permette, si apre il menu di condivisione.
- **Appunti dei giocatori:** in «Chiudi» incolli i messaggi della chat o il diario di un giocatore. I nomi diventano link e si ritrovano nelle note, separati dai tuoi appunti; nel riassunto entra solo quello che scegli.
- **Scheda da dare al giocatore:** «Stampa la scheda», nella nota di un personaggio giocante, prepara un foglio A4 con numeri, capacità, equipaggiamento e righe per gli appunti. Vale per ogni gioco.
- **Nomi con un titolo:** scrivendo «Vesna» negli appunti si collega la nota «Capitana Vesna», scrivendo «Orsola» la «Mastra Orsola».
- **Linea del tempo:** la Cronologia si può vedere come una riga che scorre, con le epoche in alto, gli eventi al loro posto e «Oggi» nel mezzo. I secoli vuoti si accorciano.
- **Termini più chiari:** pulsanti e titoli dicono che cosa fanno. Per esempio «Crea la nota» al posto di «Fanne una nota», «Suggerisci avversari» al posto di «Chi potrebbe esserci?», «Ricompense della sessione» al posto di «Che cosa si portano via».

## 0.4.0

Parti da una mappa di Azgaar, fai vedere le cose ai giocatori, e chiudi la serata in un clic.

**Novità**

- **Mappe di Azgaar:** una mappa fatta con [Fantasy Map Generator](https://azgaar.github.io/Fantasy-Map-Generator/) diventa il tuo mondo. Regni coi loro stemmi, guerre e vassalli, città, culture, dèi e culti nascono come note già legate, e la mappa va in Atlas coi segnaposti. Scegli tu quanti. Si trova al primo avvio o nella nota del mondo.
- **La mappa e le note si tengono al passo:** se cambi la mappa sul sito, le note si aggiornano senza toccare quello che hai scritto; i nomi e le frasi che cambi qui si riportano nella mappa.
- **Quanto è lontano:** con una mappa di Azgaar, «Spostatevi» misura la strada e propone i giorni di viaggio.
- **La mappa ai giocatori:** quella del mondo, di una regione o di una città si mostra sul loro schermo e, con «Anche la mappa», si pubblica nel sito, dove quella del mondo sta in prima pagina.
- **Schermo dei giocatori:** una finestra da mettere sulla TV o sul secondo monitor, anche senza Atlas. Ci va l'immagine di un personaggio o di un luogo, una mappa, e se volete orologi e torce accanto. Si comanda da «Gioca». Di una nota che non hai pubblicato si vede solo l'immagine, mai il nome.
- **Fine sessione in un clic:** in «Chiudi», «Che cosa si portano via» somma l'esperienza degli scontri e delle missioni, le monete e i punti delle domande finali, e li scrive nelle schede tutti insieme. Chi non c'era si toglie. Gli oggetti ancora di nessuno restano lì sotto, da dare a qualcuno.
- **Che tempo fa:** in «Viaggio ed esplorazione», dal clima del posto, dal terreno e dalla stagione. Dice che cosa comporta, con le regole di D&D 5.5e se giocate a quello, e che tempo farà domani. Se non piace, il dado lo cambia. Quando passano dei giorni si legge il tempo lungo la strada.
- **Stagioni:** nel calendario si sceglie il mese più freddo.
- **Punti di crescita:** ogni sì alle domande di fine sessione adesso vale un punto nella scheda di ognuno.
- **Sito dei giocatori:** si apre sull'ultima serata, con le sessioni dalla più recente, stemmi e ritratti nell'elenco e la pianta delle città. L'aspetto si sceglie nelle impostazioni: pergamena, notte o semplice.
- **Leggimi riscritto:** più corto, con un indice, nell'ordine in cui le cose servono.

**Correzioni**

- La mappa del mondo sta nella «Panoramica» della sua nota, non più in «Ambientazione».
- «Prepara», la prima volta, propone un paese da cui cominciare e non un regno intero.
- La ricerca non offre più di creare una nota che c'è già, e fra le mappe per uno scontro non compaiono gli stemmi.
- Uno stemma nell'elenco del sito si vede intero.

**Per aggiornare** fai una copia della cartella, chiudi Obsidian, scompatta `gdr-aggiornamento-0.4.0.zip` sopra il tuo vault e riapri. Cambiano il plugin e il catalogo; note e impostazioni restano, e anche il tuo Leggimi: quello nuovo è nel pacchetto intero. Per cominciare da zero scarica invece `gdr-vault-0.4.0.zip`.

## 0.3.1

**Correzioni**

- **Immagini nel sito e in Atlas:** ritratti e stemmi mancavano dal sito dei giocatori, e un segnalino con un'immagine non arrivava in Atlas. Ora ci sono.

**Per aggiornare** fai una copia della cartella, chiudi Obsidian, scompatta `gdr-aggiornamento-0.3.1.zip` sopra il tuo vault e riapri. Cambiano il plugin e il catalogo; note e impostazioni restano. Per cominciare da zero scarica invece `gdr-vault-0.3.1.zip`.

## 0.3.0

**Novità**

- **Il tuo gioco:** «Un altro gioco», nelle impostazioni o al primo avvio, chiede come si tira e quali valori ha un personaggio. Ne vengono scheda, tiri e statistiche delle creature, per giochi come Pathfinder, Il richiamo di Cthulhu o uno inventato da voi. Un gioco scritto da altri si aggiunge aprendo il suo file.
- **La pianta di una città:** nella scheda di un insediamento, «Disegna la pianta». Grandezza, acqua, rilievi e mura si scelgono; i luoghi numerati hanno già un nome, chi li gestisce e un aggancio, e con un tocco diventano note. «Porta in Atlas» ne fa una scena coi segnaposti al loro posto.
- **Stemmi:** in una casata, un regno o una gilda, il quadrato accanto al nome disegna lo stemma. Parte da quello che la nota dice già: «sole nero su campo bianco» esce così. Figura, colori, campo e scudo si cambiano, e il disegno si vede nella scheda, nel sito e sui segnalini di Atlas.
- **Il tuo gioco anche in Atlas:** i segnalini dei giochi creati con «Un altro gioco» hanno punti e statblock.
- **Sì o no:** in «Improvvisa», una domanda a cui risponde il caso: difficile, alla pari o probabile. A volte la risposta ha un «ma», o va oltre.
- **Progetti dei personaggi:** imparare una lingua, aprire una bottega. Avanzano a passi in «Chiudi», e quando finiscono lo dice la sessione.
- **Ritirare un pezzo solo:** in «Improvvisa», il dado accanto a una riga cambia quella e lascia il resto.
- **Quanto bene riesce un tiro:** un gioco può avere i suoi gradi, e il risultato li dice: successo arduo ed estremo, critico a 10 dalla difficoltà, «riesce, ma a un prezzo», quanti successi su tanti dadi.
- **Regole aggiuntive:** nella Home, sotto il gruppo, o nella nota della campagna. Stress, sanità, corruzione, punti destino, slancio di gruppo e domande di fine sessione si accendono sopra qualunque gioco, solo per quel gruppo. In «Gioca» si segnano con un tocco, e a certe soglie dicono che cosa succede. «Crea una regola» ne aggiunge un'altra.
- **Prove lunghe:** in «Gioca», per inseguimenti, rituali e fughe. «Fuga sui tetti 4/2» vuol dire quattro successi prima di due fallimenti; alla fine passa nel riassunto.
- **Tempo vero:** «Torcia 60» conta sessanta minuti d'orologio, si mette in pausa e avvisa quando sta per finire. Va avanti anche se chiudi la nota o si spegne lo schermo.
- **Aiuti e ostacoli:** accanto ai tiri di una scheda, un numero che vale per il prossimo: dadi in più, un valore più alto o un bonus, secondo il gioco.
- **Regole e giochi dentro Obsidian:** i file si cambiano da una finestra, anche dal telefono, e mentre scrivi dice che cosa non va e a quale riga. Prima serviva un editor di testo.
- **Sessione sul telefono:** in «Gioca», i titoli delle parti restano in alto e un tocco ci porta: per scrivere un appunto non si risale più tutta la nota.
- **Parole più chiare:** ogni campo dice che cosa ci va, e in una scheda non ci sono più due voci con lo stesso nome. «Segreto» è «Retroscena», «Informazioni» è «Che cosa sa», «Interpretazione» è «Voce e modi». Fra i bottoni, «Compila» è «Modifica», e i collegamenti stanno in «Collegamenti». Le note già scritte non cambiano.
- **Schede in tre righe:** note da creare, campi vuoti e strumenti come orologio e immagine non sono più mescolati.

**Correzioni**

- **Tiri salvezza di Cairn:** con Atlas acceso sparivano dalla scheda delle creature.
- **File scritti male:** gli errori sono tutti in italiano. Una parola sbagliata in un gioco, come «campo» per «campi», prima passava in silenzio.

**Per aggiornare** fai una copia della cartella, chiudi Obsidian, scompatta `gdr-aggiornamento-0.3.0.zip` sopra il tuo vault e riapri. Cambiano il plugin e il catalogo; note e impostazioni restano. Per cominciare da zero scarica invece `gdr-vault-0.3.0.zip`.

## 0.2.0

**Novità**

### Avventure e missioni

- **Avventure:** una nota raccoglie missioni e sessioni, con quello che c'è in gioco e i finali possibili. Dice a che punto siete, prepara la sessione nuova e, quando le missioni sono chiuse, chiede com'è finita.
- **Stampa dell'avventura:** una pagina da tenere davanti, con storia, missioni, avversari coi loro numeri, luoghi stanza per stanza, segreti e finali.
- **Scene pronte:** si scrivono nella missione o nell'avventura; «Prepara» le offre una alla volta e segna quelle già usate.
- **Contro:** missioni e avventure dicono chi le ostacola, e «Prepara» lo propone.
- **Missioni al tavolo:** mentre giochi un clic le segna accettate, completate o fallite, e la sessione se lo ricorda. Da una missione si aggiungono subito chi la affida, il luogo, un indizio, un segreto.
- **Dopo una missione:** compare quello che avevi scritto in caso di successo o di fallimento. Un clic lo mette negli appunti, un altro ne fa un evento del mondo.
- **Indizi vicini:** in «Gioca» compaiono da soli quelli del posto in cui siete e delle missioni accettate.
- **Che cosa sa chi ha studiato:** fra quello che sanno tutti e il segreto. Con D&D c'è anche la prova da tirare.

### Mappe

- **Dungeon generati da Atlas:** «Genera la mappa in Atlas», nella nota di un dungeon, apre il suo generatore. Quando la scena è pronta, la mappa è collegata e le stanze sono nell'elenco, col numero del segnaposto. Quello che scrivi di una stanza si legge anche dal segnaposto.
- **Luoghi sulla mappa:** «Metti i luoghi sulla mappa» mostra la mappa di una regione o di una città e i luoghi che contiene: un clic dice dove sta ognuno. In Atlas diventano segnaposti col nome e con l'icona adatta, e un doppio clic ne apre la nota.
- **Mappe anche sul telefono:** dove Atlas non c'è, la mappa si vede lo stesso, coi luoghi da toccare e i numeri delle stanze.

### Scontri e livelli

- **Chi potrebbe esserci?** Uno scontro propone avversari adatti al terreno, al livello del gruppo e alla difficoltà che vuoi. Le creature del tuo mondo che vivono lì vengono prima.
- **Creature su misura:** scegli il grado di sfida e se è robusta, feroce o agile, e i numeri vengono da sé. Un mostro che ce li ha già si porta a un altro grado tenendo le sue mosse.
- **Avversari inventati:** chi non è nel catalogo diventa una creatura da riempire, direttamente dallo scontro.
- **Livello del gruppo:** si scrive una volta per tutti, dalla Home o dallo scontro; «Tutti salgono di uno» se i livelli sono diversi.
- **Punti esperienza:** dopo uno scontro si sommano alle schede, e la Home dice chi può salire. Se salite a tappe, ignorateli.

### Tesori e botteghe

- **Bottino:** a fine scontro si scrive come si parla («200 mo, una spada d'argento») e un clic lo dà a un personaggio. Le monete si dividono, quello che c'è nel catalogo arriva coi suoi numeri.
- **Tesori ovunque:** il clic per dire chi prende che cosa vale anche per le stanze visitate, i luoghi e la ricompensa di una missione.
- **Quantità:** «2 pozioni di guarigione» si danno una alla volta, e nella scheda si legge quante ne ha ciascuno. Anche «scheletri x4» trova lo Scheletro del catalogo.
- **Cassa del gruppo:** nella Home, quanto avete e da dove viene. Ci finiscono con un clic le monete di scontri, luoghi e missioni, e da lì si paga il mantenimento del rifugio.
- **Botteghe:** gli scaffali si riempiono dal catalogo, coi prezzi. Un clic compra e paga la cassa; si contratta, e il gruppo può rivendere quello che ha trovato.

### Tempo e tavolo

- **Feste:** una ricorrenza torna ogni anno, o ogni quanti anni hai scritto, fra le prossime date e quando passa il tempo.
- **Viaggi:** se fra due luoghi è scritto «due giorni di marcia», «Spostatevi» propone di farli passare.
- **Date senza anno:** «20 aprile» prende l'anno in corso; una scadenza, il prossimo 20 aprile.
- **Al vostro tavolo:** gli argomenti da evitare, scritti nel mondo o nella campagna, si leggono anche mentre giochi.

**Correzioni**

- **Aggiungere più note di fila:** premere di nuovo «Una missione» chiudeva la casella, e quello che si scriveva andava perso. Ora resta aperta, e si può scrivere la seconda mentre nasce la prima.
- **Aprire una mappa:** appena riaperto Obsidian, Atlas poteva mostrare la scena dell'ultima volta invece di quella chiesta.
- **Elenchi:** «Scene», «Domande aperte» e simili, appena aperti, hanno già il cursore.
- **Regole della casa:** una parola scritta male viene detta nelle impostazioni, col suggerimento giusto. Prima si continuava a giocare con le regole di serie senza saperlo.
- **Prima sessione:** si comincia da dove c'è gente, non dal dungeon.
- **Difficoltà:** se degli avversari non si sa il GS lo dice, invece di scrivere «bassa».
- **Telefono:** gli esempi lunghi nei campi non sono più tagliati.
- **Fazioni:** quella di chi sta nel luogo della sessione non è più «lontana», e quando passa il tempo si dice quali si muovono solo col loro turno.
- **Appunti in sessione:** scrivendo in fretta una riga dopo l'altra si perdevano lettere, o righe intere. Ora anche una riga lasciata a metà resta lì.
- **Proprietà scritte male:** la scheda dice a quale riga guardare. Prima proponeva di scegliere il tipo, col rischio di rovinare la nota.
- **Blocchi scritti male:** l'errore è in italiano, e una sessione rotta non ferma più il sito dei giocatori e i ricordi delle altre.
- **Cartelle rinominate:** se «Personaggi» diventa «PG e PNG», le note nuove nascono lì e la vecchia cartella non si ricrea.
- **Primo avvio:** il vault si apre sul `Leggimi`, che spiega come accendere i plugin a chi ha scelto «Restricted Mode».
- **Scontri:** un nome che non è nessuno («squalo») propone chi gli somiglia nel mondo e nel catalogo.
- **Fine sessione:** «Tutti nel riassunto» prende gli appunti insieme, tranne le cose del master.
- **Giocanti:** «Calcola» scrive anche i PF attuali; niente più «Tattica» e «Punto debole». Il gruppo è in ordine alfabetico.
- **Persone improvvisate:** i mestieri vanno bene per uomini e donne.

**Per aggiornare** fai una copia della cartella, chiudi Obsidian, scompatta `gdr-aggiornamento-0.2.0.zip` sopra il tuo vault e riapri. Cambiano il plugin e il catalogo; note e impostazioni restano. Per cominciare da zero scarica invece `gdr-vault-0.2.0.zip`.

## 0.1.0

Prima versione pubblica: un vault Obsidian vuoto e in italiano, per costruire un mondo e giocarci.

**Per cominciare** scarica `gdr-vault-0.1.0.zip` e scompattalo in una cartella nuova. In Obsidian (1.13.1 o successivo) scegli «Apri cartella come vault», poi «Mi fido degli autori, abilita i plugin»: senza, i plugin restano spenti. Il resto è nel `Leggimi` del vault.

Gli altri tre file (`main.js`, `manifest.json`, `styles.css`) sono il solo plugin: se cominci da zero non ti servono.

**Che cosa c'è**

- Il mondo: luoghi, personaggi, creature, fazioni, eventi, oggetti, missioni e, se li vuoi, popoli, culture, divinità, lingue, epoche, leggende, leggi, risorse e magia. Ogni nota ha una scheda con i suoi campi e i suoi legami.
- Il tempo: calendario, orologi, fazioni che avanzano, cronologia. Più campagne nello stesso mondo, ognuna con la sua data.
- Il tavolo: prepara, gioca e chiudi la sessione, scontri, tabelle e generatori, stampa per il master, sito per i giocatori senza i segreti.
- D&D 5.5e e Cairn come moduli, che il mondo non è obbligato a usare. Per D&D c'è il catalogo SRD 5.2.1 in italiano.
- Atlas VTT già dentro, per mappe, token, iniziativa e turni.

**Da sapere**

- Non è ancora stato provato su un telefono vero, su carta e giocando online.
- Fai ogni tanto una copia della cartella: è una prima versione.
