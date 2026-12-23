// GDR NUCLEO: mondo, relazioni e sessioni. Nessun regolamento: il gioco è un modulo YAML in `_gdr/moduli/`.
import { MarkdownRenderChild, MarkdownView, normalizePath, Notice, Plugin, TFile, type MarkdownPostProcessorContext } from "obsidian";
import { render, type ComponentChild } from "preact";
import type { Document } from "yaml";
import CAIRN from "../dati/moduli/cairn.yaml";
import DND55 from "../dati/moduli/dnd55.yaml";
import PROFONDO from "../dati/pacchetti/profondo.yaml";
import TIPI from "../dati/tipi.yaml";
import { racconta, riesce, tira, type Tiro } from "./dadi";
import { leggiRaccolta, piano, type Raccolta, type Voce } from "./catalogo";
import { Conferma, Consulta, FinestraCrea, Scegli, ScegliNota } from "./finestre";
import { Impostazioni } from "./impostazioni";
import { Indice, type Legame, type Nota } from "./indice";
import { destinazione, leggiModello, leggiModulo, nomeFile, notaNuova, relazioniFra, type Modello, type Modulo, type Relazione, type Tipo } from "./modello";
import { aggiungi, leggiBlocco, leggiCorpo, lista, numero, oggetto, rendiCompleto, scriviBlocco, testo, type Dati } from "./motore";
import { parse, stringify } from "yaml";
import { importa, type Vecchia } from "./importa";
import { combattenti, nomi, nuovoId } from "./scontro";
import { nomeSito, perIGiocatori, sito, TITOLO_SEZIONE, type Pagina } from "./sito";
import { VISTA_HOME, VistaHome } from "./viste/home";
import { Legami } from "./viste/legami";
import { Scheda } from "./viste/scheda";
import { eMappa } from "./viste/mappa";
import { riassumi, Sessione } from "./viste/sessione";
import { tiraTabella, type EsitoTabella } from "./tabelle";
import { Tabella } from "./viste/tabella";
import { Scontro } from "./viste/scontro";

type DatiPlugin = { mondo: string; gioco: string; homeAllAvvio: boolean; pacchetti: string[] };
type TiroFatto = Tiro & { id: number; nome: string; esito: boolean | null };
type VoceNuova = { testo: string };
const PACCHETTI: Record<string, string> = { profondo: PROFONDO };
const MODULI = [CAIRN, DND55];
const IMMAGINI = new Set(["png", "jpg", "jpeg", "webp", "gif", "svg", "avif"]);

export default class Nucleo extends Plugin {
  dati: DatiPlugin = { mondo: "", gioco: "", homeAllAvvio: true, pacchetti: [] };
  modello: Modello = { tipi: [], relazioni: [] };
  moduli: Modulo[] = [];
  guai: string[] = [];
  pacchetti = Object.entries(PACCHETTI).map(([id, y]) => { const d = oggetto(parse(y)); return { id, nome: testo(d.nome), descrizione: testo(d.descrizione) }; });
  indice = new Indice(this.app, () => this.modello);
  /** Gli ultimi tiri, solo in memoria. */
  tiri: TiroFatto[] = [];
  /** L'ultimo esito di ogni tabella, solo in memoria. */
  esiti = new Map<string, EsitoTabella>();
  raccolte: Raccolta[] = [];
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
    this.addCommand({ id: "scontro", name: "Nuovo scontro", callback: () => void this.nuovoScontro(null) });
    this.addCommand({ id: "consulta", name: "Consulta il catalogo", callback: () => this.consulta() });
    this.addCommand({ id: "sito", name: "Aggiorna il sito dei giocatori", callback: () => void this.generaSito() });
    this.addCommand({ id: "importa", name: "Importa dal vault GDR precedente", callback: () => void this.importaVecchie() });
    this.addCommand({ id: "collega", name: "Collega questa nota", checkCallback: (prova) => { const f = this.app.workspace.getActiveFile(), n = f && this.indice.nota(f.path); if (n && !prova) this.collega(n); return !!n; } });

    // Un linguaggio per blocco: Obsidian non dice sempre la riga di apertura, il linguaggio sì.
    for (const nome of ["scheda", "legami", "sessione", "scontro", "tabella"] as const) this.registerMarkdownCodeBlockProcessor(`gdr-${nome}`, (corpo, el, ctx) => this.blocco(nome, corpo, el, ctx));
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
    this.modello = leggiModello(TIPI, utente, guai, this.dati.pacchetti.flatMap((k) => PACCHETTI[k] ?? []));
    // I moduli di serie stanno nel plugin, così si aggiornano con lui; uno in `_gdr/moduli` con lo stesso id lo sostituisce.
    const moduli = new Map<string, Modulo>(), dellUtente = new Set<string>();
    for (const y of MODULI) { const m = leggiModulo(y, "di serie", guai); if (m) moduli.set(m.id, m); }
    if (await adapter.exists("_gdr/moduli")) for (const f of (await adapter.list("_gdr/moduli")).files.sort()) {
      if (!/\.ya?ml$/.test(f)) continue;
      const m = leggiModulo(await adapter.read(f), f.split("/").pop()!, guai);
      if (m && dellUtente.has(m.id)) guai.push(`${f}: l'id «${m.id}» c'è già`); else if (m) { moduli.set(m.id, m); dellUtente.add(m.id); }
    }
    this.raccolte = [];
    if (await adapter.exists("_gdr/contenuti")) for (const f of (await adapter.list("_gdr/contenuti")).files.sort()) {
      if (!f.endsWith(".json")) continue;
      try { const r = leggiRaccolta(await adapter.read(f), f); if (this.raccolte.some((x) => x.id === r.id)) guai.push(`${f}: questi contenuti ci sono già`); else this.raccolte.push(r); } catch (e) { guai.push(`${f}: ${(e as Error).message}`); }
    }
    this.moduli = [...moduli.values()].sort((a, b) => a.nome.localeCompare(b.nome));
    this.guai = guai;
    if (guai.length) new Notice(`GDR: ${guai.length} cose da correggere nella cartella _gdr. Le trovi nelle impostazioni del plugin.`);
    this.cambiato();
  }
  /** Una copia da modificare del gioco attuale (o del primo): non sovrascrive mai. */
  async copiaModulo() {
    const id = this.dati.gioco || "cairn", y = MODULI.find((x) => testo(oggetto(parse(x)).id) === id), path = `_gdr/moduli/${id}.yaml`;
    if (!y) { new Notice("Questo modulo è già un file tuo, nella cartella _gdr/moduli."); return; }
    await this.cartella("_gdr/moduli");
    if (await this.app.vault.adapter.exists(path)) { new Notice(`C'è già: ${path}`); return; }
    await this.app.vault.adapter.write(path, y);
    new Notice(`Copiato in ${path}. Modificalo con un editor di testo (per un gioco nuovo cambia l'id), poi premi Rileggi.`, 8000);
  }
  get modulo(): Modulo | null { return this.moduli.find((m) => m.id === this.dati.gioco) ?? null; }
  tipo(id: string): Tipo | undefined { return this.modello.tipi.find((t) => t.id === id); }
  acceso(id: string): boolean { return !!(this.app as unknown as { plugins?: { plugins?: Record<string, unknown> } }).plugins?.plugins?.[id]; }
  metaBind(): boolean { return this.acceso("obsidian-meta-bind-plugin"); }
  async salva() {
    await this.saveData(this.dati);
    for (const l of this.app.workspace.getLeavesOfType(VISTA_HOME)) { (l as unknown as { updateHeader?: () => void }).updateHeader?.(); (l.view as unknown as { titleEl?: HTMLElement }).titleEl?.setText(this.dati.mondo); }
    this.cambiato();
  }

  ascolta(f: () => void): () => void { this.ascoltatori.add(f); return () => { this.ascoltatori.delete(f); }; }
  cambiato() {
    this.indice.scaduto();
    window.clearTimeout(this.attesa);
    this.attesa = window.setTimeout(() => { for (const f of [...this.ascoltatori]) f(); }, 60);
  }

  // --- Blocchi ----------------------------------------------------------------------------------
  private blocco(nome: "scheda" | "legami" | "sessione" | "scontro" | "tabella", corpo: string, el: HTMLElement, ctx: MarkdownPostProcessorContext) {
    const path = ctx.sourcePath;
    let cosa: ComponentChild;
    if (nome === "scheda") cosa = <Scheda p={this} path={path} />;
    else if (nome === "legami") cosa = <Legami p={this} path={path} />;
    else if (nome === "tabella") cosa = <Tabella p={this} path={path} corpo={corpo} />;
    else {
      let dati: Dati = {}, errore = "";
      try { dati = leggiCorpo(corpo); } catch (e) { errore = (e as Error).message; }
      cosa = nome === "scontro" ? <Scontro p={this} path={path} dati={dati} errore={errore} /> : <Sessione p={this} path={path} dati={dati} errore={errore} />;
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
    if (guaio ?? luogo ?? chi) new Notice("Fatto. Le prime note sono già collegate fra loro.");
  }

  // --- Legami ---------------------------------------------------------------------------------------
  collega(n: Nota) {
    const tipi = new Set(this.modello.tipi.filter((t) => relazioniFra(this.modello, n.tipo, t.id).length).map((t) => t.id));
    new ScegliNota(this, tipi, n.file.path, (v) => {
      const con = (altra: Nota) => this.scegliRelazione(n, altra);
      if (typeof v !== "string") { if (!("raccolta" in v)) con(v); return; }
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

  // --- Scontri ------------------------------------------------------------------------------------------
  gruppo(): Nota[] { return this.indice.diTipo("personaggio").filter((n) => n.fm.giocante === true); }
  private datiGioco(n: Nota): Dati { return this.modulo ? oggetto(oggetto(n.fm.gioco)[this.modulo.id]) : {}; }
  private inCampo(n: Nota, id: string, nome: string, da: string): Dati {
    const s = this.modulo?.scontro, g = this.datiGioco(n), massimo = s ? numero(g[s.massimo]) : undefined, punti = s ? numero(g[s.punti]) ?? massimo : undefined;
    return { id, nome, nota: `[[${this.app.metadataCache.fileToLinktext(n.file, da)}]]`, gruppo: n.fm.giocante === true, ...(punti === undefined ? {} : { punti }), ...(massimo === undefined ? {} : { massimo }) };
  }
  async schieraNote(path: string, note: Nota[]) {
    await this.cambiaBlocco(path, "scontro", (d) => {
      for (const n of note) { const cc = combattenti(oggetto(d.toJS())); aggiungi(d, "combattenti", this.inCampo(n, nuovoId(cc.map((c) => c.id)), nomi(n.nome, cc.map((c) => c.nome))[0]!, path)); }
    });
    const qui = this.indice.nota(path), rel = this.modello.relazioni.find((r) => r.id === "partecipa");
    if (qui && rel) for (const n of note) if (rel.a.includes(n.tipo)) await this.lega(qui, n, { relazione: rel, inversa: false });
  }
  schieraGruppo(path: string) { return this.schieraNote(path, this.gruppo()); }
  schiera(path: string) {
    new ScegliNota(this, new Set(["personaggio", "fazione"]), path, (v) => {
      if (typeof v !== "string") return void ("raccolta" in v ? this.schieraVoce(path, v, v.nome) : this.schieraNote(path, [v]));
      void this.cambiaBlocco(path, "scontro", (d) => { const cc = combattenti(oggetto(d.toJS())); aggiungi(d, "combattenti", { id: nuovoId(cc.map((c) => c.id)), nome: nomi(v, cc.map((c) => c.nome))[0] ?? v, gruppo: false }); });
    }, true).open();
  }
  private async schieraVoce(path: string, v: Voce, scritto: string) {
    const s = this.modulo?.scontro, massimo = s ? numero(v.gioco[s.massimo]) : undefined, punti = s ? numero(v.gioco[s.punti]) ?? massimo : undefined;
    await this.cambiaBlocco(path, "scontro", (d) => {
      const cc = combattenti(oggetto(d.toJS())), id = cc.map((c) => c.id);
      for (const nome of nomi(scritto, cc.map((c) => c.nome))) { const i = nuovoId(id); id.push(i); aggiungi(d, "combattenti", { id: i, nome, voce: v.id, gruppo: false, ...(punti === undefined ? {} : { punti }), ...(massimo === undefined ? {} : { massimo }) }); }
    });
  }
  /** «Goblin x3» scritto a mano: se il catalogo ha esattamente quel nome, entrano coi loro punti. */
  schieraVoci(path: string, scritto: string): boolean {
    const nome = piano(scritto.replace(/\s*[x×*]\s*\d{1,2}$/i, "")), v = this.vociDelGioco().find((x) => x.tipo === "personaggio" && piano(x.nome) === nome);
    if (v) void this.schieraVoce(path, v, scritto.replace(/^.*?(?=\s*[x×*]\s*\d{1,2}$|$)/i, v.nome));
    return !!v;
  }
  async nuovoScontro(sessione: Nota | null) {
    const base = sessione ? `${sessione.nome}, scontro` : "Scontro", usati = new Set(this.indice.diTipo("scontro").map((n) => n.nome));
    let n = 1; while (usati.has(`${base} ${n}`)) n++;
    const f = await this.crea("scontro", `${base} ${n}`); if (!f) return;
    if (sessione) await this.cambiaFm(sessione.file, (fm) => { fm.in_gioco = [...lista(fm.in_gioco), `[[${f.basename}]]`]; });
    await this.apri(f);
  }
  /** Tira per chi non ha ancora un'iniziativa; chi non ha i suoi valori tira il dado liscio. */
  async tiraIniziativa(path: string) {
    const formula = this.modulo?.scontro.iniziativa; if (!formula) return;
    await this.cambiaBlocco(path, "scontro", (d) => {
      for (const c of combattenti(oggetto(d.toJS()))) {
        if (c.iniziativa !== undefined) continue;
        const voce = c.voce ? this.voce(c.voce) : null, f = c.nota ? this.app.metadataCache.getFirstLinkpathDest(destinazione(c.nota), path) : null, n = f && this.indice.nota(f.path);
        const t = tira((voce && rendiCompleto(formula, voce.gioco)) || (n && rendiCompleto(formula, this.datiGioco(n))) || (this.modulo?.dado ?? "1d20"));
        if (t) d.setIn(["combattenti", c.i, "iniziativa"], t.totale);
      }
    });
  }
  /** Chiude lo scontro e riporta i punti sulle note del gruppo; gli altri restano com'erano. */
  async fineScontro(path: string) {
    const f = this.file(path), m = this.modulo; if (!f) return;
    let cc: ReturnType<typeof combattenti> = [];
    try { cc = combattenti(leggiBlocco(await this.app.vault.read(f), "scontro") ?? {}); } catch { return; }
    let riportati = 0;
    if (m?.scontro.punti) for (const c of cc) {
      const nota = c.gruppo && c.nota && c.punti !== undefined ? this.app.metadataCache.getFirstLinkpathDest(destinazione(c.nota), path) : null;
      if (nota) { await this.cambiaFm(nota, (fm) => { const gioco = oggetto(fm.gioco); fm.gioco = { ...gioco, [m.id]: { ...oggetto(gioco[m.id]), [m.scontro.punti]: c.punti } }; }); riportati++; }
    }
    await this.cambiaBlocco(path, "scontro", (d) => { d.delete("round"); d.delete("turno"); for (const c of cc) d.deleteIn(["combattenti", c.i, "iniziativa"]); });
    new Notice(riportati ? `Scontro finito. ${m!.scontro.nome} riportati su ${riportati} ${riportati === 1 ? "personaggio" : "personaggi"}.` : "Scontro finito.");
  }

  // --- Catalogo -----------------------------------------------------------------------------------------------
  /** Le voci del gioco scelto, e quelle che valgono per tutti. */
  vociDelGioco(): Voce[] { return this.raccolte.filter((r) => !r.gioco || r.gioco === this.dati.gioco).flatMap((r) => r.voci); }
  voce(id: string): Voce | null { for (const r of this.raccolte) { const v = r.voci.find((x) => x.id === id); if (v) return v; } return null; }
  consulta(v: Voce | null = null) { new Consulta(this, v).open(); }
  aggiungiContenuti(fatto: () => void) {
    const i = createEl("input", { type: "file", attr: { accept: ".json,application/json" } });
    i.onchange = async () => {
      const f = i.files?.[0]; if (!f) return;
      try {
        const t = await f.text(), r = leggiRaccolta(t, f.name);
        await this.cartella("_gdr/contenuti");
        for (const x of this.raccolte) if (x.id === r.id) await this.app.vault.adapter.remove(x.file);
        await this.app.vault.adapter.write(`_gdr/contenuti/${r.id}.json`, t);
        await this.caricaModello();
        new Notice(`Aggiunti: ${r.nome}, ${r.voci.length} voci.${r.gioco && r.gioco !== this.dati.gioco ? ` Si vedono quando il gioco è ${this.moduli.find((m) => m.id === r.gioco)?.nome ?? r.gioco}.` : ""}`);
      } catch (e) { new Notice(`«${f.name}»: ${(e as Error).message}.`); }
      fatto();
    };
    i.click();
  }
  async togliContenuti(r: Raccolta) { await this.app.vault.adapter.remove(r.file); await this.caricaModello(); }
  /** Una voce diventa una nota del mondo, coi suoi numeri: da lì in poi è tua. */
  async copiaVoce(v: Voce) {
    const f = await this.crea(v.tipo, v.nome, { fonte: `${v.raccolta.nome}${v.raccolta.licenza ? ` (${v.raccolta.licenza})` : ""}`, gioco: v.raccolta.gioco && Object.keys(v.gioco).length ? { [v.raccolta.gioco]: v.gioco } : {} }, v.testo);
    if (f) await this.apri(f);
  }

  // --- Tabelle ---------------------------------------------------------------------------------------------------
  async tiraSu(path: string) {
    const corpi = new Map<string, string>(), prendi = (t: string) => /^```gdr-tabella[^\n]*\n([\s\S]*?)^```[ \t]*$/m.exec(t)?.[1] ?? null;
    for (const n of this.indice.diTipo("tabella")) { const c = prendi(await this.app.vault.cachedRead(n.file)); if (c !== null) corpi.set(n.file.path, c); }
    const f = this.file(path), corpo = f && prendi(await this.app.vault.cachedRead(f)), e = corpo ? tiraTabella(corpo, (l) => corpi.get(this.app.metadataCache.getFirstLinkpathDest(l, path)?.path ?? "") ?? null) : null;
    if (!e) { new Notice("Questa tabella è ancora vuota."); return; }
    this.esiti.set(path, e);
    for (const g of [...this.ascoltatori]) g();
  }
  async aggiungiRiga(path: string, riga: string) {
    const f = this.file(path);
    if (f) await this.app.vault.process(f, (t) => t.replace(/^(```gdr-tabella[^\n]*\n[\s\S]*?)(^```[ \t]*$)/m, (_, a: string, b: string) => `${a}${riga.replace(/^`{3,}/, "")}\n${b}`));
  }

  // --- Sito dei giocatori -----------------------------------------------------------------------------------
  haSezioneGiocatori(f: TFile): boolean { return (this.app.metadataCache.getFileCache(f)?.headings ?? []).some((h) => h.heading.trim().toLowerCase() === TITOLO_SEZIONE.toLowerCase()); }
  /** Aggiunge la sezione prima dei legami e ci porta il cursore. */
  async scriviPerIGiocatori(f: TFile) {
    const titolo = `## ${TITOLO_SEZIONE}`;
    await this.app.vault.process(f, (t) => { const i = t.lastIndexOf("```gdr-legami"); return i < 0 ? `${t.trimEnd()}\n\n${titolo}\n\n\n` : `${t.slice(0, i).trimEnd()}\n\n${titolo}\n\n\n\n${t.slice(i)}`; });
    const e = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (e?.file?.path === f.path) window.setTimeout(() => { const n = e.editor.getValue().split("\n").indexOf(titolo); if (n >= 0) { e.editor.setCursor({ line: n + 2, ch: 0 }); e.editor.scrollIntoView({ from: { line: n, ch: 0 }, to: { line: n + 2, ch: 0 } }, true); e.editor.focus(); } }, 150);
  }
  /** L'immagine dentro la pagina, ridotta: il sito resta un file solo. */
  private async figura(f: TFile | null): Promise<string> {
    if (!f || !IMMAGINI.has(f.extension.toLowerCase())) return "";
    try {
      const img = new Image(); img.src = this.app.vault.getResourcePath(f); await img.decode();
      const k = Math.min(1, 900 / Math.max(img.naturalWidth || 900, img.naturalHeight || 900)), c = createEl("canvas");
      c.width = Math.max(1, Math.round((img.naturalWidth || 900) * k)); c.height = Math.max(1, Math.round((img.naturalHeight || 900) * k));
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL("image/webp", 0.8);
    } catch { return ""; }
  }
  async generaSito(apri = true): Promise<string | null> {
    const note = this.indice.tutte().filter((n) => n.fm.svelata === true).sort((a, b) => a.nome.localeCompare(b.nome)), svelate = new Set(note.map((n) => n.file.path));
    if (!note.length) { new Notice("Nessuna nota è ancora svelata: spunta «Nel sito dei giocatori» in una nota."); return null; }
    const pagine: Pagina[] = [];
    for (const t of this.modello.tipi) for (const n of note.filter((x) => x.tipo === t.id)) {
      const grezzo = await this.app.vault.cachedRead(n.file);
      let corpo = perIGiocatori(grezzo);
      if (n.tipo === "sessione") try { corpo = [riassumi(n.nome, leggiBlocco(grezzo, "sessione") ?? {}).split("\n").slice(1).join("\n"), corpo].join("\n\n"); } catch { /* blocco rotto: resta la sezione */ }
      const fatti = t.campi.flatMap((c): [string, string][] => { const v = n.fm[c.chiave]; return c.segreto || (typeof v === "boolean" ? !v : !testo(v)) ? [] : [[c.etichetta, v === true ? "sì" : testo(v)]]; });
      const legami = new Map<string, string[]>();
      for (const l of this.indice.legami(n)) if (l.relazione.svelabile && l.altra && svelate.has(l.altra.file.path)) legami.set(l.etichetta, [...(legami.get(l.etichetta) ?? []), l.altra.file.path]);
      const img = destinazione(n.fm.immagine);
      pagine.push({ id: n.file.path, nome: n.nome, tipo: t.nome, gruppo: t.cartella.split("/").pop()!, testo: corpo, fatti, legami: [...legami], immagine: img ? await this.figura(this.app.metadataCache.getFirstLinkpathDest(img, n.file.path)) : "" });
    }
    const path = nomeSito(this.dati.mondo);
    await this.app.vault.adapter.write(path, sito(this.dati.mondo, pagine, (l, da) => { const f = this.app.metadataCache.getFirstLinkpathDest(l, da); return f && svelate.has(f.path) ? f.path : null; }));
    new Notice(`Sito aggiornato: ${pagine.length} ${pagine.length === 1 ? "pagina" : "pagine"}. È il file «${path}» nella cartella del vault: mandalo ai giocatori.`, 8000);
    if (apri) (this.app as unknown as { openWithDefaultApp?: (p: string) => void }).openWithDefaultApp?.(path);
    return path;
  }

  // --- Importazione ----------------------------------------------------------------------------------------------
  async importaVecchie() {
    const file = this.app.vault.getMarkdownFiles().filter((f) => testo(this.app.metadataCache.getFileCache(f)?.frontmatter?.categoria) && !this.indice.nota(f.path));
    if (!file.length) { new Notice("Non trovo note del vault precedente. Copia la sua cartella Mondi in questo vault e riprova."); return; }
    const vecchie: Vecchia[] = await Promise.all(file.map(async (f) => ({ path: f.path, nome: f.basename, fm: this.app.metadataCache.getFileCache(f)!.frontmatter as Dati, corpo: (await this.app.vault.read(f)).replace(/^---\n[\s\S]*?\n---\n/, "") })));
    const prova = importa(vecchie, this.modello), saltate = [...new Set(prova.saltate.map((s) => s.perche))];
    new Conferma(this, "Importa il mondo precedente", [
      `${prova.note.length} note da convertire${prova.saltate.length ? `, ${prova.saltate.length} lasciate come sono (${saltate.join("; ")})` : ""}.`,
      "Una copia di ogni originale resta in _gdr/prima-dell-importazione. Niente viene svelato ai giocatori.",
      ...(prova.profondo && !this.dati.pacchetti.includes("profondo") ? ["Ci sono popoli, culture o divinità: accendo il pacchetto Worldbuilding profondo."] : []),
    ], "Importa", () => void this.eseguiImportazione(vecchie, prova.profondo)).open();
  }
  private async eseguiImportazione(vecchie: Vecchia[], profondo: boolean) {
    if (profondo && !this.dati.pacchetti.includes("profondo")) { this.dati.pacchetti.push("profondo"); await this.salva(); await this.caricaModello(); }
    const e = importa(vecchie, this.modello), { vault } = this.app; let fatte = 0; const guai: string[] = [];
    for (const n of e.note) try {
      await this.cartella(n.a.split("/").slice(0, -1).join("/"));
      const occupato = n.a !== n.da && vault.getAbstractFileByPath(n.a), a = occupato ? n.a.replace(/\.md$/, " (importata).md") : n.a;
      const f = n.da ? this.file(n.da) : null;
      if (!f) { if (!occupato) await vault.create(a, n.testo); fatte++; continue; }
      const copia = `_gdr/prima-dell-importazione/${n.da}.txt`;
      await this.cartella(copia.split("/").slice(0, -1).join("/"));
      if (!(await vault.adapter.exists(copia))) await vault.adapter.write(copia, await vault.read(f));
      await vault.modify(f, n.testo);
      if (a !== n.da) await vault.rename(f, a);
      fatte++;
    } catch (x) { guai.push(`${n.a}: ${(x as Error).message}`); }
    if (e.mondo && !this.dati.mondo) { this.dati.mondo = e.mondo; await this.salva(); }
    if (guai.length) console.error("GDR: note non importate", guai);
    new Notice(`Importate ${fatte} note.${guai.length ? ` ${guai.length} non ce l'hanno fatta: sono rimaste com'erano.` : ""}`, 8000);
    await this.apriHome();
  }

  scegliMappa(file: TFile) {
    const mappe = this.app.vault.getFiles().filter((f) => eMappa(f) && !f.path.startsWith("_gdr/"));
    if (!mappe.length) { new Notice("Non ci sono mappe: trascina un'immagine nel vault, o crea una scena con Atlas o un disegno con Excalidraw."); return; }
    new Scegli(this, mappe, (f) => f.path, (f) => void this.cambiaFm(file, (fm) => { fm.mappa = `[[${f.path}]]`; }), "Quale mappa?").open();
  }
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
