/**
 * @file Geometria delle celle di una mappa di Azgaar, ricostruita dai punti della griglia con lo stesso algoritmo
 * dell'originale (pack-generator.ts e voronoi.ts di Fantasy-Map-Generator, MIT).
 */
import Delaunator from "delaunator";

export type Punto = [number, number];
export type Griglia = {
  punti: Punto[];
  bordo: Punto[];
  altezza: number[];
  /** Distanza dalla costa: 1 per la prima cella di terra, -1 per la prima di mare. */
  costa: number[];
  /** Forma di appartenenza di ogni punto e individuazione dei laghi. */
  forma: number[];
  laghi: Set<number>;
  passo: number;
};
export type Celle = { p: Punto[]; altezza: number[] };
export const MARE = 20;

/** Adiacenze nell'ordine dell'algoritmo originale, da cui dipende la numerazione delle celle. */
function vicini(punti: Punto[], bordo: Punto[]): { c: number[][]; orlo: boolean[] } {
  const tutti = punti.concat(bordo),
    { triangles, halfedges } = Delaunator.from(tutti),
    dopo = (e: number) => (e % 3 === 2 ? e - 2 : e + 1),
    c: number[][] = [],
    orlo: boolean[] = [];
  for (let e = 0; e < triangles.length; e++) {
    const p = triangles[dopo(e)]!;
    if (p >= punti.length || c[p]) continue;
    const giro: number[] = [];
    let entra = e;
    do {
      giro.push(entra);
      entra = halfedges[dopo(entra)]!;
    } while (entra !== -1 && entra !== e && giro.length < 20);
    c[p] = giro.map((x) => triangles[x]!).filter((x) => x < punti.length);
    orlo[p] = giro.length > c[p].length;
  }
  return { c, orlo };
}
const uno = (n: number) => Math.round(n * 10) / 10;

/** Restituisce le celle solo se il numero coincide con quello atteso dal file. */
export function celle(g: Griglia, attese: number): Celle | null {
  if (g.punti.length < 3) return null;
  const { c, orlo } = vicini(g.punti, g.bordo);
  // La suddivisione e la deduplicazione dei punti costieri dipendono dalla versione del file.
  for (const lontano of [1, 1.05, 0.95, 1.1, 0])
    for (const doppi of [false, true]) {
      const out: Celle = { p: [], altezza: [] },
        messi = new Set<string>();
      const metti = (x: number, y: number, h: number) => {
        out.p.push([x, y]);
        out.altezza.push(h);
      };
      g.punti.forEach(([x, y], i) => {
        const h = g.altezza[i]!,
          t = g.costa[i]!;
        if (h < MARE && t !== -1 && t !== -2) return;
        if (t === -2 && (i % 4 === 0 || g.laghi.has(g.forma[i]!))) return;
        metti(x, y, h);
        if ((t !== 1 && t !== -1) || orlo[i]) return;
        for (const e of c[i] ?? []) {
          if (i > e || g.costa[e] !== t) continue;
          const [ex, ey] = g.punti[e]!;
          if ((y - ey) ** 2 + (x - ex) ** 2 < (g.passo * lontano) ** 2) continue;
          const mx = uno((x + ex) / 2),
            my = uno((y + ey) / 2),
            k = `${mx},${my}`;
          if (!doppi && messi.has(k)) continue;
          messi.add(k);
          metti(mx, my, h);
        }
      });
      if (out.p.length === attese) return out;
    }
  return null;
}
