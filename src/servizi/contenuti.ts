// CONTENUTI: le raccolte in `_gdr/contenuti`, da consultare e da portare nel mondo.
import { Notice, type TFile } from "obsidian";
import { leggiRaccolta, piano, type Raccolta, type Voce } from "../cuore/catalogo";
import { leggiGioco, scriviGioco } from "../cuore/gioco";
import { rendi } from "../cuore/modelli";
import { pieno, type Dati } from "../cuore/valori";
import { Conferma } from "../finestre/conferma";
import { Consulta } from "../finestre/consulta";
import type Nucleo from "../main";
import type { Nota } from "./indice";

const CARTELLA = "_gdr/contenuti";

export class Contenuti {
  raccolte: Raccolta[] = [];
  constructor(private p: Nucleo) {}

  async carica(guai: string[]) {
    this.raccolte = [];
    for (const f of await this.p.config.elenca(CARTELLA, /\.json$/)) {
      try {
        const r = leggiRaccolta(await this.p.app.vault.adapter.read(f), f);
        if (this.raccolte.some((x) => x.id === r.id)) guai.push(`${f}: questi contenuti ci sono già`);
        else this.raccolte.push(r);
      } catch (e) {
        guai.push(`${f}: ${(e as Error).message}`);
      }
    }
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
  /** Apre il catalogo. Con `per`, i numeri della voce scelta vanno a quella nota. */
  consulta(v: Voce | null = null, per: Nota | null = null) {
    new Consulta(this.p, v, per).open();
  }
  /** Se una voce ha numeri che vanno bene a questo tipo di nota: dello stesso tipo, o con lo stesso statblock, come un mostro e un PNG. */
  scambiaNumeri(v: Voce, tipo: string): boolean {
    const s = this.p.config.modulo?.statblock ?? {};
    return (s[tipo] ? s[v.tipo] === s[tipo] : v.tipo === tipo) && Object.keys(v.gioco).length > 0;
  }
  /** Dà a una nota i numeri di una voce. Quello che racconta la nota resta suo. */
  async daiNumeri(v: Voce, n: Nota) {
    const { modulo } = this.p.config;
    if (!modulo) return;
    const dai = async () => {
      await this.p.note.cambiaFm(n.file, (fm) => scriviGioco(fm, modulo, n.tipo, v.gioco, n.nome));
      new Notice(`«${n.nome}» ha i numeri di ${v.nome}.`);
    };
    const suoi = Object.values(leggiGioco(n.fm, modulo, n.tipo)).some(pieno);
    if (!suoi) return dai();
    const avviso = `I valori che ${v.nome} ha sostituiscono quelli che hai scritto.`;
    new Conferma(this.p.app, `«${n.nome}» ha già dei numeri`, [avviso], "Sostituisci", () => void dai()).open();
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
      const b = createEl("button", { cls: "gdr-dado", text: nome, attr: { "aria-label": `Consulta ${v.nome}` } });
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
