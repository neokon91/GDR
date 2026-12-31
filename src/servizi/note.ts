/** @file Creazione, apertura e modifica delle note. È l'unico punto di scrittura nel mondo. */
import type { IdTipo } from "../cuore/entita";
import { MarkdownView, normalizePath, Notice, TFile, type WorkspaceLeaf } from "obsidian";
import type { Document } from "yaml";
import { proprietaRotte, scriviBlocco } from "../cuore/blocchi";
import { delGruppo } from "../cuore/campagne";
import { segueIlMondo } from "../cuore/gioco";
import {
  campoFrase,
  allaNascita,
  conTipo,
  destinazione,
  eImmagine,
  eMappa,
  leggibile,
  nomeFile,
  titolo,
  notaNuova,
  senzaScheda,
  type Campo,
} from "../cuore/modello";
import { lista, testo, type Dati } from "../cuore/valori";
import { Scegli } from "../finestre/scegli";
import type Nucleo from "../main";
import { VISTA_HOME } from "./interfaccia";
import type { Nota } from "./indice";

export class Note {
  constructor(private p: Nucleo) {}
  private get app() {
    return this.p.app;
  }

  file(path: string): TFile | null {
    const f = this.app.vault.getAbstractFileByPath(path);
    return f instanceof TFile ? f : null;
  }
  /** Nota di destinazione di un collegamento presente in `da`; `null` se vuoto. */
  risolvi(link: unknown, da: string): TFile | null {
    const dove = destinazione(link);
    return dove ? this.app.metadataCache.getFirstLinkpathDest(dove, da) : null;
  }
  /** Collegamento più breve da `da` alla nota. */
  link(f: TFile, da: string): string {
    return `[[${this.app.metadataCache.fileToLinktext(f, da)}]]`;
  }
  /**
   * Apre una nota. Se già aperta ne attiva la scheda; altrimenti riutilizza quella corrente, mantenendo la cronologia.
   */
  async apri(file: TFile, nuova = false) {
    const { workspace } = this.app;
    const gia = this.foglie().find((l) => mostra(l) === file.path);
    if (gia) {
      await workspace.revealLeaf(gia);
      workspace.setActiveLeaf(gia, { focus: true });
      return;
    }
    const foglia = nuova ? workspace.getLeaf("tab") : this.diLavoro();
    await foglia.openFile(file);
    workspace.setActiveLeaf(foglia, { focus: true });
    if (file.extension === "atlasmap") await this.insisti(file);
  }
  /** Apre una nota nella scheda di un'altra, se aperta. */
  async apriAlPostoDi(path: string, file: TFile) {
    const foglia = path && this.foglie().find((l) => mostra(l) === path);
    if (!foglia) return this.apri(file);
    await foglia.openFile(file);
    this.app.workspace.setActiveLeaf(foglia, { focus: true });
  }
  /** All'avvio Atlas ripristina l'ultima scena nella propria scheda, che può coprire quella richiesta. */
  private async insisti(file: TFile) {
    const { workspace } = this.app;
    for (let i = 0; i < 6; i++) {
      await new Promise((ok) => window.setTimeout(ok, 400));
      const atlas = workspace.getLeavesOfType("atlas-vtt");
      if (!atlas.length || atlas.some((l) => mostra(l) === file.path)) continue;
      await atlas[0]!.openFile(file);
      workspace.setActiveLeaf(atlas[0]!, { focus: true });
    }
  }
  /** Stato precedente delle schede, per rilevare le sostituzioni. */
  private prima = new Map<WorkspaceLeaf, string>();
  private davanti: WorkspaceLeaf | null = null;
  /**
   * Corregge due comportamenti di Obsidian e Atlas: una mappa che sostituisce la nota in uso, ripristinata in una
   * scheda adiacente, e una nota già aperta che viene duplicata.
   */
  async riordina(f: TFile | null) {
    const { workspace } = this.app;
    const attiva = workspace.getMostRecentLeaf(workspace.rootSplit);
    const { prima, davanti } = this;
    const foglie = this.foglie();
    this.prima = new Map(foglie.map((l) => [l, mostra(l)]));
    this.davanti = attiva;
    if (!f || !attiva || mostra(attiva) !== f.path) return;
    // La duplicazione è ammessa in riquadri affiancati, non nello stesso gruppo di schede.
    const altrove = foglie.find((l) => l !== attiva && mostra(l) === f.path && l.parent === attiva.parent);
    if (altrove && !prima.has(attiva) && (davanti?.view.getViewType() === VISTA_HOME || this.p.indice.nota(f.path))) {
      attiva.detach();
      workspace.setActiveLeaf(altrove, { focus: true });
      return;
    }
    const nota = this.file(prima.get(attiva) ?? "");
    if (f.extension !== "atlasmap" || nota?.extension !== "md" || foglie.some((l) => mostra(l) === nota.path)) return;
    const accanto = workspace.createLeafInParent(attiva.parent, Math.max(0, foglie.indexOf(attiva)));
    await accanto.openFile(nota, { active: false });
  }
  /** Registra lo stato delle schede, perché `file-open` è emesso a modifica avvenuta. */
  guarda() {
    window.setTimeout(() => {
      this.prima = new Map(this.foglie().map((l) => [l, mostra(l)]));
      this.davanti = this.app.workspace.getMostRecentLeaf(this.app.workspace.rootSplit);
    }, 150);
  }
  private foglie(): WorkspaceLeaf[] {
    const out: WorkspaceLeaf[] = [];
    this.app.workspace.iterateRootLeaves((l) => void out.push(l));
    return out;
  }
  /** Scheda riutilizzabile: l'ultima che contiene una nota, escluse quelle bloccate e la sessione. */
  private diLavoro(): WorkspaceLeaf {
    const { workspace } = this.app;
    const libera = (l: WorkspaceLeaf) => {
      const { type, pinned } = l.getViewState();
      return (
        !pinned && (type === "empty" || (type === "markdown" && this.p.indice.nota(mostra(l))?.tipo !== "sessione"))
      );
    };
    // Nella vista divisa le note si aprono nel riquadro opposto alla sessione.
    const di_la = this.altroLato();
    const usata = (l: WorkspaceLeaf) => (l as unknown as { activeTime?: number }).activeTime ?? 0;
    return (
      (di_la.length ? di_la : this.foglie()).filter(libera).sort((a, b) => usata(b) - usata(a))[0] ??
      (di_la[0] ? workspace.createLeafInParent(di_la[0].parent, -1) : workspace.getLeaf("tab"))
    );
  }

  /** Schede nel riquadro opposto alla sessione; vuoto se la vista non è divisa. */
  private altroLato(): WorkspaceLeaf[] {
    const foglie = this.foglie(),
      sessione = foglie.find((l) => this.p.indice.nota(mostra(l))?.tipo === "sessione");
    return sessione ? foglie.filter((l) => l.parent !== sessione.parent) : [];
  }
  affiancata(): boolean {
    return this.altroLato().length > 0;
  }
  /** Vista divisa: sessione e note collegate. */
  async affianca(sessione: TFile, accanto: TFile | null) {
    const { workspace } = this.app;
    const sua = this.foglie().find((l) => mostra(l) === sessione.path);
    if (!sua || this.affiancata()) return;
    const altra = workspace.createLeafBySplit(sua, "vertical");
    if (accanto) await altra.openFile(accanto, { active: false });
    workspace.setActiveLeaf(sua, { focus: true });
    this.p.avvisa();
  }

  /** Modifica dell'utente, annullabile. */
  async cambiaFm(file: TFile, fn: (fm: Dati) => void) {
    let prima: Dati | null = null,
      dopo: Dati = {};
    const segna = await this.p.percorsi.osserva(file.path);
    await this.aggiorna(file, (fm) => {
      prima = structuredClone(fm);
      fn(fm);
      segna?.(prima, fm);
      dopo = structuredClone(fm);
    });
    if (prima) this.p.annulla.campi(file, prima, dopo);
  }
  /** Modifica automatica, non annullabile. */
  async aggiorna(file: TFile, fn: (fm: Dati) => void) {
    try {
      await this.app.fileManager.processFrontMatter(file, fn);
    } catch {
      new Notice(`Impossibile leggere le proprietà di «${file.basename}»: verificarle a mano.`);
    }
  }
  /** Scrive un campo della scheda; se vuoto, lo rimuove. */
  scriviCampo(nota: Nota, c: Campo, valore: unknown, tieni = false): Promise<unknown> {
    const { campagne, dati, tempo } = this.p;
    const v = c.chiave === this.p.config.tipo(nota.tipo)?.data ? tempo.conAnno(testo(valore), c.chiave) : valore;
    if (delGruppo(c.chiave)) return campagne.segna(nota, c.chiave, v);
    // La data della campagna attiva coincide con la data corrente.
    if (c.chiave === "oggi" && nota.file === campagne.attiva()?.file && testo(v))
      return tempo.decidi(testo(v)).then((ok) => {
        if (!ok) new Notice(`«${testo(v)}» non è una data valida per questo calendario.`);
      });
    const cambiaStato = c.chiave === "stato" && !["campagna", "avventura"].includes(nota.tipo);
    if (cambiaStato && nota.futuro) {
      new Notice(
        `«${nota.nome}» ha già uno stato dal ${nota.futuro.dal}: ${nota.futuro.stato}. Per non sovrascriverlo, annotare gli eventi precedenti nel testo o modificare lo stato dalla campagna più avanzata.`,
        12000,
      );
      return Promise.resolve();
    }
    if (cambiaStato && testo(v)) campagne.avverti(nota);
    return this.cambiaFm(nota.file, (fm) => {
      const prima = fm[c.chiave];
      if (tieni || (leggibile(c, v) && v !== false)) fm[c.chiave] = v;
      else delete fm[c.chiave];
      if (cambiaStato) {
        // Registra la data della modifica, perché le campagne in date precedenti mantengano il valore originale.
        if (fm.stato && dati.oggi) fm.stato_dal = dati.oggi;
        else delete fm.stato_dal;
      }
      if (c.chiave === "genere" && !lista(fm.campagna).length) Object.assign(fm, campagne.allaNascita("", testo(v)));
      const m = this.p.config.modulo;
      if (m) segueIlMondo(fm, m, nota.tipo, c.chiave, prima);
    });
  }
  async cambiaTesto(path: string, fn: (t: string) => string) {
    const f = this.file(path);
    if (f) await this.app.vault.process(f, fn);
  }
  async cambiaBlocco(path: string, tipo: string, fn: (d: Document) => void) {
    const f = this.file(path);
    if (!f) return;
    let prima = "",
      dopo = "";
    await this.app.vault.process(f, (t) => (dopo = scriviBlocco((prima = t), tipo, fn)));
    this.p.annulla.testo(f, prima, dopo);
  }
  aggiornaBlocco(path: string, tipo: string, fn: (d: Document) => void) {
    return this.cambiaTesto(path, (t) => scriviBlocco(t, tipo, fn));
  }

  async cartella(path: string) {
    let qui = "";
    for (const pezzo of path.split("/")) {
      qui = qui ? `${qui}/${pezzo}` : pezzo;
      if (!this.app.vault.getAbstractFileByPath(qui)) await this.app.vault.createFolder(qui);
    }
  }
  /** Crea una nota; se esiste già, la restituisce invariata. */
  async crea(tipo: IdTipo, nome: string, props: Dati = {}, corpo = ""): Promise<TFile | null> {
    const t = this.p.config.tipo(tipo);
    const pulito = titolo(nome);
    if (!t || !pulito) return null;
    const path = normalizePath(`${t.cartella}/${pulito}.md`);
    const gia = this.file(path) ?? this.file(normalizePath(`${t.cartella}/${nomeFile(nome)}.md`));
    if (gia) {
      new Notice(`«${pulito}» esiste già.`);
      return gia;
    }
    await this.cartella(t.cartella);
    return this.app.vault.create(
      path,
      notaNuova(
        t,
        {
          ...allaNascita(t, this.p.dati.mondo),
          ...this.p.campagne.allaNascita(tipo, testo(props.genere)),
          ...props,
        },
        corpo,
      ),
    );
  }
  /** Una nota creata da un `[[link]]` è vuota e priva di tipo: ne è richiesta la selezione. */
  accogli(f: TFile) {
    const appenaNata = f.stat.size === 0 && Date.now() - f.stat.ctime < 5000;
    // Le note giornaliere sono escluse.
    if (!appenaNata || f.extension !== "md" || f.path.startsWith("_gdr/") || /^\d{4}-\d\d-\d\d/.test(f.basename))
      return;
    const nome = /^(Senza nome|Untitled)( \d+)?$/.test(f.basename) ? "" : f.basename;
    this.p.finestraCrea(nome, f);
  }
  /** Assegna un tipo a una nota esistente, spostandola nella cartella corrispondente. */
  async daiTipo(f: TFile, tipo: string, nome: string) {
    const t = this.p.config.tipo(tipo);
    const pulito = nomeFile(nome);
    if (!t || !pulito) return;
    const path = normalizePath(`${t.cartella}/${pulito}.md`);
    if (path !== f.path && this.app.vault.getAbstractFileByPath(path)) {
      new Notice(`«${pulito}» esiste già fra ${t.cartella}: scegliere un altro nome.`);
      return;
    }
    const rotta = proprietaRotte(await this.app.vault.read(f));
    if (rotta) {
      new Notice(
        `Le proprietà di «${f.basename}» hanno un errore vicino alla riga ${rotta}: correggerlo prima di procedere.`,
      );
      return;
    }
    await this.app.vault.process(f, (x) => conTipo(x, t, this.p.dati.mondo));
    await this.cartella(t.cartella);
    // Obsidian aggiorna i collegamenti in entrata.
    if (path !== f.path) await this.app.fileManager.renameFile(f, path);
    this.cursoreNelTesto();
  }
  /** Ripristina il blocco della scheda. */
  async ridaiScheda(f: TFile) {
    const t = this.p.config.tipo(testo(this.app.metadataCache.getFileCache(f)?.frontmatter?.tipo));
    if (t && senzaScheda(await this.app.vault.cachedRead(f), t.id))
      await this.app.vault.process(f, (x) => conTipo(x, t, this.p.dati.mondo));
  }
  /** Indica se il blocco della scheda è assente, in base alla cache. */
  senzaScheda(f: TFile): boolean {
    if (!this.p.indice.nota(f.path)) return false;
    return !(this.app.metadataCache.getFileCache(f)?.sections ?? []).some((s) => s.type === "code");
  }
  /** Crea e apre una nota, con il cursore nell'area di testo. */
  async creaEApri(tipo: IdTipo, nome: string, frase = "") {
    const t = this.p.config.tipo(tipo),
      campo = t ? campoFrase(t) : "";
    // Per i tipi privi di descrizione breve, la usa come prima riga del testo.
    const f = await this.crea(tipo, nome, frase && campo ? { [campo]: frase } : {}, campo ? "" : frase);
    if (!f) return;
    await this.apri(f);
    this.cursoreNelTesto();
  }
  /** Indirizzo dell'immagine di una nota, se presente. */
  figura(n: Nota | null): string {
    const dove = destinazione(n?.fm.immagine) || destinazione(n?.fm.image),
      f = n && dove ? this.app.metadataCache.getFirstLinkpathDest(dove, n.file.path) : null;
    return f ? this.app.vault.getResourcePath(f) : "";
  }
  /** Posizione dell'area di testo, tra la scheda e i collegamenti. */
  cursoreNelTesto() {
    const editor = this.app.workspace.getActiveViewOfType(MarkdownView)?.editor;
    const righe = editor?.getValue().split("\n") ?? [];
    const i = righe.indexOf("```gdr-scheda");
    if (!editor || i < 0) return;
    // Mantiene righe vuote intorno al testo, che altrimenti altererebbe i blocchi adiacenti.
    const dopo = righe.slice(i + 2),
      primo = dopo.findIndex((r) => r.trim()),
      vuote = primo < 0 ? dopo.length : primo;
    const servono = primo >= 0 && !dopo[primo]!.startsWith("```gdr-") ? 1 : 3;
    if (vuote < servono)
      editor.replaceRange("\n".repeat(servono - vuote), { line: i + 1, ch: righe[i + 1]?.length ?? 0 });
    editor.setCursor({ line: Math.min(i + 3, editor.lineCount() - 1), ch: 0 });
    editor.focus();
  }

  scegliImmagine(file: TFile) {
    this.scegliFile(
      "Quale immagine?",
      IMMAGINI,
      (f) => eImmagine(f.path),
      (f) =>
        void this.cambiaFm(file, (fm) => {
          fm.immagine = this.link(f, file.path);
          if (fm.statblock) fm.image = f.path;
        }),
    );
  }
  /** Selezione della mappa di una nota. `poi` riceve la mappa selezionata. */
  scegliMappa(file: TFile, poi?: (f: TFile) => void, domanda = "Quale mappa?") {
    const buona = (f: TFile) =>
      eMappa(f.path) &&
      !f.path.startsWith("_gdr/") &&
      !f.path.startsWith("atlas-vtt/assets/") &&
      // Gli stemmi generati dal plugin sono esclusi.
      !/(^|\/)Stemma - [^/]*\.svg$/.test(f.path);
    this.scegliFile(
      domanda,
      IMMAGINI,
      buona,
      (f) =>
        void this.cambiaFm(file, (fm) => {
          fm.mappa = `[[${f.path}]]`;
        }).then(() => poi?.(f)),
      // È disponibile anche una mappa vuota per il posizionamento dei token.
      poi && { nome: "Griglia vuota, pronta per il gioco", fai: () => this.foglioAQuadretti(file.basename) },
    );
  }
  /** Selezione di un file del vault o importazione dal dispositivo. */
  private scegliFile(
    domanda: string,
    accetta: string,
    buono: (f: TFile) => boolean,
    fatto: (f: TFile) => void,
    altro?: { nome: string; fai: () => Promise<TFile> },
  ) {
    const dentro = this.app.vault
      .getFiles()
      .filter(buono)
      .sort((a, b) => b.stat.mtime - a.stat.mtime);
    const COMPUTER = "Scegli un file dal computer…";
    const scegli = (f: TFile | string) => {
      if (f instanceof TFile) fatto(f);
      else if (f === altro?.nome) void altro.fai().then(fatto);
      else this.dalComputer(accetta, fatto);
    };
    if (!dentro.length && !altro) return scegli(COMPUTER);
    new Scegli<TFile | string>(
      this.app,
      [...(altro ? [altro.nome] : []), COMPUTER, ...dentro],
      (f) => (f instanceof TFile ? f.path : f),
      scegli,
      domanda,
    ).open();
  }
  /** Mappa vuota di 30 × 20 quadretti; Atlas ne rileva la griglia disegnata. */
  private async foglioAQuadretti(nome: string): Promise<TFile> {
    const c = createEl("canvas");
    c.width = 2100;
    c.height = 1400;
    const g = c.getContext("2d")!;
    g.fillStyle = "#e9e1cf";
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = "#8d8069";
    for (let x = 0; x <= c.width; x += 70) g.fillRect(x, 0, 2, c.height);
    for (let y = 0; y <= c.height; y += 70) g.fillRect(0, y, c.width, 2);
    const b = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/png"));
    const path = await this.app.fileManager.getAvailablePathForAttachment(`${nome}.png`);
    return this.app.vault.createBinary(path, await b!.arrayBuffer());
  }
  private dalComputer(accetta: string, fatto: (f: TFile) => void) {
    const i = createEl("input", { type: "file", attr: { accept: accetta } });
    i.onchange = async () => {
      const f = i.files?.[0];
      if (!f) return;
      const path = await this.app.fileManager.getAvailablePathForAttachment(f.name);
      fatto(await this.app.vault.createBinary(path, await f.arrayBuffer()));
    };
    i.click();
  }
}

const IMMAGINI = "image/png,image/jpeg,image/webp,image/gif,image/svg+xml,image/avif";
/** File associato a una scheda, anche se non ancora caricato. */
const mostra = (l: WorkspaceLeaf): string => {
  const { file } = l.getViewState().state ?? {};
  return typeof file === "string" ? file : "";
};
