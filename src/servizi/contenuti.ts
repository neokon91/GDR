// CONTENUTI: le raccolte in `_gdr/contenuti`, da consultare e da portare nel mondo.
import { Notice, type TFile } from "obsidian";
import { alPlurale, leggiRaccolta, piano, type Raccolta, type Voce } from "../cuore/catalogo";
import { nomeFile } from "../cuore/modello";
import { ePacco } from "../cuore/pacco";
import { esporta, genereDi, inVoce, MIO, SUOI, leggiProprio, proprieta, type Proprio } from "../cuore/propri";
import { scriviGioco } from "../cuore/gioco";
import { rendi } from "../cuore/modelli";
import { testo, type Dati } from "../cuore/valori";
import { Consulta, type Scelta } from "../finestre/consulta";
import type Nucleo from "../main";
import type { Nota } from "./indice";

const CARTELLA = "_gdr/contenuti",
  CARTELLA_PROPRI = "Catalogo";
/** Le raccolte uscite con questa versione, e la loro edizione: le scrive chi costruisce il plugin. */
declare const __CATALOGO__: Record<string, string>;

export class Contenuti {
  raccolte: Raccolta[] = [];
  constructor(private p: Nucleo) {}

  /** Gli oggetti per nome: una bottega ne cerca tanti, tutti insieme. */
  private oggetti: { gioco: string; voci: Voce[]; nomi: Map<string, Voce> } | null = null;
  private diNome() {
    const { gioco } = this.p.dati;
    if (this.oggetti?.gioco !== gioco) {
      const voci = this.voci().filter((v) => v.tipo === "oggetto");
      this.oggetti = { gioco, voci, nomi: new Map(voci.map((v) => [piano(v.nome), v])) };
    }
    return this.oggetti!;
  }

  async carica(guai: string[]) {
    this.raccolte = [];
    this.oggetti = null;
    for (const f of await this.p.config.elenca(CARTELLA, /\.json$/)) {
      try {
        const r = leggiRaccolta(await this.p.app.vault.adapter.read(f), f);
        if (this.raccolte.some((x) => x.id === r.id)) guai.push(`${f}: questi contenuti ci sono già`);
        else this.raccolte.push(r);
      } catch (e) {
        guai.push(`${f}: ${(e as Error).message}`);
      }
    }
    this.oggetti = null;
  }
  /** Se questa raccolta è uscita con una versione precedente del plugin. */
  vecchia(r: Raccolta): boolean {
    const nostra = __CATALOGO__[r.id];
    return !!nostra && r.edizione !== nostra;
  }
  /** Lo dice una volta sola: il catalogo è un file, e chi aggiorna solo il plugin resta con quello di prima. */
  async avvisaSeVecchio() {
    const r = this.raccolte.find((x) => x.gioco === this.p.dati.gioco && this.vecchia(x));
    if (!r || this.p.dati.avvisato === __CATALOGO__[r.id]) return;
    this.p.dati.avvisato = __CATALOGO__[r.id]!;
    await this.p.salva();
    new Notice(
      `«${r.nome}» è di una versione precedente. Come aggiornarlo è scritto nelle impostazioni di GDR Nucleo.`,
      0,
    );
  }
  /** Le voci del gioco scelto, e quelle che valgono per tutti. */
  voci(): Voce[] {
    const { gioco } = this.p.dati;
    this.classiNelGioco();
    return [
      ...this.propri.flatMap((x) => (!x.di.gioco || x.di.gioco === gioco ? [x.voce] : [])),
      ...this.raccolte.filter((r) => !r.gioco || r.gioco === gioco).flatMap((r) => r.voci),
    ];
  }

  // --- Quelli scritti da chi usa il vault ---
  /** Una nota per voce, in `Catalogo`: si rileggono quando cambiano. */
  propri: { file: TFile; di: Proprio; voce: Voce }[] = [];
  private letti = "";
  async rileggiPropri() {
    const { vault, metadataCache } = this.p.app,
      note = vault
        .getMarkdownFiles()
        .filter((f) => testo((metadataCache.getFileCache(f)?.frontmatter as Dati | undefined)?.catalogo)),
      ora = note.map((f) => `${f.path}@${f.stat.mtime}`).join("|");
    if (ora === this.letti) return;
    this.letti = ora;
    const letti = [];
    for (const f of note) {
      const fm = (metadataCache.getFileCache(f)?.frontmatter ?? {}) as Dati,
        di = leggiProprio(f.basename, fm, await vault.cachedRead(f));
      if (di) letti.push({ file: f, di, voce: inVoce(di, `propri.${f.path}`) });
    }
    this.propri = letti;
    this.oggetti = null;
    this.classiNelGioco();
    this.p.avvisa();
  }
  /** Il dado vita delle classi proprie entra nelle regole: i PF si calcolano come per le altre. */
  private messe: { dadi: Record<string, number>; nomi: string[]; di: unknown } | null = null;
  private classiNelGioco() {
    const dadi = this.p.config.modulo?.regole.giocante.dado_vita;
    if (!dadi || (this.messe?.dadi === dadi && this.messe.di === this.propri)) return;
    if (this.messe) for (const k of this.messe.nomi) delete this.messe.dadi[k];
    this.messe = { dadi, nomi: [], di: this.propri };
    for (const { di } of this.propri) {
      const facce = /d(\d+)/.exec(di.valori.dado ?? "")?.[1],
        k = di.nome.toLowerCase();
      if (di.genere !== "classe" || !facce || k in dadi) continue;
      dadi[k] = Number(facce);
      this.messe.nomi.push(k);
    }
  }
  async scriviProprio(x: Proprio, file: TFile | null = null): Promise<TFile | null> {
    const { app, note } = this.p,
      nome = nomeFile(x.nome);
    if (!nome) return null;
    const via = `${CARTELLA_PROPRI}/${nome}.md`;
    let f = file;
    if (!f) {
      if (app.vault.getAbstractFileByPath(via)) {
        new Notice(`«${nome}» c'è già nel tuo catalogo.`);
        return null;
      }
      await note.cartella(CARTELLA_PROPRI);
      f = await app.vault.create(via, `---\ncatalogo: ${x.genere}\n---\n`);
    } else if (f.basename !== nome)
      await app.fileManager.renameFile(f, `${f.parent?.path ?? CARTELLA_PROPRI}/${nome}.md`);
    // Il testo prima, le proprietà dopo: Obsidian rilegge la nota una volta sola.
    await app.vault.process(f, (t) => `${/^---\n[\s\S]*?\n---\n?/.exec(t)?.[0] ?? ""}\n${x.testo.trim()}\n`);
    await app.fileManager.processFrontMatter(f, (fm: Dati) => {
      for (const c of genereDi(x.genere)?.campi ?? []) delete fm[c.chiave];
      for (const k of ["manuale", "basato_su", "gioco"]) delete fm[k];
      Object.assign(fm, proprieta(x));
    });
    return f;
  }
  proprio = (v: Voce) => this.propri.find((x) => x.voce.id === v.id) ?? null;
  /** Le voci proprie in un file da dare a un altro master, che lo aggiunge dalle impostazioni. */
  async esportaPropri() {
    const { dati, note, app } = this.p,
      miei = this.propri.filter((x) => !x.di.manuale);
    if (!miei.length)
      return void new Notice("Non c'è niente da condividere: quello che viene da un manuale resta nel tuo vault.");
    const nome = `Contenuti di ${dati.mondo || "GDR"}`,
      path = `Documenti/${nomeFile(nome)}.json`;
    await note.cartella("Documenti");
    await app.vault.adapter.write(
      path,
      esporta(
        miei.map((x) => x.di),
        nome,
        dati.gioco,
      ),
    );
    const fuori = this.propri.length - miei.length;
    new Notice(
      `Pronto: «${path}», ${miei.length} ${miei.length === 1 ? "voce" : "voci"}.${fuori ? ` ${fuori} da un manuale ${fuori === 1 ? "è rimasta" : "sono rimaste"} fuori.` : ""}`,
      8000,
    );
  }
  voce(id: string): Voce | null {
    const sua = this.propri.find((x) => x.voce.id === id);
    if (sua) return sua.voce;
    for (const r of this.raccolte) {
      const v = r.voci.find((x) => x.id === id);
      if (v) return v;
    }
    return null;
  }
  /** Apre il catalogo. Con `scelta`, si cerca una voce per farne qualcosa. */
  consulta(v: Voce | null = null, scelta: Scelta | null = null) {
    new Consulta(this.p, v, scelta).open();
  }
  /** Chiede a quale voce somiglia una nota, e le dà i suoi numeri. */
  chiediCome(n: Nota) {
    this.consulta(null, {
      titolo: `Da chi prende i numeri «${n.nome}»?`,
      si: "Usa questi numeri",
      buona: (v) => this.scambiaNumeri(v, n.tipo),
      fatto: (v) => void this.p.agganci.collega(n, v),
    });
  }
  /** Se una voce ha numeri che vanno bene a questo tipo di nota: dello stesso tipo, o con lo stesso statblock, come un mostro e un PNG. */
  scambiaNumeri(v: Voce, tipo: string): boolean {
    const s = this.p.config.modulo?.statblock ?? {};
    return (s[tipo] ? s[v.tipo] === s[tipo] : v.tipo === tipo) && Object.keys(v.gioco).length > 0;
  }
  /** `voce: palla di fuoco` nel testo diventa un bottone che apre il catalogo su quella voce. */
  bottoni(el: HTMLElement) {
    for (const c of Array.from(el.querySelectorAll("code"))) {
      const nome = /^voce:\s*(.+)$/i.exec(c.textContent ?? "")?.[1]?.trim();
      if (!nome || c.closest("pre")) continue;
      const v = this.voci().find((x) => piano(x.nome) === piano(nome));
      // Senza quel contenuto resta il nome: mai un codice in mezzo alla frase.
      if (!v) {
        c.replaceWith(nome);
        continue;
      }
      const b = createEl("button", { cls: "gdr-dado", text: nome, attr: { "aria-label": `Leggi ${v.nome}` } });
      b.onclick = () => this.consulta(v);
      c.replaceWith(b);
    }
  }

  /** Chiede un file all'utente e lo aggiunge; una raccolta con lo stesso id viene sostituita. */
  aggiungi(fatto: () => void) {
    const i = createEl("input", { type: "file", attr: { accept: ".json,application/json" } });
    i.onchange = async () => {
      const f = i.files?.[0];
      if (!f) return;
      try {
        const json = await f.text();
        // Dallo stesso posto si può scegliere anche il file di un'avventura.
        if (ePacco(json)) return this.p.pacchi.apri(json, f.name);
        await this.installa(json, f.name);
      } catch (e) {
        new Notice(`«${f.name}»: ${(e as Error).message}.`);
      }
      fatto();
    };
    i.click();
  }
  private async installa(json: string, nome: string) {
    const { adapter } = this.p.app.vault;
    const r = leggiRaccolta(json, nome);
    await this.p.note.cartella(CARTELLA);
    for (const x of this.raccolte) if (x.id === r.id) await adapter.remove(x.file);
    await adapter.write(`${CARTELLA}/${r.id}.json`, json);
    await this.p.config.carica();
    const gioco = this.p.config.moduli.find((m) => m.id === r.gioco)?.nome ?? r.gioco;
    const quando = r.gioco && r.gioco !== this.p.dati.gioco ? ` Si vedono quando il gioco è ${gioco}.` : "";
    new Notice(`Aggiunti: ${r.nome}, ${r.voci.length} voci.${quando}`);
  }
  async togli(r: Raccolta) {
    await this.p.app.vault.adapter.remove(r.file);
    await this.p.config.carica();
  }

  /** Il testo di una voce, coi suoi valori composti dalla scheda del gioco. */
  testo(v: Voce): string {
    const scheda = this.p.config.modulo?.schede[v.tipo];
    const valori = scheda && Object.keys(v.gioco).length ? rendi(scheda, v.gioco) : "";
    return [valori, v.testo].filter(Boolean).join("\n\n");
  }
  /** L'oggetto che si chiama così: la nota del mondo se c'è, o la voce del catalogo. Con «2 pozioni» si cerca la pozione. */
  oggetto(nome: string, quanti = 1): { nome: string; o: Nota | null; voce: Voce | null } {
    const cerca = <T extends { nome: string }>(tra: T[], uguale: T | undefined): T | null => {
      // Il catalogo ha anche voci al plurale, che parlano di tutta la famiglia.
      return (quanti > 1 && tra.find((x) => x !== uguale && alPlurale(x.nome, nome))) || uguale || null;
    };
    const suo = piano(nome),
      note = this.p.indice.diTipo("oggetto"),
      { voci, nomi } = this.diNome();
    const o = cerca(
        note,
        note.find((x) => piano(x.nome) === suo),
      ),
      voce = cerca(voci, nomi.get(suo));
    return { nome: o?.nome ?? voce?.nome ?? nome, o, voce };
  }
  /** La sua nota; se non c'è ancora nasce adesso, coi numeri del catalogo. */
  async notaOggetto(x: { nome: string; o: Nota | null; voce: Voce | null }): Promise<TFile | null> {
    return x.o?.file ?? (x.voce ? this.crea(x.voce) : this.p.note.crea("oggetto", x.nome));
  }
  /** Una voce diventa una nota del mondo, coi suoi numeri: da lì in poi è tua. */
  async crea(v: Voce): Promise<TFile | null> {
    const { nome, licenza } = v.raccolta;
    const props: Dati = {
      ...v.campi,
      fonte: licenza ? `${nome} (${licenza})` : v.raccolta.id === SUOI ? v.raccolta.attribuzione || nome : nome,
    };
    if (props.fonte === MIO) delete props.fonte;
    const { modulo } = this.p.config;
    if (modulo && Object.keys(v.gioco).length) scriviGioco(props, modulo, v.tipo, v.gioco, v.nome);
    return this.p.note.crea(v.tipo, v.nome, props, v.testo);
  }
  async portaNelMondo(v: Voce) {
    const f = await this.crea(v);
    if (f) await this.p.note.apri(f);
  }
}
