// IL DISEGNO della mappa, rifatto dai dati: le versioni nuove di Azgaar non lo salvano più, e quello delle vecchie perde i colori
// fuori dal suo sito. Qui escono i punti colorati di terra, mare e regni; strade, fiumi e nomi li aggiunge chi ha una tela.
import { MARE } from "./celle";
import type { Mappa } from "./mappa";

type Rgb = [number, number, number];
const hex = (t: string): Rgb => [1, 3, 5].map((i) => parseInt(t.slice(i, i + 2), 16)) as Rgb;
const mischia = (a: Rgb, b: Rgb, k: number): Rgb => a.map((x, i) => x + (b[i]! - x) * k) as Rgb;

const CARTA: Rgb = [238, 226, 198],
  ALTA: Rgb = [196, 170, 128],
  NEVE: Rgb = [240, 238, 232],
  ACQUA: Rgb = [178, 199, 201],
  FONDO: Rgb = [156, 183, 190];
/** Il colore di ogni bioma di serie, spento: sotto ci va la carta. */
const BIOMI: Record<number, Rgb> = {
  1: [235, 210, 150],
  2: [214, 205, 170],
  3: [218, 208, 140],
  4: [204, 210, 146],
  5: [160, 188, 116],
  6: [160, 186, 124],
  7: [122, 166, 104],
  8: [128, 168, 120],
  9: [140, 160, 124],
  10: [190, 186, 160],
  11: [240, 242, 240],
  12: [150, 172, 130],
};
const sorte = (x: number, y: number): number => {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
};
/** Un rumore morbido, per non far vedere che la terra è fatta di poligoni. */
function onda(x: number, y: number): number {
  const ix = Math.floor(x),
    iy = Math.floor(y),
    fx = x - ix,
    fy = y - iy,
    s = (t: number) => t * t * (3 - 2 * t);
  const a = sorte(ix, iy) + (sorte(ix + 1, iy) - sorte(ix, iy)) * s(fx),
    b = sorte(ix, iy + 1) + (sorte(ix + 1, iy + 1) - sorte(ix, iy + 1)) * s(fx);
  return a + (b - a) * s(fy) - 0.5;
}

/** I punti dell'immagine, in RGBA; niente se la mappa non ha le sue celle. */
export function colora(m: Mappa, w: number, h: number): Uint8ClampedArray | null {
  const t = m.terra;
  if (!t || !m.larga || !m.alta) return null;
  // Un cassetto ogni tanti punti: la cella più vicina è nel suo o in uno accanto.
  const passo = Math.sqrt((m.larga * m.alta) / t.p.length) * 1.6,
    nx = Math.ceil(m.larga / passo) + 1,
    ny = Math.ceil(m.alta / passo) + 1,
    cassetti: number[][] = Array.from({ length: nx * ny }, () => []);
  t.p.forEach(([x, y], i) => {
    const a = Math.max(0, Math.min(nx - 1, Math.floor(x / passo))),
      b = Math.max(0, Math.min(ny - 1, Math.floor(y / passo)));
    cassetti[b * nx + a]!.push(i);
  });
  const vicina = (x: number, y: number): number => {
    const a = Math.floor(x / passo),
      b = Math.floor(y / passo);
    let chi = -1,
      quanto = Infinity;
    for (let j = b - 1; j <= b + 1; j++)
      for (let i = a - 1; i <= a + 1; i++) {
        if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
        for (const k of cassetti[j * nx + i]!) {
          const [px, py] = t.p[k]!,
            d = (px - x) ** 2 + (py - y) ** 2;
          if (d < quanto) {
            quanto = d;
            chi = k;
          }
        }
      }
    // In alto mare le celle non ci sono.
    return quanto < passo * passo ? chi : -1;
  };
  const kx = m.larga / w,
    ky = m.alta / h,
    trema = passo * 0.42,
    chi = new Int32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const mx = (x + 0.5) * kx,
        my = (y + 0.5) * ky,
        q = passo * 0.55,
        dx = onda(mx / q, my / q) * trema + onda(mx / (q / 3) + 9, my / (q / 3)) * trema * 0.4,
        dy = onda(mx / q + 57, my / q + 31) * trema + onda(mx / (q / 3), my / (q / 3) + 23) * trema * 0.4;
      chi[y * w + x] = vicina(mx + dx, my + dy);
    }
  const colori = new Map(m.regni.map((r) => [r.i, r.colore ? hex(r.colore) : ([170, 170, 170] as Rgb)]));
  const cella: Rgb[] = t.p.map((_, i) => {
    const alt = t.altezza[i]!;
    if (alt < MARE) return mischia(ACQUA, FONDO, Math.min(1, (MARE - alt) / 14));
    let c = mischia(CARTA, BIOMI[t.bioma[i]!] ?? CARTA, 0.6);
    if (alt > 44) c = mischia(c, ALTA, Math.min(0.75, (alt - 44) / 30));
    if (alt > 74) c = mischia(c, NEVE, Math.min(0.8, (alt - 74) / 16));
    const suo = colori.get(t.regno[i]!);
    return suo ? mischia(c, suo, 0.24) : c;
  });
  const terra = (i: number) => i >= 0 && t.altezza[i]! >= MARE,
    out = new Uint8ClampedArray(w * h * 4),
    largo = Math.max(1, Math.round(w / 1100));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const k = y * w + x,
        i = chi[k]!;
      let c = i < 0 ? FONDO : cella[i]!;
      const accanto = [
        x + largo < w ? chi[k + largo]! : i,
        y + largo < h ? chi[k + largo * w]! : i,
        x >= largo ? chi[k - largo]! : i,
        y >= largo ? chi[k - largo * w]! : i,
      ];
      if (accanto.some((j) => terra(j) !== terra(i))) c = mischia(c, [70, 62, 50], terra(i) ? 0.75 : 0.35);
      else if (terra(i)) {
        const r = t.regno[i]!;
        if (accanto.some((j) => t.regno[j] !== r))
          c = mischia(c, colori.get(r) ?? [90, 70, 60], 0.7).map((v) => v * 0.72) as Rgb;
        // La luce viene da nord-ovest: le montagne si leggono anche senza colori.
        const sopra = x >= 4 * largo && y >= 4 * largo ? chi[k - 4 * largo * w - 4 * largo]! : i;
        if (terra(sopra)) {
          const d = Math.max(-18, Math.min(18, t.altezza[i]! - t.altezza[sopra]!));
          c = c.map((v) => v * (1 + d * 0.011)) as Rgb;
        }
      }
      const grana = 1 + (sorte(x, y) - 0.5) * 0.035;
      out[k * 4] = c[0] * grana;
      out[k * 4 + 1] = c[1] * grana;
      out[k * 4 + 2] = c[2] * grana;
      out[k * 4 + 3] = 255;
    }
  return out;
}
