// SESSIONI: prepararne una nuova, e ricordare quale fase era aperta.
import { stringify } from "yaml";
import { numero, type Dati } from "../cuore/valori";
import type Nucleo from "../main";

export type Fase = "prepara" | "gioca" | "chiudi";
type Resto = { scene: { testo: string }[]; segreti: { testo: string }[] };

export class Sessioni {
  constructor(private p: Nucleo) {}

  /** Una sessione col numero seguente; `resto` è quello che la precedente ha lasciato aperto. */
  async nuova(resto: Resto = { scene: [], segreti: [] }) {
    const n = Math.max(0, ...this.p.indice.diTipo("sessione").map((s) => numero(s.fm.numero) ?? 0)) + 1;
    const d: Dati = {};
    if (resto.scene.length) d.scene = resto.scene.map((v) => ({ testo: v.testo, fatta: false }));
    if (resto.segreti.length) d.segreti = resto.segreti.map((v) => ({ testo: v.testo, svelato: false }));
    const corpo = Object.keys(d).length ? stringify(d, { lineWidth: 0 }) : "";
    const f = await this.p.note.crea("sessione", `Sessione ${n}`, { numero: n, quando: this.p.dati.oggi }, corpo);
    if (f) await this.p.note.apri(f);
  }

  // La fase è solo la scheda aperta: resta su questo dispositivo, non nella nota.
  fase(path: string): Fase {
    const v: unknown = this.p.app.loadLocalStorage(`gdr-fase:${path}`);
    return v === "gioca" || v === "chiudi" ? v : "prepara";
  }
  ricordaFase(path: string, fase: Fase) {
    this.p.app.saveLocalStorage(`gdr-fase:${path}`, fase === "prepara" ? null : fase);
  }
}
