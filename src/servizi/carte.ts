/** @file Preparazione della mappa per i giocatori. */
import { TFile } from "obsidian";
import { tappe, type Carta, type Punto, type SuCarta } from "../cuore/carta";
import { destinazione } from "../cuore/modello";
import { leggiSegnaposti } from "../cuore/segnaposti";
import { numero } from "../cuore/valori";
import type Nucleo from "../main";
import { misura } from "./figure";
import type { Nota } from "./indice";

/** Spostamento negli appunti; «Vi spostate:» è la forma usata fino alla 0.15. */
const SPOSTATI = /^(?:Arrivo a|Vi spostate:) (\[\[[^\]]+\]\])/;

export class Carte {
  constructor(private p: Nucleo) {}

  /** Posizione dei luoghi come frazione della mappa, dai segnaposti di Atlas o dai dati di Azgaar. */
  private async posti(n: Nota, larga: number, alta: number): Promise<Map<string, Punto>> {
    const { note, indice, azgaar, app } = this.p,
      out = new Map<string, Punto>(),
      f = note.risolvi(n.fm.mappa, n.file.path);
    if (n.tipo === "mondo")
      for (const [id, x] of azgaar.note()) {
        const dove = azgaar.registro?.cose[id]?.dove;
        if (dove && !id.startsWith("terra:")) out.set(x.file.path, dove);
      }
    // Le posizioni modificate in Atlas hanno la precedenza.
    if (f?.extension === "atlasmap")
      for (const s of leggiSegnaposti(await app.vault.cachedRead(f))?.segnaposti ?? []) {
        const x = indice.nota(s.path);
        if (x) out.set(x.file.path, { x: s.x / larga, y: s.y / alta });
      }
    for (const [k, d] of out) if (d.x < 0 || d.y < 0 || d.x > 1 || d.y > 1) out.delete(k);
    return out;
  }
  /** Posizione di un luogo o, se assente dalla mappa, di quello che lo contiene. */
  private punto(n: Nota, posti: Map<string, Punto>): Punto | null {
    const r = this.p.config.modello.relazioni.find((x) => x.id === "si_trova_in");
    for (const x of [n, ...(r ? this.p.indice.catena(n, r) : [])]) {
      const d = posti.get(x.file.path);
      if (d) return d;
    }
    return null;
  }
  /** Luoghi visitati, dalla prima sessione. */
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

  /** `svelati`: luoghi noti ai giocatori. `dove`: indirizzo della pagina. */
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
