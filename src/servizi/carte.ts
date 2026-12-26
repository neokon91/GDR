// LA MAPPA DEI GIOCATORI: mette insieme l'immagine, i luoghi pubblicati, le tappe scritte nelle sessioni e dove sta il gruppo.
import { TFile } from "obsidian";
import { tappe, type Carta, type Punto, type SuCarta } from "../cuore/carta";
import { destinazione } from "../cuore/modello";
import { leggiSegnaposti } from "../cuore/segnaposti";
import { numero } from "../cuore/valori";
import type Nucleo from "../main";
import { misura } from "./figure";
import type { Nota } from "./indice";

const SPOSTATI = /^Vi spostate: (\[\[[^\]]+\]\])/;

export class Carte {
  constructor(private p: Nucleo) {}

  /** I luoghi su una mappa, in frazioni: dai segnaposti di Atlas o, senza, da dove li mette Azgaar. */
  private async posti(n: Nota, larga: number, alta: number): Promise<Map<string, Punto>> {
    const { note, indice, azgaar, app } = this.p,
      out = new Map<string, Punto>(),
      f = note.risolvi(n.fm.mappa, n.file.path);
    if (n.tipo === "mondo")
      for (const [id, x] of azgaar.note()) {
        const dove = azgaar.registro?.cose[id]?.dove;
        if (dove && !id.startsWith("terra:")) out.set(x.file.path, dove);
      }
    // Quello che è stato spostato a mano in Atlas vale di più.
    if (f?.extension === "atlasmap")
      for (const s of leggiSegnaposti(await app.vault.cachedRead(f))?.segnaposti ?? []) {
        const x = indice.nota(s.path);
        if (x) out.set(x.file.path, { x: s.x / larga, y: s.y / alta });
      }
    for (const [k, d] of out) if (d.x < 0 || d.y < 0 || d.x > 1 || d.y > 1) out.delete(k);
    return out;
  }
  /** Il punto di un posto o, se non è sulla mappa, di quello che lo contiene: una locanda sta nella sua città. */
  private punto(n: Nota, posti: Map<string, Punto>): Punto | null {
    const r = this.p.config.modello.relazioni.find((x) => x.id === "si_trova_in");
    for (const x of [n, ...(r ? this.p.indice.catena(n, r) : [])]) {
      const d = posti.get(x.file.path);
      if (d) return d;
    }
    return null;
  }
  /** Dove sono stati, dalla prima sessione. */
  async viaggio(): Promise<Nota[]> {
    const sessioni = this.p.indice
      .alTavolo("sessione")
      .sort((a, b) => (numero(a.fm.numero) ?? 0) - (numero(b.fm.numero) ?? 0));
    const out: Nota[] = [];
    for (const s of sessioni)
      for (const riga of await this.p.sessioni.successo(s)) {
        const link = SPOSTATI.exec(riga)?.[1],
          f = link && this.p.note.risolvi(destinazione(link), s.file.path),
          n = f instanceof TFile ? this.p.indice.nota(f.path) : null;
        if (n) out.push(n);
      }
    return out;
  }

  /** `svelati` sono i luoghi che i giocatori conoscono, e `dove` l'indirizzo della loro pagina. */
  async fai(
    n: Nota,
    file: TFile,
    immagine: string,
    svelati: (x: Nota) => boolean,
    dove?: (x: Nota) => string,
  ): Promise<Carta | null> {
    const m = await misura(this.p.app, file).catch(() => null);
    if (!m) return null;
    const { larga, alta } = m,
      posti = await this.posti(n, larga, alta),
      luoghi = [...posti].flatMap(([path, d]): SuCarta[] => {
        const x = this.p.indice.nota(path);
        return x && x !== n && svelati(x) ? [{ ...d, nome: x.nome, ...(dove && { dove: dove(x) }) }] : [];
      });
    const passati = (await this.viaggio()).flatMap((x) => this.punto(x, posti) ?? []),
      ora = this.p.qui.luogo();
    return {
      immagine,
      larga,
      alta,
      luoghi,
      viaggio: tappe(passati),
      qui: ora ? this.punto(ora, posti) : null,
    };
  }
}
