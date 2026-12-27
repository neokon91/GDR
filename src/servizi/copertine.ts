// COPERTINE: l'immagine larga in cima a un luogo o al mondo. Quella scelta, o un disegno che la nota ha già: la pianta della
// città, la mappa a esagoni, lo sfondo della sua mappa.
import { eImmagine } from "../cuore/modello";
import type Nucleo from "../main";
import type { Nota } from "./indice";

export class Copertine {
  constructor(private p: Nucleo) {}
  /** Disegnare una città costa: si rifà solo quando cambia quello da cui nasce. */
  private pronte = new Map<string, { chiave: string; url: Promise<string> }>();

  di(n: Nota): Promise<string> {
    const chiave = JSON.stringify([
        n.fm.immagine,
        n.fm.citta,
        n.fm.dimensione,
        n.fm.esagoni && n.file.stat.mtime,
        n.fm.mappa,
      ]),
      gia = this.pronte.get(n.file.path);
    if (gia?.chiave === chiave) return gia.url;
    const url = this.fai(n).catch(() => "");
    this.pronte.set(n.file.path, { chiave, url });
    return url;
  }
  private async fai(n: Nota): Promise<string> {
    const { note, piante, esagoni, atlas, app } = this.p,
      sua = note.figura(n);
    if (sua) return sua;
    if (n.fm.citta) return piante.immagine(n);
    if (esagoni.ha(n)) {
      const g = await esagoni.leggi(n),
        svg =
          g &&
          esagoni.disegna(n, { ...g, visti: new Set(g.terreno.keys()), qui: "", strada: [] }, { per: "giocatori" });
      if (svg) return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
    }
    const f = note.risolvi(n.fm.mappa, n.file.path),
      vista = f?.extension === "atlasmap" ? await atlas.leggiSfondo(f) : f;
    return vista && eImmagine(vista.path) ? app.vault.getResourcePath(vista) : "";
  }
  /** Quella del mondo: la sua o, se non ne ha, quella del posto in cui si gioca. */
  async delMondo(): Promise<string> {
    const { indice, qui } = this.p,
      mondo = indice.mondo(),
      posti = [...(mondo ? [mondo] : []), ...qui.giro()];
    for (const n of posti) {
      const url = await this.di(n);
      if (url) return url;
    }
    return "";
  }
}
