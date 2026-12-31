## Piante di città

Nelle note di tipo insediamento, linguetta «Ambiente», il pulsante «Disegna la pianta» genera una pianta in base a dimensione, acqua, mura e rilievi.

![Pianta di una città portuale](immagini/pianta.webp)

Ogni numero corrisponde a un luogo, da cui si può creare una nota collegata. Poiché rigenerando la pianta la numerazione cambia, è consigliabile sceglierla prima di creare le note. «Porta in Atlas» crea una scena con i relativi segnaposti.

La pianta, o la mappa associata al luogo, è usata come copertina della nota.

![Pianta usata come copertina](immagini/nota.webp)

## Stemmi

Nelle note di tipo fazione, selezionare il riquadro accanto al nome per comporre lo stemma: scudo, colori, figura. Se il campo «Simbolo» è compilato, viene proposto uno stemma corrispondente.

![Scheda di una fazione](immagini/fazione.webp)

Lo stemma è riportato nella mappa dei rapporti e, come sigillo, nei [[documenti per i giocatori|Per-i-giocatori]].

## Mappa dei rapporti

«Rapporti», nella Home, mostra fazioni e personaggi in base alle relazioni registrate nelle note. Ogni fazione è un'area che contiene i propri membri; le linee indicano alleanze, ostilità e altri rapporti. Selezionando un elemento restano in evidenza i suoi collegamenti, con il nome di ciascuno.

![Mappa dei rapporti](immagini/rapporti.webp)

Il menu in alto limita la mappa a un solo genere di rapporti: famiglia e affetti, appartenenza, alleanze, conflitti o altri.

«Tutte le note» apre il grafo di Obsidian, che comprende ogni nota e ogni collegamento. Nei vault creati dalla versione 0.7 usa un colore per ogni tipo di nota. In un vault precedente, per ottenere la stessa impostazione copiare il file `.obsidian/graph.json` da un vault nuovo.

## Albero genealogico

Le relazioni «Genitore di» e «Ama» producono l'albero genealogico, nella linguetta «Rapporti» dei personaggi. Comprende due generazioni di antenati e due di discendenti; i personaggi non più in vita sono in grigio. Se compilate, sono riportate le date di nascita e di morte.

![Albero genealogico](immagini/famiglia.webp)

## Linea del tempo

In «Cronologia», nella Home, «Linea del tempo» dispone le note con una data su un asse. Le epoche sono rappresentate come fasce; gli intervalli lunghi senza eventi sono abbreviati. Una linea punteggiata unisce un evento a quelli che ha causato, secondo la relazione «Ha causato».

![Linea del tempo](immagini/cronologia.webp)

«Nascite, morti e fondazioni» aggiunge o esclude le date dei personaggi, dei luoghi, delle fazioni e degli oggetti.

## Il mondo in una data

![Il mondo nell'anno 980](immagini/in-una-data.webp)

«In una data», nella Cronologia, descrive il mondo in un anno, un mese o un giorno a scelta: epoche in corso, eventi più vicini, personaggi in vita con la loro età, fazioni con chi le guidava, luoghi con chi li controllava. Il cursore scorre tra la prima e l'ultima data registrata. Le note senza date sono escluse e indicate in fondo.

## Guide e controllo nel tempo

Il periodo di una relazione si scrive nel suo dettaglio: `capitano, dal 790 all'805`, `reggente, fino al 760`, `990–1010`. Al termine del periodo la relazione risulta conclusa.

Nella linguetta «Struttura» di una fazione è elencato chi l'ha guidata; nella linguetta «Società» di un luogo, chi l'ha controllato. «Cambia guida» e «Cambia controllo» concludono il periodo di chi è in carica e aprono quello del successore alla data corrente.

## Date ed età

I personaggi hanno i campi «Nascita» e «Morte»; luoghi, fazioni e oggetti una data di fondazione o creazione e una di fine. Sono accettati un anno (`980`), un mese (`marzo 980`) o un giorno (`12 marzo 980`), secondo il calendario del mondo. L'età è calcolata dalla data corrente e aggiornata con l'avanzare del tempo.

Le date che si contraddicono sono elencate in «Date da verificare», nella [[gestione del mondo|Gestione-del-mondo]], e nelle schede interessate:

- fine precedente all'inizio, o età indicata diversa da quella calcolata;
- figlio nato prima del genitore, quando questi aveva meno di dieci anni o oltre un anno dopo la sua morte;
- relazioni tra personaggi o fazioni non vissuti nello stesso periodo;
- eventi che coinvolgono chi non esisteva ancora o non esiste più, esterni alla propria epoca o precedenti alla loro causa.

«Ignora» esclude una segnalazione, per esempio nel caso di un non morto. Le date imprecise sono segnalate solo se la contraddizione è certa.

## Ritratti e immagini

«Immagine», in fondo alla scheda, associa un file del vault o del computer. In assenza di un ritratto sono mostrate le iniziali.
