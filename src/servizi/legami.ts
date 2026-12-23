// LEGAMI: scrivere e togliere una relazione. Sta scritta da una parte sola; l'inversa la ricava l'indice.
import { destinazione, relazioniFra, type Relazione } from "../cuore/modello";
import { lista } from "../cuore/valori";
import { eVoce, Scegli, ScegliNota } from "../finestre/scegli";
import type Nucleo from "../main";
import type { Legame, Nota } from "./indice";

type Verso = { relazione: Relazione; inversa: boolean };
/** Come si legge una relazione da questo lato. */
export const nomeVerso = (v: Verso) => (v.inversa ? v.relazione.inversa : v.relazione.etichetta);

export class Legami {
  constructor(private p: Nucleo) {}

  /** Chiede con che cosa collegare la nota, e poi con quale relazione. */
  collega(n: Nota) {
    const { modello } = this.p.config;
    const possibili = modello.tipi.filter((t) => relazioniFra(modello, n.tipo, t.id).length);
    new ScegliNota(this.p, new Set(possibili.map((t) => t.id)), n.file.path, (v) => {
      if (typeof v !== "string") {
        if (!eVoce(v)) this.scegliRelazione(n, v);
        return;
      }
      const crea = async (tipo: string) => {
        const f = await this.p.note.crea(tipo, v);
        if (f) this.scegliRelazione(n, { file: f, nome: f.basename, tipo, fm: {} });
      };
      const creabili = possibili.filter((t) => t.id !== "sessione");
      new Scegli(
        this.p.app,
        creabili,
        (t) => t.nome,
        (t) => void crea(t.id),
        `Che cos'è «${v}»?`,
      ).open();
    }).open();
  }
  private scegliRelazione(n: Nota, altra: Nota) {
    const versi = relazioniFra(this.p.config.modello, n.tipo, altra.tipo);
    const sola = versi[0];
    if (versi.length === 1 && sola) return void this.lega(n, altra, sola);
    new Scegli(
      this.p.app,
      versi,
      nomeVerso,
      (v) => void this.lega(n, altra, v),
      `«${n.nome}» … «${altra.nome}»`,
    ).open();
  }

  async lega(n: Nota, altra: Nota, v: Verso) {
    const [da, a] = v.inversa ? [altra.file, n.file] : [n.file, altra.file];
    await this.p.note.cambiaFm(da, (fm) => {
      const ora = lista(fm[v.relazione.id]);
      if (ora.some((x) => this.p.note.risolvi(x, da.path)?.path === a.path)) return;
      fm[v.relazione.id] = [...ora, this.p.note.link(a, da.path)];
    });
  }
  /** Toglie il legame dalla nota che lo ha scritto, da qualunque dei due lati si guardi. */
  async scollega(l: Legame) {
    await this.p.note.cambiaFm(l.da, (fm) => {
      const resto = lista(fm[l.relazione.id]).filter((x) => destinazione(x) !== l.link);
      if (resto.length) fm[l.relazione.id] = resto;
      else delete fm[l.relazione.id];
    });
  }
}
