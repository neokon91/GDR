/**
 * @file Punto di ingresso del plugin: registrazione di viste, blocchi, comandi ed eventi, e composizione dei servizi.
 * I regolamenti sono definiti nei moduli YAML.
 */
import {
  type Editor,
  MarkdownRenderChild,
  Notice,
  Plugin,
  type MarkdownPostProcessorContext,
  TFile,
  TFolder,
} from "obsidian";
import { render, type ComponentChild } from "preact";
import { FinestraAppunto } from "./finestre/appunto";
import { FinestraCrea } from "./finestre/crea";
import { Impostazioni } from "./impostazioni";
import { Campagne } from "./servizi/campagne";
import { FinestraAzgaar } from "./finestre/azgaar";
import { FinestraCreazione } from "./finestre/creazione";
import { FinestraProprio } from "./finestre/proprio";
import { FinestraMazzo } from "./finestre/mazzo";
import { FinestraCampagna } from "./finestre/campagna";
import { FinestraAccampamento } from "./finestre/accampamento";
import { FinestraCompila } from "./finestre/compila";
import { Elenchi, type FiltroSalvato } from "./servizi/elenchi";
import { Eredita } from "./servizi/eredita";
import { Agganci } from "./servizi/agganci";
import { Copertine } from "./servizi/copertine";
import { Pacchi } from "./servizi/pacchi";
import { Missioni } from "./servizi/missioni";
import { Avventure } from "./servizi/avventure";
import { Annulla } from "./servizi/annulla";
import { Atlas } from "./servizi/atlas";
import { Configurazione } from "./servizi/configurazione";
import { Contenuti } from "./servizi/contenuti";
import { Dadi } from "./servizi/dadi";
import { Indice } from "./servizi/indice";
import { Legami } from "./servizi/legami";
import { Manutenzione, TABELLE } from "./servizi/manutenzione";
import { Note } from "./servizi/note";
import { Qui } from "./servizi/qui";
import { Reputazioni } from "./servizi/reputazione";
import { Riepiloghi } from "./servizi/riepilogo";
import { Botteghe } from "./servizi/botteghe";
import { Aggiunte } from "./servizi/aggiunte";
import { Chiusure } from "./servizi/chiusure";
import { Cassa } from "./servizi/cassa";
import { Scontri } from "./servizi/scontri";
import { Percorsi } from "./servizi/percorsi";
import { Mosse } from "./servizi/mosse";
import { Accampamento } from "./servizi/accampamento";
import { Compagni } from "./servizi/compagni";
import { Dicerie } from "./servizi/dicerie";
import { Vocaboli } from "./viste/vocaboli";
import { Sessioni, type Fase } from "./servizi/sessioni";
import { Sito } from "./servizi/sito";
import { Stanze } from "./servizi/stanze";
import { Profili } from "./servizi/profili";
import { Scene } from "./servizi/scene";
import { Azgaar } from "./servizi/azgaar";
import { Documenti } from "./servizi/documenti";
import { Mazzo } from "./servizi/mazzo";
import { Carte } from "./servizi/carte";
import { Meteo } from "./servizi/meteo";
import { Carattere } from "./servizi/carattere";
import { Pagine } from "./servizi/pagine";
import { Schede } from "./servizi/schede";
import { EsagoniDelMondo } from "./servizi/esagoni";
import { Invia } from "./servizi/invia";
import { LibroDelMondo } from "./servizi/libro";
import { FinestraGenera } from "./finestre/genera";
import { FinestraLibro } from "./finestre/libro";
import { Bacheca } from "./servizi/bacheca";
import { FinestraGiocatori } from "./finestre/giocatori";
import { Master } from "./servizi/master";
import { Platea, VISTA_PLATEA } from "./servizi/platea";
import { VistaPlatea } from "./viste/platea";
import { Piante } from "./servizi/citta";
import { Stemmi } from "./servizi/stemmi";
import { SOLO_MONDO } from "./cuore/gioco";
import type { IdTipo } from "./cuore/entita";
import type { Rovescia } from "./cuore/conto-alla-rovescia";
import { Tempo } from "./servizi/tempo";
import { TempoReale } from "./servizi/tempo-reale";
import { Tabelle } from "./servizi/tabelle";
import { nomeFile } from "./cuore/modello";
import { BLOCCHI } from "./viste/blocchi";
import { Vista } from "./viste/comuni";
import { Riparo } from "./viste/riparo";
import { Gestione as GestioneMondo, VISTA_GESTIONE } from "./servizi/gestione";
import { Integrita } from "./servizi/integrita";
import { segueIlClic } from "./servizi/cursore";
import { Interfaccia, VISTA_HOME, VISTA_NAVIGA } from "./servizi/interfaccia";
import { TEMA_INIZIALE } from "./cuore/temi";
import { FinestraTema } from "./finestre/tema";
import { VistaGestione } from "./viste/gestione";
import { VistaNaviga } from "./viste/naviga";
import { VistaHome } from "./viste/home";
import { disegnaRegia } from "./viste/regia";

type DatiPlugin = {
  mondo: string;
  gioco: string;
  /** Solo worldbuilding: nella Home sono omessi gli strumenti di gioco. */
  soloMondo: boolean;
  /** Converte le etichette del profilo in tag. */
  tagProfilo: boolean;
  /** Modalità app. */
  app: boolean;
  /** Tema del plugin; vuoto per mantenere l'aspetto di Obsidian. */
  tema: string;
  homeAllAvvio: boolean;
  pacchetti: string[];
  /** Conti alla rovescia attivi, in tempo reale. */
  rovescia: Rovescia[];
  /** Versione del modello dati delle note; 0 se non registrata. */
  modello: number;
  /** Hash delle basi generate; 0 se mai generate. */
  tabelle: number;
  /** Hash dei modelli di statblock installati in Atlas. Quelli modificati dall'utente non vengono aggiornati. */
  modelli: Record<string, number>;
  /** Raccolte di Atlas già configurate per il gioco selezionato. */
  sistemate: string[];
  /** Cartelle personalizzate per tipo di nota. */
  cartelle: Record<string, string>;
  /** Filtri salvati. */
  filtri: FiltroSalvato[];
  /** Ultima versione obsoleta del catalogo già segnalata. */
  avvisato: string;
  /** Raccolta di Atlas usata per token e mappe; vuota per quella predefinita. */
  raccolta: string;
  /** Carte da stampare: note o voci del catalogo (`voce:…`). */
  mazzo: string[];
  /** Regole e note fissate. */
  master: { fissate: string[] };
  /** Incongruenze tra date ignorate dall'utente. */
  dateBuone: string[];
  /** Stato delle sezioni richiudibili, per titolo: `true` se chiusa. */
  ripiegate: Record<string, boolean>;
  /** Mostra i primi passi fino al completamento o alla chiusura. */
  primiPassi: boolean;
  /** Aspetto del sito dei giocatori. */
  aspettoSito: string;
  /** Usa il carattere decorativo per i titoli. */
  antico: boolean;
  /** Data dell'ultima modifica manuale del meteo e numero di modifiche. */
  meteo: { giorno: number; giro: number };
  /** Data corrente del mondo, nel formato del calendario. */ oggi: string;
  /** Percorso della campagna attiva; vuoto in assenza di campagne. */ campagna: string;
};
type PrimoMondo = {
  mondo: string;
  premessa: string;
  gioco: string;
  luogo: string;
  chi: string;
  guaio: string;
  gente?: string;
};

/** Paragrafo in cui si trova il cursore. I blocchi di codice sono esclusi. */
function paragrafo(editor: Editor): string {
  let da = editor.getCursor().line,
    a = da;
  const piena = (n: number) => n >= 0 && n < editor.lineCount() && !!editor.getLine(n).trim();
  if (!piena(da)) return "";
  while (piena(da - 1)) da--;
  while (piena(a + 1)) a++;
  const t = Array.from({ length: a - da + 1 }, (_, i) => editor.getLine(da + i)).join("\n");
  return /^\s*(`{3,}|~{3,}|---)/m.test(t) ? "" : t.trim();
}

export default class Nucleo extends Plugin {
  dati: DatiPlugin = {
    mondo: "",
    gioco: "",
    homeAllAvvio: true,
    pacchetti: ["profondo"],
    rovescia: [],
    modello: 0,
    tabelle: 0,
    modelli: {},
    cartelle: {},
    filtri: [],
    sistemate: [],
    avvisato: "",
    raccolta: "",
    mazzo: [],
    master: { fissate: [] },
    dateBuone: [],
    ripiegate: {},
    primiPassi: false,
    soloMondo: false,
    tagProfilo: true,
    app: false,
    tema: "",
    aspettoSito: "pergamena",
    antico: true,
    meteo: { giorno: -1, giro: 0 },
    oggi: "",
    campagna: "",
  };

  config = new Configurazione(this);
  contenuti = new Contenuti(this);
  indice = new Indice(
    this.app,
    () => this.config.modello,
    (d) => this.tempo.passata(d),
    () => this.dati,
  );
  note = new Note(this);
  annulla = new Annulla(this);
  eredita = new Eredita(this);
  elenchi = new Elenchi(this);
  campagne = new Campagne(this);
  cassa = new Cassa(this);
  chiusure = new Chiusure(this);
  aggiunte = new Aggiunte(this);
  botteghe = new Botteghe(this);
  legami = new Legami(this);
  sessioni = new Sessioni(this);
  percorsi = new Percorsi(this);
  mosse = new Mosse(this);
  dicerie = new Dicerie(this);
  compagni = new Compagni(this);
  accampamento = new Accampamento(this);
  vocaboli = new Vocaboli(this);
  scontri = new Scontri(this);
  tabelle = new Tabelle(this);
  tempo = new Tempo(this);
  documenti = new Documenti(this);
  mazzo = new Mazzo(this);
  invia = new Invia(this);
  schede = new Schede(this);
  pagine = new Pagine(this);
  carattere = new Carattere(this);
  esagoni = new EsagoniDelMondo(this);
  carte = new Carte(this);
  azgaar = new Azgaar(this);
  meteo = new Meteo(this);
  platea = new Platea(this);
  master = new Master(this);
  bacheca = new Bacheca(this);
  libro = new LibroDelMondo(this);
  piante = new Piante(this);
  stemmi = new Stemmi(this);
  tempoReale = new TempoReale(this);
  agganci = new Agganci(this);
  qui = new Qui(this);
  avventure = new Avventure(this);
  missioni = new Missioni(this);
  pacchi = new Pacchi(this);
  copertine = new Copertine(this);
  reputazione = new Reputazioni(this);
  dadi = new Dadi(this);
  sito = new Sito(this);
  riepiloghi = new Riepiloghi(this);
  stanze = new Stanze(this);
  scene = new Scene(this);
  profili = new Profili(this);
  gestione = new GestioneMondo(this);
  interfaccia = new Interfaccia(this);
  atlas = new Atlas(this);
  manutenzione = new Manutenzione(this);
  integrita = new Integrita(this);

  /** Stato dell'interfaccia non persistente: schede in modifica, focus da ripristinare, testi non salvati. */
  schermo = {
    aperte: new Set<string>(),
    compila: new Set<string>(),
    linguette: new Map<string, string>(),
    vivi: new Map<string, unknown>(),
    mosse: new Map<string, unknown>(),
    /** Turni di guardia per nota. */
    guardia: {} as Record<string, number>,
    fuoco: "",
    /** Campo da aprire in modifica nella sezione di scheda che lo contiene. */
    chiede: null as { path: string; chiave: string } | null,
    /** Testi non ancora inviati, per campo. */
    bozze: new Map<string, string>(),
  };
  /** Richiesto dall'interfaccia `HoverParent` di Obsidian. */
  hoverPopover = null;
  private ascoltatori = new Set<() => void>();
  private attesa = 0;
  /** `true` al termine dell'indicizzazione del vault; prima i collegamenti possono risultare non risolti. */
  private pronto = false;

  async onload() {
    this.dati = { ...this.dati, ...((await this.integrita.impostazioni()) as Partial<DatiPlugin> | null) };
    this.addSettingTab(new Impostazioni(this));
    this.tempoReale.riprendi();
    this.registerInterval(window.setInterval(() => this.tempoReale.guarda(), 1000));
    this.atlas.disegna = (el, path, chiudi) => disegnaRegia(this, el, path, chiudi);
    this.registerView(VISTA_HOME, (leaf) => new VistaHome(leaf, this));
    this.registerView(VISTA_GESTIONE, (leaf) => new VistaGestione(leaf, this));
    segueIlClic(this, document);
    this.registerView(VISTA_NAVIGA, (leaf) => new VistaNaviga(leaf, this));
    this.registerView(VISTA_PLATEA, (leaf) => new VistaPlatea(leaf, this));
    this.addRibbonIcon("house", "Home del mondo", () => void this.apriHome());
    this.addRibbonIcon("library-big", "Gestione del mondo", () => void this.gestione.apri());
    this.addRibbonIcon("dices", "Sessione in corso", () => void this.sessioneInCorso("gioca"));
    this.comandi();
    // Un processore per ogni linguaggio, perché la riga di apertura del blocco non è sempre disponibile.
    for (const [nome, vista] of Object.entries(BLOCCHI))
      this.registerMarkdownCodeBlockProcessor(`gdr-${nome}`, (corpo, el, ctx) =>
        this.monta((path) => vista(this, path, corpo), el, ctx),
      );
    this.registerMarkdownPostProcessor((el) => {
      this.dadi.bottoni(el);
      this.contenuti.bottoni(el);
      this.vocaboli.segna(el);
    });
    this.registerEditorExtension(this.vocaboli.editor());
    this.registerDomEvent(document, "click", this.vocaboli.tocco);
    this.registerEvent(this.app.metadataCache.on("changed", () => this.cambiato()));
    this.registerEvent(this.app.metadataCache.on("changed", (f) => this.scene.segui(f)));
    this.register(() => this.scene.ferma());
    this.register(() => this.profili.ferma());
    this.registerEvent(
      this.app.metadataCache.on("resolved", () => {
        this.cambiato();
        // Su un nuovo dispositivo le note sono sincronizzate progressivamente e il mondo può risultare disponibile in
        // seguito.
        if (this.pronto) void this.integrita.riconosci();
      }),
    );
    this.registerEvent(this.app.metadataCache.on("changed", () => this.contenutiPropri()));
    this.registerEvent(this.app.vault.on("delete", () => this.contenutiPropri()));
    this.registerEvent(
      this.app.vault.on("rename", (f, prima) => {
        if (f instanceof TFolder) this.spostata(f.path, prima);
        if (f instanceof TFile) {
          this.manutenzione.rinominata(f, prima);
          this.scene.rinominata(f, prima);
          void this.atlas.rinominata(f, prima);
          this.campagne.rinominata(prima, f.path);
          this.platea.rinominata(prima, f.path);
          this.azgaar.rinominato(f, prima);
          this.contenutiPropri();
          this.mazzo.rinominata(prima, f.path);
          this.master.rinominata(prima, f.path);
        }
        // Il nome del mondo coincide con quello della sua nota.
        const nota = this.indice.nota(prima) ?? this.indice.nota(f.path);
        if (f instanceof TFile && nota?.tipo === "mondo" && f.basename !== nomeFile(this.dati.mondo)) {
          this.dati.mondo = f.basename;
          void this.salva();
        }
        this.cambiato();
      }),
    );
    // Atlas può essere attivato o disattivato dopo l'avvio del plugin.
    for (const e of ["atlas-vtt:api-ready", "atlas-vtt:api-unload"])
      this.registerEvent(
        this.app.workspace.on(e as "quit", () => {
          void this.atlas.preparaModelli();
          this.atlas.menuDeiToken();
          this.avvisa();
        }),
      );
    // Atlas mostra il proprio pannello all'apertura di una nota o al cambio di layout.
    for (const e of ["layout-change", "file-open", "atlas-vtt:statblock-panel-changed"])
      this.registerEvent(this.app.workspace.on(e as "layout-change", () => this.atlas.togliDoppioni()));
    this.registerEvent(this.app.workspace.on("layout-change", () => this.atlas.smetteDiAspettare()));
    this.registerEvent(
      this.app.vault.on("modify", (f) => {
        if (f instanceof TFile) void this.azgaar.cambiato(f);
      }),
    );
    this.registerEvent(this.app.vault.on("delete", () => this.cambiato()));
    this.app.workspace.onLayoutReady(async () => {
      this.scene.ricorda();
      this.registerEvent(this.app.metadataCache.on("changed", (f) => this.profili.segui(f)));
      this.registerEvent(
        this.app.vault.on("create", (f) => {
          if (f instanceof TFile) void this.atlas.nata(f);
        }),
      );
      this.registerEvent(
        this.app.workspace.on("file-open", (f) => {
          if (f) this.note.accogli(f);
          void this.note.riordina(f);
        }),
      );
      this.registerEvent(this.app.workspace.on("active-leaf-change", () => this.note.guarda()));
      await this.config.carica();
      this.vesti();
      await this.contenuti.rileggiPropri();
      await this.manutenzione.aggiornaModello();
      await this.manutenzione.aggiornaTabelle();
      await this.atlas.preparaModelli();
      this.atlas.menuDeiToken();
      await this.contenuti.avvisaSeVecchio();
      await this.azgaar.carica();
      // Chiude la vista autonoma dello schermo del master, rimossa dopo la 0.10.
      this.app.workspace.detachLeavesOfType("gdr-master");
      this.pronto = true;
      this.agganci.presto();
      this.integrita.presto();
      await this.integrita.riconosci();
      void this.integrita.custodisci();
      if (!this.dati.mondo || this.dati.homeAllAvvio) await this.apriHome();
      await this.interfaccia.risveglia([VISTA_HOME, VISTA_GESTIONE, "atlas-vtt-dashboard"]);
      await this.interfaccia.applica();
      this.registerEvent(
        this.app.workspace.on("window-open", (w) => {
          this.interfaccia.colora(w.doc.body);
          segueIlClic(this, w.doc);
        }),
      );
      this.registerEvent(this.app.workspace.on("layout-change", () => this.interfaccia.maiVuota()));
    });
  }
  onunload() {
    this.atlas.chiudiRegia();
    this.atlas.togliMenu();
    this.interfaccia.ferma();
    window.clearTimeout(this.attesa);
    this.agganci.ferma();
    this.manutenzione.ferma();
    this.integrita.ferma();
  }

  private presto = 0;
  private contenutiPropri() {
    window.clearTimeout(this.presto);
    this.presto = window.setTimeout(() => void this.contenuti.rileggiPropri(), 400);
  }

  /** Caratteri della finestra principale. */
  vesti() {
    this.documenti.caratteri(activeDocument);
    activeDocument.body.toggleClass("gdr-antico", this.dati.antico);
    this.interfaccia.colora(activeDocument.body);
  }
  /** Azioni invocabili tramite URI. Aprono viste o finestre e non eseguono scritture automatiche. */
  readonly daFuori: Record<string, { nome: string; fai: (testo: string) => unknown }> = {
    appunto: { nome: "Appunto rapido", fai: (t) => new FinestraAppunto(this, t).open() },
    sessione: { nome: "Sessione in corso", fai: () => this.sessioneInCorso() },
    /** Conservata per i collegamenti creati con le versioni fino alla 0.10. */
    master: { nome: "", fai: () => this.sessioneInCorso("gioca") },
    home: { nome: "Home", fai: () => this.apriHome() },
    gestione: { nome: "Gestione del mondo", fai: () => this.gestione.apri() },
  };
  /** URI per il dispositivo mobile: `obsidian://gdr?vault=…&apri=appunto`. */
  collegamento = (che: string): string =>
    `obsidian://gdr?vault=${encodeURIComponent(this.app.vault.getName())}&apri=${che}`;
  async sessioneInCorso(fase?: Fase) {
    const s = this.indice.ultimaSessione();
    if (s && fase) this.sessioni.ricordaFase(s.file.path, fase);
    await (s ? this.note.apri(s.file) : this.sessioni.nuova());
  }
  private comandi() {
    this.registerObsidianProtocolHandler("gdr", ({ apri = "home", testo = "" }) => {
      const che = Object.hasOwn(this.daFuori, apri) ? this.daFuori[apri] : undefined;
      if (che) this.app.workspace.onLayoutReady(() => void che.fai(testo));
      else new Notice(`Collegamento non riconosciuto: «${apri}».`);
    });
    const comando = (id: string, name: string, callback: () => unknown, icon?: string) =>
      this.addCommand({ id, name, ...(icon && { icon }), callback: () => void callback() });
    comando("home", "Apri la Home", () => this.apriHome());
    comando("gestione", "Apri la gestione del mondo", () => this.gestione.apri());
    comando("tema", "Cambia tema", () => new FinestraTema(this).open());
    comando("app", "Modalità app: attiva o disattiva", () => this.interfaccia.cambia(!this.dati.app));
    comando("crea", "Crea una nota", () => this.finestraCrea(), "file-plus");
    comando("genera", "Generatori", () => new FinestraGenera(this).open());
    comando("campagna", "Nuova campagna", () => new FinestraCampagna(this).open());
    comando("personaggio", "Creazione guidata di un personaggio", () => new FinestraCreazione(this).open());
    comando("sessione", "Nuova sessione", () => this.sessioni.nuova());
    comando("appunto", "Appunto rapido nella sessione in corso", () => new FinestraAppunto(this).open(), "sticky-note");
    comando("gioca", "Apri la sessione in corso", () => this.sessioneInCorso());
    comando("scontro", "Nuovo scontro", () => this.scontri.nuovo(null));
    comando("tempo", "Avanza il tempo", () => this.tempo.chiedi());
    this.addCommand({
      id: "scheda",
      name: "Ripristina la scheda di questa nota",
      checkCallback: (prova) => {
        const f = this.app.workspace.getActiveFile();
        if (!f || !this.note.senzaScheda(f)) return false;
        if (!prova) void this.note.ridaiScheda(f);
        return true;
      },
    });
    this.registerEvent(
      this.app.workspace.on("file-menu", (m, f) => {
        if (!(f instanceof TFile) || f.extension !== "md" || f.path.startsWith("_gdr/")) return;
        const voce = (titolo: string, fai: () => unknown) =>
          m.addItem((i) =>
            i
              .setTitle(titolo)
              .setIcon("layout-list")
              .onClick(() => void fai()),
          );
        if (this.note.senzaScheda(f)) voce("Ripristina la scheda", () => this.note.ridaiScheda(f));
        else if (!this.indice.nota(f.path)) voce("Assegna un tipo", () => this.finestraCrea(f.basename, f));
      }),
    );
    this.registerEvent(
      this.app.workspace.on("editor-menu", (m, editor, vista) => {
        const f = vista.file,
          brano = editor.getSelection().trim() || paragrafo(editor);
        if (!f || !brano || !this.indice.nota(f.path)) return;
        m.addItem((i) =>
          i
            .setTitle("Mostra ai giocatori")
            .setIcon("eye")
            .onClick(() => void this.sito.mostra(f, brano)),
        );
      }),
    );
    this.addCommand({
      id: "mostra-brano",
      name: "Mostra ai giocatori il testo selezionato",
      editorCheckCallback: (prova, editor, vista) => {
        const f = vista.file,
          brano = editor.getSelection().trim() || paragrafo(editor);
        if (!f || !brano || !this.indice.nota(f.path)) return false;
        if (!prova) void this.sito.mostra(f, brano);
        return true;
      },
    });
    this.addCommand({
      id: "elenco",
      name: "Inserisci un elenco filtrato",
      editorCallback: (editor) => editor.replaceSelection("\n```gdr-elenco\n```\n"),
    });
    this.addCommand({
      id: "regia",
      name: "Apri la sessione sulla mappa di Atlas",
      checkCallback: (prova) => {
        if (!this.atlas.api) return false;
        if (!prova) void this.atlas.regia();
        return true;
      },
    });
    comando("accampamento", "Accampamento del gruppo", () => new FinestraAccampamento(this).open());
    comando("consulta", "Apri il catalogo", () => this.contenuti.consulta());
    comando("importa-avventura", "Importa un'avventura", () => this.pacchi.scegli());
    comando("contenuto", "Aggiungi un contenuto al catalogo", () => new FinestraProprio(this).open());
    comando("annulla", "Annulla l'ultima modifica di una scheda", () => this.annulla.ultima());
    comando("riepilogo", "Stampa l'ultima sessione per chi conduce", () => this.riepiloghi.genera());
    comando("azgaar", "Mappa di Azgaar: importa o aggiorna", () => this.finestraAzgaar());
    comando("carte", "Carte da stampare", () => new FinestraMazzo(this).open());
    comando("schermo", "Apri lo schermo dei giocatori", () => this.platea.apri());
    comando("giocatori", "Per i giocatori: sito, bacheca, schermo, pagine", () => new FinestraGiocatori(this).open());
    comando("libro", "Libro del mondo, da stampare", () => new FinestraLibro(this).open());
    comando("sito", "Aggiorna il sito dei giocatori", () => this.sito.genera());
    comando("pagine", "Crea le pagine personali dei giocatori", () => this.pagine.chiedi(this.pagine.giocanti()));
    this.addCommand({
      id: "tipo",
      name: "Assegna un tipo a questa nota",
      checkCallback: (prova) => {
        const f = this.app.workspace.getActiveFile();
        const si = f?.extension === "md" && !this.indice.nota(f.path);
        if (si && !prova) this.finestraCrea(f.basename, f);
        return si;
      },
    });
    this.addCommand({
      id: "modifica",
      name: "Modifica i campi di questa nota",
      icon: "pencil-line",
      checkCallback: (prova) => {
        const f = this.app.workspace.getActiveFile();
        const n = f && this.indice.nota(f.path);
        if (n && !prova) new FinestraCompila(this, n.file.path).open();
        return !!n;
      },
    });
    this.addCommand({
      id: "collega",
      icon: "link",
      name: "Collega questa nota",
      checkCallback: (prova) => {
        const f = this.app.workspace.getActiveFile();
        const n = f && this.indice.nota(f.path);
        if (n && !prova) this.legami.collega(n);
        return !!n;
      },
    });
  }
  /** Monta un componente in un blocco e lo smonta alla rimozione. */
  private monta(cosa: (path: string) => ComponentChild, el: HTMLElement, ctx: MarkdownPostProcessorContext) {
    const figlio = new MarkdownRenderChild(el);
    figlio.register(() => render(null, el));
    // Ctrl+Z annulla le modifiche della scheda, tranne che nei campi di testo.
    figlio.registerDomEvent(el, "keydown", (e) => {
      if (e.key.toLowerCase() !== "z" || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
      const dove = e.target as HTMLElement;
      if (dove.matches("textarea, input:not([type='checkbox'], [type='radio'])")) return;
      e.preventDefault();
      e.stopPropagation();
      void this.annulla.ultima();
    });
    const disegna = (path: string) =>
      render(
        <Vista.Provider value={el}>
          <Riparo key={path}>{cosa(path)}</Riparo>
        </Vista.Provider>,
        el,
      );
    // Aggiorna il percorso alla ridenominazione, perché Obsidian non ricrea i blocchi.
    let path = ctx.sourcePath;
    figlio.registerEvent(
      this.app.vault.on("rename", (f, prima) => {
        if (prima === path) disegna((path = f.path));
      }),
    );
    ctx.addChild(figlio);
    disegna(path);
  }

  /** Aggiorna la cartella di destinazione di un tipo dopo una ridenominazione o uno spostamento. */
  private spostata(path: string, prima: string) {
    const suoi = this.config.modello.tipi.filter((t) => t.cartella === prima);
    if (!suoi.length) return;
    for (const t of suoi) this.dati.cartelle[t.id] = t.cartella = path;
    void this.salva();
  }

  // --- Notifica dei componenti ---
  ascolta(f: () => void): () => void {
    this.ascoltatori.add(f);
    return () => void this.ascoltatori.delete(f);
  }
  /** Aggiornamento immediato. */
  finestraAzgaar() {
    new FinestraAzgaar(this).open();
  }
  avvisa() {
    for (const f of [...this.ascoltatori]) f();
    this.atlas.togliDoppioni();
  }
  /** Aggiornamento differito, unico per modifiche ravvicinate. */
  cambiato() {
    this.indice.scaduto();
    this.agganci.scaduto();
    if (this.pronto) {
      this.agganci.presto();
      this.integrita.presto();
    }
    window.clearTimeout(this.attesa);
    this.attesa = window.setTimeout(() => this.avvisa(), 60);
  }

  // --- Impostazioni e altri plugin ---
  /** Ricarica le impostazioni modificate da un altro dispositivo, per evitarne la sovrascrittura. */
  async onExternalSettingsChange() {
    this.dati = { ...this.dati, ...((await this.integrita.impostazioni()) as Partial<DatiPlugin> | null) };
    await this.config.carica();
    this.vesti();
    if (this.interfaccia.accesa !== document.body.hasClass("gdr-app")) await this.interfaccia.applica();
  }
  async salva() {
    await this.saveData(this.dati);
    this.cambiato();
  }
  acceso(id: string): boolean {
    return !!(this.app as unknown as { plugins?: { plugins?: Record<string, unknown> } }).plugins?.plugins?.[id];
  }

  // --- Home ---
  /** Creazione di una nota. Con `file` assegna un tipo a una nota esistente. */
  finestraCrea(nome = "", file: TFile | null = null, tipo: IdTipo | "" = "") {
    new FinestraCrea(this, nome, file, tipo).open();
  }
  async apriHome() {
    const { workspace } = this.app;
    const gia = workspace.getLeavesOfType(VISTA_HOME)[0];
    if (gia) {
      await workspace.revealLeaf(gia);
      workspace.setActiveLeaf(gia, { focus: true });
      return;
    }
    // Al primo avvio sostituisce la nota `Leggimi`.
    const accanto = this.dati.mondo && workspace.getActiveFile();
    await workspace.getLeaf(accanto ? "tab" : false).setViewState({ type: VISTA_HOME, active: true });
  }
  /** Apre una base del mondo sulla vista indicata. */
  async apriTabelle(vista = "") {
    const { workspace } = this.app;
    const gia = workspace.getLeavesOfType("bases")[0];
    if (gia) workspace.setActiveLeaf(gia, { focus: true });
    await workspace.openLinkText(`${TABELLE}${vista && `#${vista}`}`, "", gia ? false : "tab");
  }
  /** Apre la nota del mondo, creandola se necessario. */
  async notaMondo(): Promise<TFile | null> {
    return this.indice.mondo()?.file ?? (await this.note.crea("mondo", nomeFile(this.dati.mondo) || "Mondo"));
  }
  async apriMondo() {
    const f = await this.notaMondo();
    if (f) await this.note.apri(f);
  }
  /** Modalità solo worldbuilding, valida in assenza di sessioni e personaggi giocanti. */
  get senzaTavolo(): boolean {
    return this.dati.soloMondo && !this.indice.ultimaSessione() && !this.indice.gruppo().length;
  }
  /** Cerca le note con lo stesso tag. */
  cercaTag(tag: string) {
    const { internalPlugins } = this.app as unknown as {
      internalPlugins?: { getPluginById(id: string): { instance?: { openGlobalSearch?(q: string): void } } | null };
    };
    const cerca = internalPlugins?.getPluginById("global-search")?.instance;
    if (cerca?.openGlobalSearch) cerca.openGlobalSearch(`tag:#${tag}`);
    else new Notice("La ricerca di Obsidian è disattivata: si riattiva tra i plugin di base.");
  }
  /** Imposta il gioco, nessun gioco o il solo worldbuilding. */
  scegliGioco(id: string) {
    this.dati.soloMondo = id === SOLO_MONDO;
    this.dati.gioco = this.dati.soloMondo ? "" : id;
  }
  /** Rinomina il mondo e la relativa nota. */
  async rinominaMondo(nome: string) {
    if (!nome.trim()) return;
    this.dati.mondo = nome.trim();
    const file = this.indice.mondo()?.file,
      pulito = nomeFile(nome);
    if (file && pulito && pulito !== file.basename) {
      const a = `${file.parent?.path === "/" ? "" : `${file.parent?.path}/`}${pulito}.md`;
      if (!this.app.vault.getAbstractFileByPath(a)) await this.app.fileManager.renameFile(file, a);
    }
    await this.salva();
  }
  /** Attiva o disattiva un pacchetto di tipi. Le note restano invariate. */
  async accendi(id: string, si: boolean) {
    this.dati.pacchetti = [...this.dati.pacchetti.filter((x) => x !== id), ...(si ? [id] : [])];
    await this.salva();
    await this.config.carica();
    await this.manutenzione.aggiornaTabelle();
  }
  /** Creazione iniziale del mondo con le note collegate. I campi vuoti sono ignorati. */
  async comincia(r: PrimoMondo) {
    // Il nome del mondo è impostato per primo, perché usato nelle proprietà delle note.
    this.dati.mondo = r.mondo.trim();
    this.scegliGioco(r.gioco);
    this.dati.primiPassi = true;
    // Modalità app e tema sono attivati solo nei vault vuoti; negli altri l'aspetto resta invariato.
    const nuovo = !this.app.vault
      .getMarkdownFiles()
      .some((f) => f.path !== "Leggimi.md" && !f.path.startsWith("_gdr/"));
    this.dati.app = nuovo;
    this.dati.tema = nuovo ? TEMA_INIZIALE : "";
    this.vesti();
    if (r.premessa.trim()) await this.note.crea("mondo", this.dati.mondo, { in_breve: r.premessa.trim() });
    // Il collegamento è generato da Obsidian, per gestire l'omonimia tra luogo e mondo.
    const link = (f: TFile | null) => (f ? [this.note.link(f, "")] : []);
    const gente = r.gente ? await this.note.crea("cultura", r.gente) : null;
    const luogo = await this.note.crea("luogo", r.luogo, gente ? { appartiene_a: link(gente) } : {});
    const chi = await this.note.crea("personaggio", r.chi, { si_trova_in: link(luogo) });
    const minaccia = { passi: 0, passi_totali: 6, coinvolge: [...link(luogo), ...link(chi)] };
    const guaio = await this.note.crea("evento", r.guaio, minaccia);
    await this.salva();
    await this.interfaccia.applica();
    if (guaio ?? luogo ?? chi ?? gente) new Notice("Mondo creato. Le prime note sono già collegate tra loro.");
  }
}
