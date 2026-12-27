![GDR: crea il tuo mondo, poi giocalo](wiki/immagini/copertina.webp)

# GDR

Un vault Obsidian in italiano, **vuoto** e pronto da riempire: mondo, relazioni, tempo che passa, missioni, sessioni, scontri.
Nessun regolamento nel nucleo: il gioco è un modulo, e i suoi contenuti un catalogo da consultare.

**[Scaricalo](https://github.com/neokon91/GDR/releases/latest)** · **[Guide illustrate](https://github.com/neokon91/GDR/wiki)** · [Novità](CHANGELOG.md)

| Il mondo                                                             | La sessione                                                            |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| ![Un porto, con la sua pianta in copertina](wiki/immagini/nota.webp) | ![La sessione mentre si gioca](wiki/immagini/sessione.webp)            |
| ![Una regione a esagoni](wiki/immagini/esagoni.webp)                 | ![Lo schema delle scene e degli indizi](wiki/immagini/schema.webp)     |
| ![Alleati e nemici](wiki/immagini/rapporti.webp)                     | ![Una lettera col sigillo di chi la manda](wiki/immagini/lettera.webp) |

## Che cosa ci si fa

- **Un mondo:** venticinque tipi di nota, dai luoghi alle divinità, ognuno con campi e legami suoi. Quasi tutto è facoltativo: bastano un nome e una frase.
- **Un'avventura:** missioni, scene pronte, avversari, segreti e finali possibili in una nota sola, che dice a che punto siete e si stampa.
- **Una sessione:** si prepara con quello che il mondo propone, si gioca con gli appunti che diventano link e uno schermo del master sempre a portata di mano, si chiude facendo passare il tempo.
- **Un mondo che si muove:** orologi, fazioni, feste, viaggi e conseguenze. Più campagne possono dividersi lo stesso mondo, ognuna con la sua data.
- **Il tavolo virtuale:** Atlas VTT è già dentro. Scontri, statblock, dungeon generati e luoghi sulla mappa passano da una parte all'altra.
- **Da una mappa già fatta:** una mappa di [Azgaar](https://azgaar.github.io/Fantasy-Map-Generator/) diventa regni, città, culture e fedi già legati, e le modifiche passano nei due versi. Una regione si può esplorare a esagoni.
- **Quello che vedono i giocatori:** uno schermo per la TV e un sito in un file solo, con la mappa che si riempie giocando. Lettere, bandi e carte da stampare. Di una nota non pubblicata non esce mai il nome.
- **D&D 5.5e, se vuoi:** catalogo SRD in italiano, difficoltà degli scontri, creature su misura, botteghe e tesori. C'è anche Cairn; il mondo resta lo stesso.

## Usarlo

1. Scarica `gdr-vault` dalla [pagina dei rilasci](https://github.com/neokon91/GDR/releases/latest) e scompattalo in una cartella nuova.
2. In Obsidian (1.13.1 o successivo): «Apri cartella come vault» su quella cartella, e accetta i plugin.
3. Per D&D 5.5e i contenuti dell'SRD sono già nel vault: scegli il gioco al primo avvio e apri «Catalogo».

**Aggiornare:** scarica `gdr-aggiornamento`, chiudi Obsidian e scompattalo sopra il tuo vault. Contiene il plugin e il catalogo: note e
impostazioni restano. Le novità sono in [CHANGELOG.md](CHANGELOG.md).

**Rete:** il plugin si collega solo a GitHub, e solo quando premi «Cerca aggiornamenti» nelle impostazioni.

Il resto è nel `Leggimi` dentro il vault.

## Costruirlo

Serve Node 22. Nient'altro: né altri repository, né chiavi.

```
npm ci
npm run check      # tipi, test, contenuti e vault, in dist/
```

| Comando             | Cosa fa                                                                                                                             |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `npm run riordina`  | Formatta tutto con Prettier (`check` rifiuta un file in disordine)                                                                  |
| `npm run tipi`      | Controlla i tipi                                                                                                                    |
| `npm run entita`    | Dopo aver toccato `dati/tipi.yaml`: riscrive `src/cuore/entita.ts`, coi nomi di tipi, relazioni e campi per TypeScript              |
| `npm test`          | Prova `src/cuore`, senza Obsidian                                                                                                   |
| `npm run prove`     | I percorsi di chi usa il vault, in un Obsidian vero (Linux, `xvfb-run`)                                                             |
| `npm run vetrina`   | Riempie un mondo di prova in un Obsidian vero e rifà le immagini di `wiki/immagini`                                                 |
| `npm run contenuti` | `contenuti/srd` → `dist/contenuti/SRD 5.2.1 italiano.json`                                                                          |
| `npm run rilascio`  | I file di un rilascio, in `dist/rilascio/`. Si pubblica col tag `x.y.z` uguale a `manifest.json`, con la sua voce in `CHANGELOG.md` |
| `npm run build`     | Plugin e Atlas VTT → `dist/vault/`. Le note già presenti non si toccano                                                             |

## Com'è fatto

```
src/
  main.tsx        accende il plugin e mette insieme i pezzi
  cuore/          la logica, senza Obsidian: dadi, modello, calendario, tempo, blocchi, scontro, sito… È quello che provano i test
  servizi/        chi parla con Obsidian, uno per compito. Le note si cambiano da `note.ts`
  viste/          i componenti Preact; `blocchi.tsx` dice che cosa disegna ogni blocco `gdr-…`
  finestre/       le finestre di dialogo
  esterni/        codice e figure di altri, ognuno con la sua licenza
dati/
  tipi.yaml       il modello dati: vocabolario dei campi, i tipi di nota coi loro generi, relazioni. L'utente li estende con `_gdr/tipi.yaml`
  calendario.yaml mesi, settimana e feste. L'utente mette il suo in `_gdr/calendario.yaml`
  aggiunte/       le regole aggiuntive: tracce, riserve e domande che valgono sopra qualunque gioco, per campagna
  moduli/         i giochi: campi, tiri, scheda (Handlebars che produce Markdown). Oggi D&D 5.5e e Cairn
  pacchetti/      nove tipi facoltativi: culture, popoli, divinità, epoche, lingue, leggende, leggi, risorse, magia
contenuti/        l'SRD 5.2.1 in italiano, una voce per file
strumenti/        build, test, e in `srd/` come l'SRD diventa un catalogo
prove/            i percorsi dall'inizio alla fine, in Obsidian: avvio, schede, tempo, sessione, Atlas, sito, aggiornamento
test/             un file per modulo del cuore
vault/            i file con cui nasce il vault
wiki/             le guide illustrate. A ogni versione si copiano nel wiki di GitHub: si cambiano qui, non dal sito
```

Dove mettere le mani: una regola nuova va in `cuore/` col suo test; un'azione dell'utente in un servizio; un
gioco di serie è un file in `dati/moduli/`, da aggiungere in `servizi/configurazione.ts`; quelli di chi usa il vault stanno in `_gdr/moduli/`, e `cuore/nuovo-gioco.ts` ne scrive uno da poche risposte. `strumenti/impronte.json`
fissa i file di Atlas VTT: per aggiornarlo cambia la versione in `costruisci.mjs` e cancella quel file.

## Regole

1. **Il nucleo non nomina un gioco** (c'è un test). I valori di gioco stanno sotto `gioco.<id>`, o fra le proprietà se la nota è uno statblock.
2. **La nota è la verità.** Relazioni e campi nel frontmatter; sessione, scontro e tabella nel loro blocco `gdr-…`. Cosa è aperto a schermo non si scrive nella nota.
3. **Una relazione si scrive una volta.** L'inversa si ricava.
4. **Mai codice grezzo, mai una nota muta.** Con uno YAML rotto il blocco lo dice e non scrive; se un componente si rompe gli altri restano; un modello sbagliato si spiega nelle impostazioni, non mentre si gioca.
5. **Una funzione resta visibile solo se serve a preparare, giocare o ricordare una sessione.**
6. **Un segreto non esce per sbaglio.** Un documento mostrato ai giocatori porta solo quello che è scritto per loro. Nel sito entra solo una nota con `svelata: true`, e di lei solo la sezione «Per i giocatori», i campi senza `segreto` e i legami `svelabile` fra note svelate.
7. **I plugin consigliati possono mancare.** Maps, Excalidraw e Atlas VTT arricchiscono una mappa; senza, la nota lo dice.

## Con Atlas VTT

GDR tiene il mondo, la preparazione e i contenuti italiani; [Atlas VTT](https://github.com/atlas-vtt/atlas-vtt) fa il
tavolo: mappe, token, nebbia, luci, suoni, dadi 3D, finestra dei giocatori. `servizi/atlas.ts` è l'unico punto di
contatto. Usa la sua API pubblica, e scrive nei suoi file solo quello che l'API non sa fare:

| Che cosa                        | Dove                                            | Quando                                                        |
| ------------------------------- | ----------------------------------------------- | ------------------------------------------------------------- |
| Un incontro                     | `encounters/` della raccolta                    | «Porta in Atlas», «Porta il gruppo in Atlas»                  |
| Condizioni e quadretti          | `collection.json`                               | Una volta sola, se la raccolta non ha già un sistema          |
| I segnaposti dei luoghi         | i `pins` della scena, e nient'altro             | «Metti i luoghi sulla mappa»; se è aperta, si chiude e riapre |
| Che cosa contengono le stanze   | la nota di un dungeon generato, fra `%%gdr:…%%` | A ogni modifica delle stanze                                  |
| I modelli italiani di statblock | `statblock-templates/`                          | All'avvio; uno cambiato dall'utente non si tocca              |

Sono i punti da riprovare quando Atlas cambia versione. Atlas è per computer: sul telefono tutto il resto funziona lo stesso, e di una scena si vedono immagine, luoghi e numeri delle stanze.

- **Una nota, un dato.** Un personaggio di D&D è anche uno statblock nativo di Atlas: i numeri stanno fra le proprietà
  della nota, in italiano, e li leggono entrambi. Lo dice `statblock` nel modulo del gioco; il modello è in `dati/atlas/`.
  Lo statblock si disegna dentro la nostra scheda (`statblocks.sheet`), e il pannello che Atlas aprirebbe sopra la nota si nasconde.
- **La regia:** «Apri sulla mappa» mette la sessione sopra la mappa, nella sola vista del master: scene, segreti, orologi, e chi
  è sulla mappa con quello che serve per interpretarlo.
- **Dalla nota al tavolo:** «Token in Atlas», «Gioca questa mappa in Atlas», «Mostra ai giocatori».
- **Un dungeon generato** (`cuore/pianta.ts`): Atlas scrive una scena con un segnaposto per stanza e una nota con un titolo per ognuna. Quando la scena
  compare, la nota che l'ha chiesta prende la mappa e le stanze; quello che poi si scrive nelle stanze torna sotto quei titoli.
- **I luoghi sulla mappa** (`cuore/segnaposti.ts`): si posano su un'immagine e si scrivono in pixel. Uno già presente si sposta e tiene quello che gli si è dato in Atlas.
- **Una missione è una missione di Atlas.** Stesse proprietà, stessa nota; appartiene alla campagna di Atlas che si chiama
  come il mondo, e nasce nascosta ai giocatori.
- **Uno scontro si prepara qui e si gioca in Atlas.** Il blocco `gdr-scontro` dice solo chi c'è e quanti: «Porta in Atlas»
  apre la mappa dello scontro o del suo luogo e ne fa un incontro, con una pedina per partecipante. Iniziativa, turni, punti e condizioni sono di Atlas, e qui non si rifanno.
- **Attorno allo scontro** c'è quello che Atlas non fa: la difficoltà prima, resistenze e concentrazione durante (nella regia sopra la mappa), chi
  è caduto e i punti esperienza dopo. L'API 0.24 non dà accesso a iniziativa, punti e condizioni: per questo il danno si calcola qui e si scrive
  sul token. Una seconda lista di turni direbbe prima o poi il contrario della prima.
- **I tiri** passano dai dadi 3D di Atlas, anche senza una mappa aperta; senza Atlas, o quando un tiro riesce o fallisce
  (le salvezze di Cairn), li fa il plugin.
- L'API è ancora alla versione 0: la versione di Atlas è fissata, e si aggiorna dopo aver riprovato.

## Con le mappe di Azgaar

Il file `.map` sta nel vault, in chiaro, e resta di Azgaar: qui si legge, e se ne riscrivono solo nomi e descrizioni.

| Dove                                | Che cosa fa                                                                                                 |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `cuore/azgaar/mappa.ts`, `celle.ts` | Leggono il file, `.map` di ogni versione o JSON. Le celle non sono salvate: si rifà il conto dell'originale |
| `cuore/azgaar/nascite.ts`           | Che cosa diventa ogni cosa: tipo, campi, legami, stemma. Non scrive niente                                  |
| `cuore/azgaar/disegno.ts`           | La carta: terra, rilievi, coste, confini. Fiumi, strade e nomi li aggiunge il servizio                      |
| `cuore/azgaar/ritorno.ts`           | I ritocchi nel file, riga per riga: senza ritocchi esce identico                                            |
| `servizi/azgaar.ts`                 | Importa, aggiorna, riporta, toglie                                                                          |

Una nota nata da lì ha `azgaar: citta:12`. In `_gdr/azgaar.json` c'è l'ultimo valore preso dalla mappa: quando il file cambia si aggiorna solo
un campo che nella nota è ancora quello. Niente viene cancellato. Il giro completo è stato provato col generatore vero (1.164): se il formato cambia, si parte
da `RIGHE` in `mappa.ts`.

## Il modello dati

Sta tutto in `dati/tipi.yaml`; le regole sono scritte in testa al file e i test le fanno rispettare.

- **Un campo è un valore, una relazione è un'altra nota.** Se il valore potrebbe avere una nota sua, è una relazione.
- **Un campo si definisce una volta sola**, nel vocabolario `campi`, e vuol dire la stessa cosa ovunque. Un tipo lo cita e può
  ritoccarne etichetta, esempio, opzioni e segretezza, mai la forma.
- **Un genere ha i campi suoi** (`per`), e anche un sì può averne: una creatura `unica` ha un piano e una tana. Per esempio: un dungeon ha livelli e accesso, un insediamento chi decide e che cosa ci si trova.
- **`base`** sono i pochi campi che si vedono subito, in tutti i generi o solo in alcuni. Gli altri stanno dietro il «+» della loro sezione; la prosa va nel testo della nota.
- **`linguette`** raggruppa le sezioni in schede interne, al massimo quattro oltre alla «Panoramica», e dice dove stanno gli
  assi, i dati di gioco e la mappa. Chi ha pochi campi non ne ha.
- **Le meccaniche** (`src/cuore/meccaniche.ts`, `src/viste/meccaniche.tsx`) sono pannelli che un tipo nomina in `linguette` o
  in `pannelli`. I loro campi hanno `pannello:` e non stanno nelle sezioni. Un campo di tipo `righe` è un elenco che si spunta o
  avanza, e nella nota resta testo: `[x] Bruciano il molo`, `[2/6] Comprare il porto`. In `per`, un `-` davanti vuol dire tranne.
- **Ogni tipo ha le sue sezioni** (`sezioni`): i temi in cui si dividono i campi e le relazioni, per esempio «Ecologia» e
  «Volontà» per una creatura, «Dottrina» e «Territorio» per una fazione. Un campo o una relazione sta in una sezione sola, e
  un test controlla che non ne resti fuori nessuno.
- **Ogni tipo ha i suoi assi** (`assi`): scale da 1 a 5 fra due poli opposti, con un'etichetta per ogni valore. Un asse si
  definisce una volta nel vocabolario `assi`; un tipo lo cita, può cambiarne poli ed etichette, e limitarlo ad alcuni generi
  con `per`. Nella nota si scrive il numero, così si ordina e si confronta. Sono riservati al master. Una scelta con cinque
  opzioni in ordine può avere anche lei due `poli`: si mostra come un asse, ma nella nota resta la parola.
- **In una voce il testo sta al centro.** Un tipo con `voce` mostra sopra il testo l'essenziale (`gdr-scheda`) e sotto tutto il resto
  (`gdr-legami`), senza cambiare i file. `domande` sono campi chiesti finché la voce è un abbozzo; senza testo, le risposte ne fanno
  le veci. `aggiungi` crea note già collegate. Usanze, tabù e leggi del posto non si copiano: `servizi/eredita.ts` li legge
  da cultura, popolo, divinità e leggi, risalendo i luoghi.
- **Un mondo, più campagne.** Quello che riguarda un gruppo sta nella nota `campagna` (`rapporti`, `svelate`, `scoperti`, `oggi`);
  quello che vale per tutti nella nota del mondo. `Indice.sovrapponi` li unisce in lettura, così le viste usano `nota.fm` e basta;
  in scrittura passa tutto da `Campagne.segna`. `nota.altrui` è di un'altra campagna, `nota.futuro` uno stato con una data
  (`stato_dal`) non ancora arrivata. Il tempo del mondo conta dalla campagna più avanti (`Tempo.segno`, `Tempo.vissuto`).
  Senza note `campagna` tutto resta nelle singole note.
- **Un'avventura raccoglie, non contiene.** Missioni e sessioni la nominano con la relazione `avventura`, e restano note loro. Senza avventure
  tutto funziona lo stesso. `servizi/avventure.ts` dice a che punto è e la conclude.
- **Quello che si trova si segna dove si trova:** `spartito` dice chi ha preso che cosa da uno scontro, un luogo o una missione; `cassa` sta nella
  campagna, o nel mondo se non ce ne sono.
- **I tipi stanno in famiglie** (`famiglia` nel modello): valgono per «Crea» e per la Home. `viste/sfoglia.tsx` dispone le note di un
  tipo ad albero, se la relazione le mette una dentro l'altra, o in gruppi. `cuore/ricerca.ts` cerca nel testo e riconosce i nomi
  scritti senza link. Missioni, indizi e scontri non hanno `voce`: al tavolo si consultano.
- **La scheda ha la forma della cosa.** `scheda` dice, per ogni tipo, immagine, dati brevi, legami in cima, citazione, carte in
  vista e se le carte sono passi; il resto va diviso per sezione, coi campi riservati segnati, e le note collegate a lato. Si legge, e un tocco su un valore lo modifica;
  «Modifica» mostra i campi da riempire. Un tipo dell'utente senza `scheda` si legge lo stesso.
- **Le stanze stanno nella nota del loro luogo**, nel blocco `gdr-stanze`: nome, che cosa si vede, che cosa nasconde, il tesoro. Quelle di un
  dungeon generato hanno anche `numero`, lo stesso del segnaposto, e `pianta`, uscite e arredi. Quella
  che conta diventa un luogo di genere `stanza`, e nell'elenco resta il link.
- **Ruolo, motivo e durata di un legame sono il testo del suo link:** `[[Corsari|capitano, fino al 1015]]`. Con «ex …» o una
  data già passata il legame è concluso: resta scritto, ma non fra i dati in cima. Obsidian lo segue quando la nota
  cambia nome; un oggetto al posto del link romperebbe le proprietà.
- **Una relazione si chiama secondo chi la scrive** (`per`): un evento «si svolge a», e un luogo separa abitanti, oggetti e pericoli.
- **Una relazione ha i suoi vincoli:** `unico` (una persona sta in un posto solo), `esclude` (alleato o nemico, non tutti e
  due), `catena` (il molo è nel porto, che è nella città; mai in tondo).

### Quando il modello cambia

- **Le note si adeguano da sole.** `cuore/migrazioni.ts` è una lista di passi, uno per versione: per rinominare un campo se ne
  aggiunge uno in fondo. All'avvio il plugin aggiorna le note e mette una copia delle vecchie in `_gdr/copie/`, in `.txt`: in `.md` avrebbero lo stesso nome di quelle vere.
- **I link si seguono.** Obsidian aggiorna quelli nella prosa e nelle relazioni; quelli dentro una frase della scheda o in un
  blocco li aggiorna `servizi/manutenzione.ts`.
- **Le tabelle** (`Tutto il mondo.base`) si riscrivono dal modello, una vista per tipo, finché l'utente non le cambia.

## Il tempo

Le regole stanno in `cuore/calendario.ts` e `cuore/tempo.ts`. Che giorno è nel mondo sta nelle impostazioni del plugin;
tutto il resto è nella nota di cui parla.

- **Un orologio** è una nota con `passi_totali`: può averlo ogni tipo con `orologio: true`. `presagi` dice che cosa si vede a
  ogni passo, `ogni` quanti giorni passano fra uno e l'altro, `mosso_il` da quando contarli.
- **«Avanza il tempo»** mostra prima che cosa succederebbe; solo dopo sposta la data e gli orologi, e lo scrive nella
  sessione se glielo chiedi.
- **La cronologia** si ricava dai campi che ogni tipo chiama `data`. Una data che non si riconosce non è un errore: finisce
  fra quelle senza data.

## Scrivere la scheda di un gioco

`schede` è un modello Handlebars che produce Markdown. Gli aiutanti saltano da soli quello che manca:

| Aiutante                       | Esempio                                | Risultato                              |
| ------------------------------ | -------------------------------------- | -------------------------------------- |
| `fila`, `righe`                | `{{fila "CA" ca "PF" (su pf pf_max)}}` | **CA** 16 · **PF** 4/9                 |
| `su`, `nota`                   | `{{nota pf dadi}}`                     | 21 (6d6)                               |
| `mod`, `segno`                 | `{{mod forza}}`                        | +3                                     |
| `piu`, `meno`, `per`, `uguale` | `{{piu a b}}`                          | somma, differenza, prodotto, confronto |
| `coppie`, `voci`               | `{{voci "Azioni" azioni}}`             | un titolo e le sue voci                |

**Gradi.** Sotto `gradi` il modulo dice quanto bene riesce un tiro, dal caso più raro: `{ nome: Successo arduo, se: "<= valore/2" }`. `se` confronta il
totale, `dado` o `valore` (il numero di `riesce`), e più condizioni si uniscono con «e». `gradi: { margine: 10 }` è per chi confronta con una difficoltà. Vale
per i tiri con `gradi: true`. `5d6s6` conta i 6 invece di sommare.

**Agganci.** Il mondo non sa di nessun gioco; è il modulo a dire, sotto `agganci`, che cosa la scheda prende seguendo una relazione: `prendi` copia
un campo, `voce` ne fa un'azione o un tratto, `somma` sceglie il migliore e aggiunge gli altri. Tre regole: il mondo non cambia mai, quello
scritto a mano vince, ogni valore dice da dove viene. Uno statblock tiene una copia dei valori, perché Atlas legge solo le proprietà: la riga
`agganci.<gioco>.segno` ricorda quali sono arrivati da fuori, così si aggiornano con la loro fonte. `agganci.<gioco>.come` è la voce del
catalogo a cui la nota somiglia. Se una fonte non si trova, la nota non si tocca.

Le regole in numeri (difficoltà, valori tipici di un mostro, influenza, terreni, botteghe, che cosa tirare per sapere) stanno sotto `regole`, e chi non le ha non
vede quei pannelli. Le legge e le controlla `cuore/regole.ts`: una chiave nuova va aggiunta lì, e una parola sbagliata si dice nelle impostazioni. Un file
che comincia con `modifica: dnd55` cambia solo quello che nomina: è il modo di giocare con regole proprie senza copiare il modulo.

## Contenuti per un altro gioco

Un file JSON con `formato: "gdr-contenuti"`, `versione: 1`, `id`, `nome`, `gioco` e `voci`. Ogni voce ha
`id`, `nome`, `genere`, `riga` e `testo` (Markdown). Con `tipo` si può portare nel mondo; con `gioco` porta
i suoi valori, e una `creatura` o un `personaggio` entrano negli scontri coi suoi numeri.

### Contenuti scritti nel vault

Una nota con `catalogo: classe` (o `sottoclasse`, `specie`, `background`, `talento`, `incantesimo`, `mostro`, `oggetto`,
`equipaggiamento`, `condizione`, `regola`) è una voce del catalogo, senza `tipo` e quindi fuori dal mondo. I campi di ogni
genere stanno in `src/cuore/propri.ts`; di un `mostro` si legge il testo, col blocco delle statistiche in
`src/cuore/blocco.ts`. `manuale` dice da quale libro viene e la tiene fuori dal file da condividere; `basato_su` porta
l'attribuzione della voce da cui è partita.

## Licenze

Codice MIT. SRD 5.2.1 CC-BY-4.0. Le piante delle città usano il generatore di [Mapsmith](https://github.com/WickedCreativeSystems/mapsmith), MIT, in
`src/esterni/mapsmith`, con nomi e frasi nostri. Le figure degli stemmi vengono da
[game-icons.net](https://game-icons.net), CC BY 3.0, di Lorc, Delapouite e Caro Asercion, in `src/esterni/game-icons`. Le mappe di [Fantasy Map Generator](https://github.com/Azgaar/Fantasy-Map-Generator) si leggono rifacendo il suo conto delle celle, MIT, licenza in `src/esterni/azgaar`; usa [Delaunator](https://github.com/mapbox/delaunator), ISC. Atlas VTT AGPL-3.0, scaricato dalla build e non modificato. I caratteri dei documenti sono IM Fell English, La Belle Aurore e Pirata One, OFL 1.1, in `src/esterni/caratteri`. Dettagli in [LICENSE](LICENSE).
