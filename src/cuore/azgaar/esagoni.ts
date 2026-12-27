// DALLA MAPPA AGLI ESAGONI: un regno di Azgaar, o tutto il mondo, diviso in caselle col terreno che c'è davvero lì sotto.
import { centro, id, misure, rive, sotto, type Lettera } from "../esagoni";
import { aggiungi, intera } from "../percorsi";
import { MARE } from "./celle";
import type { Mappa } from "./mappa";

/** I biomi di Azgaar coi nostri terreni. */
const BIOMI: Record<number, Lettera> = {
  1: "d",
  2: "d",
  3: "p",
  4: "p",
  5: "f",
  6: "f",
  7: "f",
  8: "f",
  9: "f",
  10: "g",
  11: "g",
  12: "u",
};
const COLLINE = 48,
  MONTI = 66;
/** Quanto può essere largo un esagono, in chilometri: il primo che ci sta. */
const LARGHI = [5, 10, 15, 20, 30, 50, 75, 100, 150, 200, 300, 500];

export type Ritaglio = {
  colonne: number;
  righe: number;
  km: number;
  terreno: Map<string, Lettera>;
  fiumi: string[][];
  vie: string[][];
  /** In che esagono cade un punto della mappa, in frazioni; vuoto se sta fuori. */
  dove: (x: number, y: number) => string;
};
/** I dintorni di un punto, da girare a piedi: esagoni piccoli, e il punto nel mezzo. */
export type Dintorni = { x: number; y: number; km: number; colonne: number; righe: number };
/** `cosa`: il numero di un regno, i dintorni di un punto, o null per tutta la mappa. */
export function ritaglia(m: Mappa, cosa: number | Dintorni | null, colonne = 20): Ritaglio | null {
  const t = m.terra;
  if (!t) return null;
  const sue = t.p.flatMap((_, i) => (typeof cosa !== "number" || t.regno[i] === cosa ? [i] : []));
  if (!sue.length) return null;
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const i of sue) {
    const [x, y] = t.p[i]!;
    [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
  }
  if (cosa === null) [x0, y0, x1, y1] = [0, 0, m.larga, m.alta];
  const vicino = cosa !== null && typeof cosa === "object" ? cosa : null;
  if (vicino) [x0, y0, x1, y1] = [vicino.x, vicino.y, vicino.x, vicino.y];
  const inKm = m.passo.quanto * (/^mi/i.test(m.passo.unita) ? 1.61 : 1),
    w = x1 - x0,
    h = y1 - y0,
    // Da un lato all'altro in verticale; in orizzontale le colonne sono più fitte.
    perColonna = Math.sqrt(3) / 2,
    ciStanno = (km: number) => ({
      colonne: Math.max(3, Math.ceil((w * inKm) / (km * perColonna)) + 1),
      righe: Math.max(3, Math.ceil((h * inKm) / km) + 1),
    }),
    km =
      vicino?.km ?? LARGHI.find((k) => ciStanno(k).colonne <= colonne + 2 && ciStanno(k).righe <= 30) ?? LARGHI.at(-1)!,
    g = vicino ? { colonne: vicino.colonne, righe: vicino.righe } : ciStanno(km),
    d = misure(g),
    // Quanti punti della mappa vale un punto del disegno; il regno sta nel mezzo.
    k = km / inKm / d.esagono,
    sx = (x0 + x1) / 2 - (d.larga * k) / 2,
    sy = (y0 + y1) / 2 - (d.alta * k) / 2;
  if (g.colonne > 40 || g.righe > 40) return null;
  // Per ogni esagono, che cosa c'è di più: contano le celle che ci cadono dentro, o la più vicina.
  const conta = new Map<string, Map<Lettera, number>>();
  const dove = (x: number, y: number): string => {
    const fx = (x - sx) / k / d.larga,
      fy = (y - sy) / k / d.alta;
    return fx < 0 || fy < 0 || fx > 1 || fy > 1 ? "" : sotto(g, fx, fy);
  };
  const lettera = (i: number): Lettera => {
    const alt = t.altezza[i]!;
    return alt < MARE ? "a" : alt >= MONTI ? "m" : alt >= COLLINE ? "c" : (BIOMI[t.bioma[i]!] ?? "p");
  };
  t.p.forEach(([x, y], i) => {
    const e = dove(x, y);
    if (!e) return;
    const suo = conta.get(e) ?? new Map<Lettera, number>(),
      l = lettera(i);
    suo.set(l, (suo.get(l) ?? 0) + 1);
    conta.set(e, suo);
  });
  const terreno = new Map<string, Lettera>();
  for (let r = 0; r < g.righe; r++)
    for (let c = 0; c < g.colonne; c++) {
      const e = id(c, r),
        suo = [...(conta.get(e) ?? [])].sort((a, b) => b[1] - a[1])[0]?.[0];
      if (suo) {
        terreno.set(e, suo);
        continue;
      }
      const [ex, ey] = centro(e),
        x = sx + ex * k,
        y = sy + ey * k;
      if (x < 0 || y < 0 || x > m.larga || y > m.alta) continue;
      let chi = -1,
        quanto = Infinity;
      t.p.forEach(([px, py], i) => {
        const q = (px - x) ** 2 + (py - y) ** 2;
        if (q < quanto) [chi, quanto] = [i, q];
      });
      // In alto mare le celle non ci sono.
      terreno.set(e, quanto > (d.esagono * k * 1.5) ** 2 ? "a" : lettera(chi));
    }
  rive(g, terreno, () => true);
  // Fiumi e strade passano dagli esagoni in cui cadono i loro punti; fuori dal ritaglio la linea si interrompe.
  const inLinea = (punti: ([number, number] | undefined)[]): string[][] =>
    punti
      .reduce<string[][]>(
        (o, p) => {
          const e = p ? dove(p[0], p[1]) : "";
          if (!e) o.push([]);
          else if (o.at(-1)!.at(-1) !== e) o.at(-1)!.push(e);
          return o;
        },
        [[]],
      )
      .filter((l) => l.length > 1)
      .map((l) => intera(g, l));
  const unite = (tutte: string[][]) =>
    tutte.sort((a, b) => b.length - a.length).reduce<string[][]>((o, l) => aggiungi(o, l), []);
  return {
    ...g,
    km,
    terreno,
    // I rigagnoli di un esagono solo riempirebbero la mappa di trattini.
    fiumi: unite(m.fiumi.flatMap((f) => inLinea(f.celle.map((c) => t.p[c]))).filter((l) => l.length > 2)),
    // Le rotte per mare e i sentieri non sono strade.
    vie: unite(m.strade.filter((s) => /^(?:roads|highways)/.test(s.tipo)).flatMap((s) => inLinea(s.punti))),
    dove,
  };
}
