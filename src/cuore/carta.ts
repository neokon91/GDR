// LA MAPPA DEI GIOCATORI: l'immagine, i luoghi che conoscono, la strada che hanno fatto e dove sono. La stessa pagina serve allo
// schermo e al sito; cambia solo che cosa fa un nome.
import { esc } from "./sito";

export type Punto = { x: number; y: number };
/** Le misure sono in frazioni della mappa, da 0 a 1. `dove` è l'indirizzo della sua pagina, se si può aprire. */
export type SuCarta = Punto & { nome: string; dove?: string };
export type Carta = {
  immagine: string;
  larga: number;
  alta: number;
  luoghi: SuCarta[];
  /** Le tappe, dalla prima. */
  viaggio: Punto[];
  qui: Punto | null;
};

const pc = (n: number) => `${Math.round(n * 1000) / 10}%`;
const punto = (p: Punto) => `${Math.round(p.x * 1000) / 10},${Math.round(p.y * 1000) / 10}`;
const uguali = (a: Punto, b: Punto) => Math.hypot(a.x - b.x, a.y - b.y) < 0.002;

/** Le tappe senza ripetere due volte di fila la stessa: chi gira per una città non viaggia. */
/** Una lettera rispetto alla mappa: su uno schermo e su un telefono. */
const LETTERA = 0.0092,
  LETTERA_PICCOLA = 0.0175;

export const tappe = (pp: Punto[]): Punto[] => pp.filter((p, i) => !i || !uguali(p, pp[i - 1]!));

type Verso = "su" | "giu" | "destra" | "sinistra";
type Riquadro = [x: number, y: number, larga: number, alta: number];
const VERSI: Verso[] = ["su", "giu", "destra", "sinistra"];
/** Quanto occupa un nome, in frazioni della larghezza, messo da quel lato del punto. `lettera` è la larghezza di una lettera. */
function riquadro(l: SuCarta, v: Verso, lettera: number, forma: number): Riquadro {
  const larga = (l.nome.length + 1.5) * lettera,
    alta = 2.6 * lettera,
    y = l.y / forma,
    via = 1.1 * lettera;
  if (v === "su") return [l.x - larga / 2, y - alta - via, larga, alta];
  if (v === "giu") return [l.x - larga / 2, y + via, larga, alta];
  return [v === "destra" ? l.x + via : l.x - via - larga, y - alta / 2, larga, alta];
}
const siToccano = (a: Riquadro, b: Riquadro) =>
  a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
/** Da che lato scrivere ogni nome perché non ne copra un altro; chi non ci sta resta un punto. I primi scelgono per primi. */
function versi(luoghi: SuCarta[], lettera: number, forma: number): (Verso | null)[] {
  const messi: Riquadro[] = luoghi.map((l) => [l.x - lettera / 2, l.y / forma - lettera / 2, lettera, lettera]);
  return luoghi.map((l, i) => {
    for (const v of VERSI) {
      const r = riquadro(l, v, lettera, forma);
      if (r[0] < 0 || r[1] < 0 || r[0] + r[2] > 1 || r[1] + r[3] > 1 / forma) continue;
      if (messi.some((x, k) => k !== i && siToccano(r, x))) continue;
      messi.push(r);
      return v;
    }
    return null;
  });
}

export function carta(c: Carta, nome = "La mappa"): string {
  const strada = tappe(c.viaggio);
  const forma = c.larga / c.alta,
    grande = versi(c.luoghi, LETTERA, forma),
    piccola = versi(c.luoghi, LETTERA_PICCOLA, forma);
  const luoghi = c.luoghi
    .map((l, i) => {
      const stile = `left:${pc(l.x)};top:${pc(l.y)}`,
        // Su un telefono le lettere sono più grandi rispetto alla mappa: ci stanno meno nomi.
        classe = ` class="${grande[i] ?? "muto"}${piccola[i] === grande[i] ? "" : " largo"}" title="${esc(l.nome)}"`,
        dentro = `<i></i><span>${esc(l.nome)}</span>`;
      return l.dove
        ? `<a${classe} href="${esc(l.dove)}" style="${stile}">${dentro}</a>`
        : `<b${classe} style="${stile}">${dentro}</b>`;
    })
    .join("");
  return `<figure class="carta" style="aspect-ratio:${c.larga}/${c.alta};--r:${Math.round((c.larga / c.alta) * 1000) / 1000}"><img src="${esc(c.immagine)}" alt="${esc(nome)}">${
    strada.length > 1
      ? `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${strada.map(punto).join(" ")}"/></svg>`
      : ""
  }${luoghi}${c.qui ? `<em style="left:${pc(c.qui.x)};top:${pc(c.qui.y)}" title="Siete qui"></em>` : ""}</figure>`;
}

/** Il disegno, uguale nelle due pagine. */
export const STILE_CARTA = `.carta{position:relative;margin:0;container-type:inline-size}.carta img{display:block;width:100%;height:100%;border-radius:6px}.carta svg{position:absolute;inset:0;width:100%;height:100%}.carta polyline{fill:none;stroke:#8c2f1b;stroke-width:3;stroke-dasharray:2 7;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke}.carta>a,.carta>b,.carta>em{position:absolute;width:0;height:0;font:600 clamp(.68rem,1.7cqw,1.35rem)/1.15 Georgia,serif;color:#2b2018;text-decoration:none}.carta i{position:absolute;left:-.32em;top:-.32em;width:.64em;height:.64em;border-radius:50%;background:#8c2f1b;border:.12em solid #fbf6e8}.carta span{position:absolute;left:0;bottom:.45em;transform:translateX(-50%);padding:.05em .35em;border-radius:.25em;background:rgb(251 246 232/88%);white-space:nowrap}.carta .giu span{bottom:auto;top:.45em}.carta .destra span{bottom:auto;left:.5em;transform:translateY(-50%)}.carta .sinistra span{bottom:auto;left:auto;right:.5em;transform:translateY(-50%)}.carta .muto span{display:none}@container(max-width:32rem){.carta .largo span{display:none}}.carta>a:hover span,.carta>a:focus-visible span{display:block;z-index:1}.carta>a:hover span,.carta>a:focus-visible span{background:#8c2f1b;color:#fbf6e8}.carta>em::after{content:"";position:absolute;inset:-.8em;border:.16em solid #8c2f1b;border-radius:50%;box-shadow:0 0 0 .12em #fbf6e8;animation:qui 2.4s ease-in-out infinite}@keyframes qui{50%{transform:scale(1.25);opacity:.55}}@media(prefers-reduced-motion:reduce){.carta>em::after{animation:none}}`;
