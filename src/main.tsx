// GDR NUCLEO: mondo, relazioni e sessioni. Nessun regolamento: il gioco è un modulo YAML.
// Qui si accende il plugin e si mettono insieme i pezzi; il lavoro lo fanno i servizi.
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
  /** Il vault serve a costruire il mondo, non a giocarci: la Home non propone il tavolo. */
  soloMondo: boolean;
  /** Le etichette del profilo diventano tag della nota. */
  tagProfilo: boolean;
  /** Modalità app: il menu del mondo al posto degli strumenti di Obsidian. */
  app: boolean;
  /** Il tema del plugin; vuoto lascia l'aspetto di Obsidian. */
  tema: string;
  homeAllAvvio: boolean;
  pacchetti: string[];
  /** I conti alla rovescia in corso, in minuti veri. */
  rovescia: Rovescia[];
  /** La versione del modello dati con cui sono scritte le note; 0 se nessuno l'ha mai segnata. */
  modello: number;
  /** L'impronta delle tabelle scritte dal plugin; 0 se non le ha mai scritte. */
  tabelle: number;
  /** Le impronte dei modelli di scheda messi in Atlas: uno cambiato da chi gioca non si tocca più. */
  modelli: Record<string, number>;
  /** Le raccolte di Atlas già preparate per il gioco scelto. */
  sistemate: string[];
  /** Dove nascono le note di un tipo, quando la sua cartella ha cambiato nome o posto. */
  cartelle: Record<string, string>;
  /** I filtri salvati nella gestione del mondo. */
  filtri: FiltroSalvato[];
  /** L'ultimo catalogo di cui si è già detto che è vecchio. */
  avvisato: string;
  /** La raccolta di Atlas dove vanno token e mappe di questo mondo; vuota, quella di Atlas. */
  raccolta: string;
  /** Le carte da stampare messe da parte: note, o `voce:…` del catalogo. */
  mazzo: string[];
  /** Regole e note fissate, in «Gioca». */
  master: { fissate: string[] };
  /** Le date che sembrano contraddirsi e vanno bene così. */
  dateBuone: string[];
  /** Le parti che chi gioca ha aperto o richiuso, per titolo: vero se è richiusa. */
  ripiegate: Record<string, boolean>;
  /** Un mondo appena nato mostra da dove cominciare, finché non è fatto o non si nasconde. */
  primiPassi: boolean;
  /** Come si presenta il sito dei giocatori. */
  aspettoSito: string;
  /** I nomi grandi coi caratteri da libro antico. */
  antico: boolean;
  /** Il giorno in cui il tempo è stato cambiato a mano, e quante volte. */
  meteo: { giorno: number; giro: number };
  /** Che giorno è nel mondo, scritto col suo calendario. */ oggi: string;
  /** La nota della campagna che si gioca; vuoto finché il mondo non ne ha. */ campagna: string;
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

/** Il paragrafo in cui sta il cursore: righe piene fra due vuote. Un blocco non è un paragrafo. */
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

  /** Cose che valgono solo a schermo: le note col gioco in modifica, il campo a cui ridare il cursore, le righe a metà. */
  schermo = {
    aperte: new Set<string>(),
    compila: new Set<string>(),
    linguette: new Map<string, string>(),
    vivi: new Map<string, unknown>(),
    mosse: new Map<string, unknown>(),
    fuoco: "",
    /** Il campo che si è scelto di scrivere: lo apre la metà di scheda in cui sta. */
    chiede: null as { path: string; chiave: string } | null,
    /** Le righe cominciate e non ancora mandate, per casella. */
    bozze: new Map<string, string>(),
  };
  /** Lo chiede l'anteprima dei link di Obsidian. */
  hoverPopover = null;
  private ascoltatori = new Set<() => void>();
  private attesa = 0;
  /** Obsidian ha letto tutto il vault: prima di allora un legame può sembrare rotto. */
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
    // Un linguaggio per blocco: Obsidian non dice sempre la riga di apertura, il linguaggio sì.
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
        // Su un dispositivo nuovo le note si leggono un po' alla volta: il mondo può comparire adesso.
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
        // Il mondo si chiama come la sua nota.
        const nota = this.indice.nota(prima) ?? this.indice.nota(f.path);
        if (f instanceof TFile && nota?.tipo === "mondo" && f.basename !== nomeFile(this.dati.mondo)) {
          this.dati.mondo = f.basename;
          void this.salva();
        }
        this.cambiato();
      }),
    );
    // Atlas può arrivare dopo di noi, o andarsene: chi mostra i suoi bottoni si ridisegna.
    for (const e of ["atlas-vtt:api-ready", "atlas-vtt:api-unload"])
      this.registerEvent(
        this.app.workspace.on(e as "quit", () => {
          void this.atlas.preparaModelli();
          this.atlas.menuDeiToken();
          this.avvisa();
        }),
      );
    // Atlas mette il suo pannello quando si apre una nota o cambia la disposizione.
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
      // Fino alla 0.10 era una schermata a parte: chi l'aveva aperta non resti con una scheda vuota.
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

  /** I caratteri dei nomi grandi, nella finestra principale. */
  vesti() {
    this.documenti.caratteri(activeDocument);
    activeDocument.body.toggleClass("gdr-antico", this.dati.antico);
    this.interfaccia.colora(activeDocument.body);
  }
  /** Quello che si può aprire da fuori: un'icona sul telefono, un comando rapido. Aprono soltanto: niente si scrive da solo. */
  readonly daFuori: Record<string, { nome: string; fai: (testo: string) => unknown }> = {
    appunto: { nome: "Appunto rapido", fai: (t) => new FinestraAppunto(this, t).open() },
    sessione: { nome: "Sessione in corso", fai: () => this.sessioneInCorso() },
    /** Fino alla 0.10 apriva lo schermo del master: i collegamenti già sul telefono portano dove sta adesso. */
    master: { nome: "", fai: () => this.sessioneInCorso("gioca") },
    home: { nome: "Home", fai: () => this.apriHome() },
    gestione: { nome: "Gestione del mondo", fai: () => this.gestione.apri() },
  };
  /** Il collegamento da mettere sul telefono: `obsidian://gdr?vault=…&apri=appunto`. */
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
    const comando = (id: string, name: string, callback: () => unknown) =>
      this.addCommand({ id, name, callback: () => void callback() });
    comando("home", "Apri la Home", () => this.apriHome());
    comando("gestione", "Apri la gestione del mondo", () => this.gestione.apri());
    comando("tema", "Cambia tema", () => new FinestraTema(this).open());
    comando("app", "Modalità app: attiva o disattiva", () => this.interfaccia.cambia(!this.dati.app));
    comando("crea", "Crea una nota", () => this.finestraCrea());
    comando("genera", "Generatori", () => new FinestraGenera(this).open());
    comando("campagna", "Nuova campagna", () => new FinestraCampagna(this).open());
    comando("personaggio", "Creazione guidata di un personaggio", () => new FinestraCreazione(this).open());
    comando("sessione", "Nuova sessione", () => this.sessioni.nuova());
    comando("appunto", "Appunto rapido nella sessione in corso", () => new FinestraAppunto(this).open());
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
      id: "collega",
      name: "Collega questa nota",
      checkCallback: (prova) => {
        const f = this.app.workspace.getActiveFile();
        const n = f && this.indice.nota(f.path);
        if (n && !prova) this.legami.collega(n);
        return !!n;
      },
    });
  }
  /** Disegna un componente in un blocco e lo smonta quando il blocco sparisce. */
  private monta(cosa: (path: string) => ComponentChild, el: HTMLElement, ctx: MarkdownPostProcessorContext) {
    const figlio = new MarkdownRenderChild(el);
    figlio.register(() => render(null, el));
    // Dentro la scheda Ctrl+Z annulla la scheda; in una casella di testo, quello che si sta scrivendo.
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
    // Se la nota cambia nome mentre è aperta, Obsidian non rifà i blocchi: resterebbero su quella di prima.
    let path = ctx.sourcePath;
    figlio.registerEvent(
      this.app.vault.on("rename", (f, prima) => {
        if (prima === path) disegna((path = f.path));
      }),
    );
    ctx.addChild(figlio);
    disegna(path);
  }

  /** La cartella di un tipo ha cambiato nome o posto: le note nuove nascono lì, e quella di prima non si ricrea. */
  private spostata(path: string, prima: string) {
    const suoi = this.config.modello.tipi.filter((t) => t.cartella === prima);
    if (!suoi.length) return;
    for (const t of suoi) this.dati.cartelle[t.id] = t.cartella = path;
    void this.salva();
  }

  // --- Avvisare chi disegna ---
  ascolta(f: () => void): () => void {
    this.ascoltatori.add(f);
    return () => void this.ascoltatori.delete(f);
  }
  /** Ridisegna subito. */
  finestraAzgaar() {
    new FinestraAzgaar(this).open();
  }
  avvisa() {
    for (const f of [...this.ascoltatori]) f();
    this.atlas.togliDoppioni();
  }
  /** Il mondo è cambiato: si rilegge, e si ridisegna una volta sola per una raffica di modifiche. */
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
  /** Le impostazioni sono cambiate su un altro dispositivo: tenere quelle vecchie vorrebbe dire riscriverle al primo clic. */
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
  /** Un nome e un tipo. Con `file`, il tipo lo prende una nota che c'è già. */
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
    // Al primo avvio prende il posto del `Leggimi`: in una scheda accanto resterebbe nascosta.
    const accanto = this.dati.mondo && workspace.getActiveFile();
    await workspace.getLeaf(accanto ? "tab" : false).setViewState({ type: VISTA_HOME, active: true });
  }
  /** Le tabelle del mondo, su una vista. */
  async apriTabelle(vista = "") {
    const { workspace } = this.app;
    const gia = workspace.getLeavesOfType("bases")[0];
    if (gia) workspace.setActiveLeaf(gia, { focus: true });
    await workspace.openLinkText(`${TABELLE}${vista && `#${vista}`}`, "", gia ? false : "tab");
  }
  /** La nota del mondo; se non c'è ancora, nasce adesso. */
  async notaMondo(): Promise<TFile | null> {
    return this.indice.mondo()?.file ?? (await this.note.crea("mondo", nomeFile(this.dati.mondo) || "Mondo"));
  }
  async apriMondo() {
    const f = await this.notaMondo();
    if (f) await this.note.apri(f);
  }
  /** Vale finché non c'è niente di giocato: una sessione o un personaggio dei giocatori riportano il tavolo nella Home. */
  get senzaTavolo(): boolean {
    return this.dati.soloMondo && !this.indice.ultimaSessione() && !this.indice.gruppo().length;
  }
  /** Le altre note con lo stesso tag, nella ricerca di Obsidian. */
  cercaTag(tag: string) {
    const { internalPlugins } = this.app as unknown as {
      internalPlugins?: { getPluginById(id: string): { instance?: { openGlobalSearch?(q: string): void } } | null };
    };
    const cerca = internalPlugins?.getPluginById("global-search")?.instance;
    if (cerca?.openGlobalSearch) cerca.openGlobalSearch(`tag:#${tag}`);
    else new Notice("La ricerca di Obsidian è disattivata: si riattiva tra i plugin di base.");
  }
  /** Un gioco, nessuno, o solo il mondo. */
  scegliGioco(id: string) {
    this.dati.soloMondo = id === SOLO_MONDO;
    this.dati.gioco = this.dati.soloMondo ? "" : id;
  }
  /** Il mondo cambia nome, e la sua nota con lui. */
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
  /** Accende o spegne un pacchetto di tipi. Le note restano come sono. */
  async accendi(id: string, si: boolean) {
    this.dati.pacchetti = [...this.dati.pacchetti.filter((x) => x !== id), ...(si ? [id] : [])];
    await this.salva();
    await this.config.carica();
    await this.manutenzione.aggiornaTabelle();
  }
  /** Dal primo avvio: tre note già collegate fra loro. Quello che è vuoto non si crea. */
  async comincia(r: PrimoMondo) {
    // Prima il nome del mondo: ci sono note che nascono portandolo con sé.
    this.dati.mondo = r.mondo.trim();
    this.scegliGioco(r.gioco);
    this.dati.primiPassi = true;
    // Un mondo nuovo comincia così; chi ne ha già uno lo sceglie.
    // In un vault che ha già altre note l'aspetto di Obsidian resta quello di prima: lì non si viene solo per il mondo.
    const nuovo = !this.app.vault
      .getMarkdownFiles()
      .some((f) => f.path !== "Leggimi.md" && !f.path.startsWith("_gdr/"));
    this.dati.app = nuovo;
    this.dati.tema = nuovo ? TEMA_INIZIALE : "";
    this.vesti();
    if (r.premessa.trim()) await this.note.crea("mondo", this.dati.mondo, { in_breve: r.premessa.trim() });
    // Un luogo può chiamarsi come il mondo: il link lo sceglie Obsidian, non il nome.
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
