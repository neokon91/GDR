// CONTENUTI: le raccolte in `_gdr/contenuti`, da consultare e da portare nel mondo.
import { Notice, type TFile } from "obsidian";
import { alPlurale, leggiRaccolta, piano, type Raccolta, type Voce } from "../cuore/catalogo";
import { scriviGioco } from "../cuore/gioco";
import { rendi } from "../cuore/modelli";
import type { Dati } from "../cuore/valori";
import { Consulta, type Scelta } from "../finestre/consulta";
import type Nucleo from "../main";
import type { Nota } from "./indice";

const CARTELLA = "_gdr/contenuti";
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
    return this.raccolte.filter((r) => !r.gioco || r.gioco === this.p.dati.gioco).flatMap((r) => r.voci);
  }
  voce(id: string): Voce | null {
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
        await this.installa(await f.text(), f.name);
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
    const props: Dati = { ...v.campi, fonte: licenza ? `${nome} (${licenza})` : nome };
    const { modulo } = this.p.config;
    if (modulo && Object.keys(v.gioco).length) scriviGioco(props, modulo, v.tipo, v.gioco, v.nome);
    return this.p.note.crea(v.tipo, v.nome, props, v.testo);
  }
  async portaNelMondo(v: Voce) {
    const f = await this.crea(v);
    if (f) await this.p.note.apri(f);
  }
}
