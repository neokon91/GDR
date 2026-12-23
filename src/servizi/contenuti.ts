// CONTENUTI: le raccolte in `_gdr/contenuti`, da consultare e da portare nel mondo.
import { Notice } from "obsidian";
import { leggiRaccolta, type Raccolta, type Voce } from "../cuore/catalogo";
import { Consulta } from "../finestre/consulta";
import type Nucleo from "../main";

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
  consulta(v: Voce | null = null) {
    new Consulta(this.p, v).open();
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

  /** Una voce diventa una nota del mondo, coi suoi numeri: da lì in poi è tua. */
  async portaNelMondo(v: Voce) {
    const { nome, licenza, gioco } = v.raccolta;
    const fonte = licenza ? `${nome} (${licenza})` : nome;
    const valori = gioco && Object.keys(v.gioco).length ? { [gioco]: v.gioco } : {};
    const f = await this.p.note.crea(v.tipo, v.nome, { fonte, gioco: valori }, v.testo);
    if (f) await this.p.note.apri(f);
  }
}
