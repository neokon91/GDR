/**
 * @file Punto di ingresso del plugin: registrazione di viste, blocchi, comandi ed eventi, e composizione dei servizi.
 * I regolamenti sono definiti nei moduli YAML.
 */
import { Notice, Plugin, TFile } from "obsidian";
import { registraComandi } from "./comandi";
import type { IdTipo } from "./cuore/entita";
import { SOLO_MONDO } from "./cuore/gioco";
import { nomeFile } from "./cuore/modello";
import { TEMA_INIZIALE } from "./cuore/temi";
import { DATI_INIZIALI, type DatiPlugin } from "./dati-plugin";
import { registraEventi, registraEventiDelLayout, registraEventiDelleFinestre } from "./eventi";
import { FinestraAppunto } from "./finestre/appunto";
import { FinestraAzgaar } from "./finestre/azgaar";
import { FinestraCrea } from "./finestre/crea";
import { Impostazioni } from "./impostazioni";
import { Accampamento } from "./servizi/accampamento";
import { Agganci } from "./servizi/agganci";
import { Aggiunte } from "./servizi/aggiunte";
import { Annulla } from "./servizi/annulla";
import { Atlas } from "./servizi/atlas";
import { Avventure } from "./servizi/avventure";
import { Azgaar } from "./servizi/azgaar";
import { Bacheca } from "./servizi/bacheca";
import { Botteghe } from "./servizi/botteghe";
import { Campagne } from "./servizi/campagne";
import { Carattere } from "./servizi/carattere";
import { Carte } from "./servizi/carte";
import { Cassa } from "./servizi/cassa";
import { Chiusure } from "./servizi/chiusure";
import { Piante } from "./servizi/citta";
import { Compagni } from "./servizi/compagni";
import { Configurazione } from "./servizi/configurazione";
import { Contenuti } from "./servizi/contenuti";
import { Copertine } from "./servizi/copertine";
import { segueIlClic } from "./servizi/cursore";
import { Dadi } from "./servizi/dadi";
import { Dicerie } from "./servizi/dicerie";
import { Documenti } from "./servizi/documenti";
import { Elenchi } from "./servizi/elenchi";
import { Eredita } from "./servizi/eredita";
import { EsagoniDelMondo } from "./servizi/esagoni";
import { Gestione as GestioneMondo, VISTA_GESTIONE } from "./servizi/gestione";
import { Indice } from "./servizi/indice";
import { Integrita } from "./servizi/integrita";
import { Interfaccia, VISTA_HOME, VISTA_NAVIGA } from "./servizi/interfaccia";
import { Invia } from "./servizi/invia";
import { Legami } from "./servizi/legami";
import { LibroDelMondo } from "./servizi/libro";
import { Manutenzione, TABELLE } from "./servizi/manutenzione";
import { Master } from "./servizi/master";
import { Mazzo } from "./servizi/mazzo";
import { Meteo } from "./servizi/meteo";
import { Missioni } from "./servizi/missioni";
import { Mosse } from "./servizi/mosse";
import { Note } from "./servizi/note";
import { Pacchi } from "./servizi/pacchi";
import { Pagine } from "./servizi/pagine";
import { Percorsi } from "./servizi/percorsi";
import { Platea, VISTA_PLATEA } from "./servizi/platea";
import { Profili } from "./servizi/profili";
import { Qui } from "./servizi/qui";
import { Reputazioni } from "./servizi/reputazione";
import { Riepiloghi } from "./servizi/riepilogo";
import { Scene } from "./servizi/scene";
import { Schede } from "./servizi/schede";
import { Scontri } from "./servizi/scontri";
import { Sessioni, type Fase } from "./servizi/sessioni";
import { Sito } from "./servizi/sito";
import { Stanze } from "./servizi/stanze";
import { Stemmi } from "./servizi/stemmi";
import { Tabelle } from "./servizi/tabelle";
import { Tempo } from "./servizi/tempo";
import { TempoReale } from "./servizi/tempo-reale";
import { BLOCCHI } from "./viste/blocchi";
import { VistaGestione } from "./viste/gestione";
import { VistaHome } from "./viste/home";
import { monta } from "./viste/montaggio";
import { VistaNaviga } from "./viste/naviga";
import { VistaPlatea } from "./viste/platea";
import { disegnaRegia } from "./viste/regia";
import { Vocaboli } from "./viste/vocaboli";

type PrimoMondo = {
  mondo: string;
  premessa: string;
  gioco: string;
  luogo: string;
  chi: string;
  guaio: string;
  gente?: string;
};

export default class Nucleo extends Plugin {
  dati = DATI_INIZIALI();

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
  pronto = false;

  async onload() {
    this.dati = { ...this.dati, ...((await this.integrita.impostazioni()) as Partial<DatiPlugin> | null) };
    this.addSettingTab(new Impostazioni(this));
    this.tempoReale.riprendi();
    this.registerInterval(window.setInterval(() => this.tempoReale.guarda(), 1000));
    this.atlas.disegna = (el, path, chiudi) => disegnaRegia(this, el, path, chiudi);
    this.registerView(VISTA_HOME, (leaf) => new VistaHome(leaf, this));
    this.registerView(VISTA_GESTIONE, (leaf) => new VistaGestione(leaf, this));
    segueIlClic(this, this.interfaccia.documento);
    this.registerView(VISTA_NAVIGA, (leaf) => new VistaNaviga(leaf, this));
    this.registerView(VISTA_PLATEA, (leaf) => new VistaPlatea(leaf, this));
    this.addRibbonIcon("house", "Home del mondo", () => void this.apriHome());
    this.addRibbonIcon("library-big", "Gestione del mondo", () => void this.gestione.apri());
    this.addRibbonIcon("dices", "Sessione in corso", () => void this.sessioneInCorso("gioca"));
    registraComandi(this);
    // Un processore per ogni linguaggio, perché la riga di apertura del blocco non è sempre disponibile.
    for (const [nome, vista] of Object.entries(BLOCCHI))
      this.registerMarkdownCodeBlockProcessor(`gdr-${nome}`, (corpo, el, ctx) =>
        monta(this, (path) => vista(this, path, corpo), el, ctx),
      );
    this.registerMarkdownPostProcessor((el) => {
      this.dadi.bottoni(el);
      this.contenuti.bottoni(el);
      this.vocaboli.segna(el);
    });
    this.registerEditorExtension(this.vocaboli.editor());
    this.registerDomEvent(this.interfaccia.documento, "click", this.vocaboli.tocco);
    this.register(() => this.scene.ferma());
    this.register(() => this.profili.ferma());
    registraEventi(this);
    this.app.workspace.onLayoutReady(() => void this.avvia());
  }
  /** Completa l'avvio quando il layout è disponibile. */
  private async avvia() {
    this.scene.ricorda();
    registraEventiDelLayout(this);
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
    registraEventiDelleFinestre(this);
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

  /** Applica caratteri e tema alla finestra principale. */
  vesti() {
    const { documento } = this.interfaccia;
    this.documenti.caratteri(documento);
    documento.body.toggleClass("gdr-antico", this.dati.antico);
    this.interfaccia.colora(documento.body);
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
  // --- Notifica dei componenti ---
  ascolta(f: () => void): () => void {
    this.ascoltatori.add(f);
    return () => void this.ascoltatori.delete(f);
  }
  /** Aggiornamento immediato. */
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
    if (this.interfaccia.accesa !== this.interfaccia.documento.body.hasClass("gdr-app"))
      await this.interfaccia.applica();
  }
  async salva() {
    await this.saveData(this.dati);
    this.cambiato();
  }
  acceso(id: string): boolean {
    return !!this.app.plugins?.plugins?.[id];
  }

  // --- Home ---
  /** Creazione di una nota. Con `file` assegna un tipo a una nota esistente. */
  finestraCrea(nome = "", file: TFile | null = null, tipo: IdTipo | "" = "") {
    new FinestraCrea(this, nome, file, tipo).open();
  }
  finestraAzgaar() {
    new FinestraAzgaar(this).open();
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
    const cerca = this.app.internalPlugins?.getPluginById("global-search")?.instance;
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
