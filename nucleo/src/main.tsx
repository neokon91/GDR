// GDR NUCLEO: mondo, relazioni e sessioni. Nessun regolamento: il gioco è un modulo YAML in `_gdr/moduli/`.
import { MarkdownRenderChild, MarkdownView, normalizePath, Notice, Plugin, TFile, type MarkdownPostProcessorContext } from "obsidian";
import { render, type ComponentChild } from "preact";
import type { Document } from "yaml";
import TIPI from "../dati/tipi.yaml";
import { racconta, riesce, tira, type Tiro } from "./dadi";
import { FinestraCrea, Scegli, ScegliNota } from "./finestre";
import { Impostazioni } from "./impostazioni";
import { Indice, type Legame, type Nota } from "./indice";
import { destinazione, leggiModello, leggiModulo, nomeFile, notaNuova, relazioniFra, type Modello, type Modulo, type Relazione, type Tipo } from "./modello";
import { leggiCorpo, lista, numero, scriviBlocco, type Dati } from "./motore";
import { stringify } from "yaml";
import { VISTA_HOME, VistaHome } from "./viste/home";
import { Legami } from "./viste/legami";
import { Scheda } from "./viste/scheda";
import { Sessione } from "./viste/sessione";

type DatiPlugin = { mondo: string; gioco: string; homeAllAvvio: boolean };
type TiroFatto = Tiro & { id: number; nome: string; esito: boolean | null };
type VoceNuova = { testo: string };
const IMMAGINI = new Set(["png", "jpg", "jpeg", "webp", "gif", "svg", "avif"]);

export default class Nucleo extends Plugin {
  dati: DatiPlugin = { mondo: "", gioco: "", homeAllAvvio: true };
  modello: Modello = { tipi: [], relazioni: [] };
  moduli: Modulo[] = [];
  guai: string[] = [];
  indice = new Indice(this.app, () => this.modello);
  /** Gli ultimi tiri, solo in memoria. */
  tiri: TiroFatto[] = [];
  /** Le note con la parte del gioco aperta in modifica, e il campo a cui ridare il cursore. */
  aperte = new Set<string>();
  fuoco = "";
  hoverPopover = null;
  private ascoltatori = new Set<() => void>();
  private attesa = 0;
  private contaTiri = 0;

  async onload() {
    this.dati = { ...this.dati, ...((await this.loadData()) as Partial<DatiPlugin> | null) };
    this.addSettingTab(new Impostazioni(this));
    this.registerView(VISTA_HOME, (leaf) => new VistaHome(leaf, this));
    this.addRibbonIcon("globe", "Il tuo mondo", () => void this.apriHome());
    this.addCommand({ id: "home", name: "Apri la Home", callback: () => void this.apriHome() });
    this.addCommand({ id: "crea", name: "Crea una nota", callback: () => this.finestraCrea() });
    this.addCommand({ id: "sessione", name: "Nuova sessione", callback: () => void this.nuovaSessione() });
    this.addCommand({ id: "collega", name: "Collega questa nota", checkCallback: (prova) => { const f = this.app.workspace.getActiveFile(), n = f && this.indice.nota(f.path); if (n && !prova) this.collega(n); return !!n; } });

    // Un linguaggio per blocco: Obsidian non dice sempre la riga di apertura, il linguaggio sì.
    for (const nome of ["scheda", "legami", "sessione"] as const) this.registerMarkdownCodeBlockProcessor(`gdr-${nome}`, (corpo, el, ctx) => this.blocco(nome, corpo, el, ctx));
    // `dado: 2d6+3` nel testo diventa un bottone.
    this.registerMarkdownPostProcessor((el) => {
      for (const c of Array.from(el.querySelectorAll("code"))) {
        const f = /^dado:\s*(.+)$/i.exec(c.textContent ?? "")?.[1]?.trim();
        if (!f || c.closest("pre") || !tira(f)) continue;
        const b = createEl("button", { cls: "gdr-dado", text: f, attr: { "aria-label": `Tira ${f}` } });
        b.onclick = () => this.tira(f);
        c.replaceWith(b);
      }
    });
    this.registerEvent(this.app.metadataCache.on("changed", () => this.cambiato()));
    this.registerEvent(this.app.metadataCache.on("resolved", () => this.cambiato()));
    this.registerEvent(this.app.vault.on("rename", () => this.cambiato()));
    this.registerEvent(this.app.vault.on("delete", () => this.cambiato()));
    this.app.workspace.onLayoutReady(async () => {
      await this.caricaModello();
      if (!this.dati.mondo || this.dati.homeAllAvvio) await this.apriHome();
    });
  }
  onunload() { window.clearTimeout(this.attesa); }

  // --- Modello e moduli -----------------------------------------------------------------------
  async caricaModello() {
    const guai: string[] = [], { adapter } = this.app.vault;
    const utente = (await adapter.exists("_gdr/tipi.yaml")) ? await adapter.read("_gdr/tipi.yaml") : null;
    this.modello = leggiModello(TIPI, utente, guai);
    const moduli = new Map<string, Modulo>();
    if (await adapter.exists("_gdr/moduli")) for (const f of (await adapter.list("_gdr/moduli")).files.sort()) {
      if (!/\.ya?ml$/.test(f)) continue;
      const m = leggiModulo(await adapter.read(f), f.split("/").pop()!, guai);
      if (m && moduli.has(m.id)) guai.push(`${f}: l'id «${m.id}» c'è già`); else if (m) moduli.set(m.id, m);
    }
    this.moduli = [...moduli.values()].sort((a, b) => a.nome.localeCompare(b.nome));
    this.guai = guai;
    if (guai.length) new Notice(`GDR: ${guai.length} cose da correggere nella cartella _gdr. Le trovi nelle impostazioni del plugin.`);
    this.cambiato();
  }
  get modulo(): Modulo | null { return this.moduli.find((m) => m.id === this.dati.gioco) ?? null; }
  tipo(id: string): Tipo | undefined { return this.modello.tipi.find((t) => t.id === id); }
  metaBind(): boolean { return !!(this.app as unknown as { plugins?: { plugins?: Record<string, unknown> } }).plugins?.plugins?.["obsidian-meta-bind-plugin"]; }
  async salva() { await this.saveData(this.dati); this.cambiato(); }

  ascolta(f: () => void): () => void { this.ascoltatori.add(f); return () => { this.ascoltatori.delete(f); }; }
  cambiato() {
    this.indice.scaduto();
    window.clearTimeout(this.attesa);
    this.attesa = window.setTimeout(() => { for (const f of [...this.ascoltatori]) f(); }, 60);
  }

  // --- Blocchi ----------------------------------------------------------------------------------
  private blocco(nome: "scheda" | "legami" | "sessione", corpo: string, el: HTMLElement, ctx: MarkdownPostProcessorContext) {
    const path = ctx.sourcePath;
    let cosa: ComponentChild;
    if (nome === "scheda") cosa = <Scheda p={this} path={path} />;
    else if (nome === "legami") cosa = <Legami p={this} path={path} />;
    else {
      let dati: Dati = {}, errore = "";
      try { dati = leggiCorpo(corpo); } catch (e) { errore = (e as Error).message; }
      cosa = <Sessione p={this} path={path} dati={dati} errore={errore} />;
    }
    const figlio = new MarkdownRenderChild(el);
    figlio.register(() => render(null, el));
    ctx.addChild(figlio);
    render(cosa, el);
  }

  // --- Scrivere nelle note ------------------------------------------------------------------------
  private file(path: string): TFile | null { const f = this.app.vault.getAbstractFileByPath(path); return f instanceof TFile ? f : null; }
  async cambiaFm(file: TFile, fn: (fm: Dati) => void) { try { await this.app.fileManager.processFrontMatter(file, fn); } catch { new Notice(`Non riesco a leggere le proprietà di «${file.basename}»: controllale a mano.`); } }
  async cambiaBlocco(path: string, tipo: string, fn: (d: Document) => void) { const f = this.file(path); if (f) await this.app.vault.process(f, (t) => scriviBlocco(t, tipo, fn)); }

  private async cartella(path: string) {
    let qui = "";
    for (const pezzo of path.split("/")) { qui = qui ? `${qui}/${pezzo}` : pezzo; if (!this.app.vault.getAbstractFileByPath(qui)) await this.app.vault.createFolder(qui); }
  }
  /** Crea una nota; se in quella cartella c'è già, torna quella e non tocca niente. */
  async crea(tipo: string, nome: string, props: Dati = {}, corpo = ""): Promise<TFile | null> {
    const t = this.tipo(tipo), pulito = nomeFile(nome);
    if (!t || !pulito) return null;
    const path = normalizePath(`${t.cartella}/${pulito}.md`), gia = this.file(path);
    if (gia) { new Notice(`«${pulito}» esiste già.`); return gia; }
    await this.cartella(t.cartella);
    return this.app.vault.create(path, notaNuova(t, props, corpo));
  }
  /** Crea e apre col cursore nello spazio per scrivere, fra la scheda e i legami. */
  async creaEApri(tipo: string, nome: string) {
    const f = await this.crea(tipo, nome); if (!f) return;
    await this.apri(f);
    const editor = this.app.workspace.getActiveViewOfType(MarkdownView)?.editor, righe = editor?.getValue().split("\n") ?? [], i = righe.indexOf("```gdr-scheda");
    if (editor && i >= 0) { editor.setCursor({ line: Math.min(i + 3, righe.length - 1), ch: 0 }); editor.focus(); }
  }

  async nuovaSessione(resto: { scene: VoceNuova[]; segreti: VoceNuova[] } = { scene: [], segreti: [] }) {
    const n = Math.max(0, ...this.indice.diTipo("sessione").map((s) => numero(s.fm.numero) ?? 0)) + 1;
    const d: Dati = {};
    if (resto.scene.length) d.scene = resto.scene.map((v) => ({ testo: v.testo, fatta: false }));
    if (resto.segreti.length) d.segreti = resto.segreti.map((v) => ({ testo: v.testo, svelato: false }));
    const f = await this.crea("sessione", `Sessione ${n}`, { numero: n }, Object.keys(d).length ? stringify(d, { lineWidth: 0 }) : "");
    if (f) await this.apri(f);
  }

  async comincia(r: { mondo: string; gioco: string; luogo: string; chi: string; guaio: string }) {
    const link = (f: TFile | null) => (f ? [`[[${f.basename}]]`] : []);
    const luogo = await this.crea("luogo", r.luogo), chi = await this.crea("personaggio", r.chi, { si_trova_in: link(luogo) });
    const guaio = await this.crea("evento", r.guaio, { mossa: "", passi: 0, passi_totali: 6, coinvolge: [...link(luogo), ...link(chi)] });
    this.dati.mondo = r.mondo.trim(); this.dati.gioco = r.gioco;
    await this.salva();
    for (const l of this.app.workspace.getLeavesOfType(VISTA_HOME)) { (l as unknown as { updateHeader?: () => void }).updateHeader?.(); (l.view as unknown as { titleEl?: HTMLElement }).titleEl?.setText(this.dati.mondo); }
    if (guaio ?? luogo ?? chi) new Notice("Fatto. Le prime note sono già collegate fra loro.");
  }

  // --- Legami ---------------------------------------------------------------------------------------
  collega(n: Nota) {
    const tipi = new Set(this.modello.tipi.filter((t) => relazioniFra(this.modello, n.tipo, t.id).length).map((t) => t.id));
    new ScegliNota(this, tipi, n.file.path, (v) => {
      const con = (altra: Nota) => this.scegliRelazione(n, altra);
      if (typeof v !== "string") return con(v);
      new Scegli(this, this.modello.tipi.filter((t) => tipi.has(t.id) && t.id !== "sessione"), (t) => t.nome, (t) => void this.crea(t.id, v).then((f) => { if (f) con({ file: f, nome: f.basename, tipo: t.id, fm: {} }); }), `Che cos'è «${v}»?`).open();
    }).open();
  }
  private scegliRelazione(n: Nota, altra: Nota) {
    const r = relazioniFra(this.modello, n.tipo, altra.tipo), sola = r[0];
    if (r.length === 1 && sola) return void this.lega(n, altra, sola);
    new Scegli(this, r, (x) => (x.inversa ? x.relazione.inversa : x.relazione.etichetta), (x) => void this.lega(n, altra, x), `«${n.nome}» … «${altra.nome}»`).open();
  }
  async lega(n: Nota, altra: Nota, r: { relazione: Relazione; inversa: boolean }) {
    const [da, a] = r.inversa ? [altra.file, n.file] : [n.file, altra.file];
    const link = `[[${this.app.metadataCache.fileToLinktext(a, da.path)}]]`;
    await this.cambiaFm(da, (fm) => {
      const ora = lista(fm[r.relazione.id]);
      if (!ora.some((x) => this.app.metadataCache.getFirstLinkpathDest(destinazione(x), da.path)?.path === a.path)) fm[r.relazione.id] = [...ora, link];
    });
  }
  /** Toglie il legame dalla nota che lo ha scritto, da qualunque dei due lati si guardi. */
  async scollega(l: Legame) {
    await this.cambiaFm(l.da, (fm) => {
      const resto = lista(fm[l.relazione.id]).filter((x) => destinazione(x) !== l.link);
      if (resto.length) fm[l.relazione.id] = resto; else delete fm[l.relazione.id];
    });
  }

  // --- Al tavolo ----------------------------------------------------------------------------------------
  tira(formula: string, nome = "", condizione = "") {
    const t = tira(formula);
    if (!t) { new Notice(`Non capisco «${formula}». Prova con 2d6+3.`); return; }
    const esito = riesce(t.totale, condizione);
    this.tiri = [{ ...t, id: ++this.contaTiri, nome, esito }, ...this.tiri].slice(0, 8);
    new Notice(`${nome || formula}: ${t.totale}${esito === null ? "" : esito ? " · riesce" : " · fallisce"}\n${racconta(t)}`, 6000);
    for (const f of [...this.ascoltatori]) f();
  }
  fase(path: string): string { const v: unknown = this.app.loadLocalStorage(`gdr-fase:${path}`); return v === "gioca" || v === "chiudi" ? v : "prepara"; }
  ricordaFase(path: string, fase: string) { this.app.saveLocalStorage(`gdr-fase:${path}`, fase === "prepara" ? null : fase); }
  senzaLink(t: string): string { return t.replace(/!?\[\[([^\]]+)\]\]/g, (_, l: string) => { const [d = "", alias] = l.split("|"); return alias ?? d.split("/").pop()!.replace("#", " "); }); }

  finestraCrea(nome = "") { new FinestraCrea(this, nome).open(); }
  scegliImmagine(file: TFile) {
    const img = this.app.vault.getFiles().filter((f) => IMMAGINI.has(f.extension.toLowerCase()));
    if (!img.length) { new Notice("Non ci sono immagini: trascinane una nel vault, poi riprova."); return; }
    new Scegli(this, img, (f) => f.path, (f) => void this.cambiaFm(file, (fm) => { fm.immagine = `[[${this.app.metadataCache.fileToLinktext(f, file.path)}]]`; }), "Quale immagine?").open();
  }
  async apri(file: TFile, nuova = false) { await this.app.workspace.getLeaf(nuova ? "tab" : false).openFile(file); }
  async apriHome() {
    const { workspace } = this.app, gia = workspace.getLeavesOfType(VISTA_HOME)[0];
    if (gia) { await workspace.revealLeaf(gia); workspace.setActiveLeaf(gia, { focus: true }); return; }
    await workspace.getLeaf(workspace.getActiveFile() ? "tab" : false).setViewState({ type: VISTA_HOME, active: true });
  }
}
