// DOCUMENTI: una lettera, un bando, una pagina di diario come i personaggi se li trovano in mano. Lo stesso foglio va sullo
// schermo dei giocatori, nel sito e sulla stampante. Puro: riceve tutto già letto.
import { esc, html } from "./sito";

/** L'aspetto di ogni foglio sta nel campo `foglio` del modello, con questi stessi nomi. */
export const FOGLI = ["lettera", "bando", "taglia", "diario", "libro"] as const;
export type Aspetto = (typeof FOGLI)[number];
export const aspetto = (v: string): Aspetto => FOGLI.find((x) => x === v) ?? "lettera";

export type Foglio = {
  aspetto: Aspetto;
  /** Markdown, già ripulito da quello che i giocatori non devono leggere. */
  testo: string;
  /** Un ritratto sul bando di cattura, un disegno nel diario. */
  immagine: string;
  /** Lo stemma di chi scrive: in testa a un bando, sul sigillo di una lettera. */
  stemma: string;
};

/** La prima riga che è un titolo, e il resto. */
export function titolato(testo: string): { titolo: string; resto: string } {
  const m = /^\s*#{1,6}\s+(.+)\n?/.exec(testo);
  return m ? { titolo: m[1]!.trim(), resto: testo.slice(m[0].length) } : { titolo: "", resto: testo };
}

export function foglio(f: Foglio, trova: (link: string) => string | null = () => null): string {
  const { titolo, resto } = titolato(f.testo),
    a = f.aspetto,
    img = f.immagine ? `<img class="figura" src="${esc(f.immagine)}" alt="">` : "",
    testata = titolo || (a === "taglia" ? "Ricercato" : "");
  const stemma = f.stemma
    ? a === "lettera"
      ? `<p class="sigillo"><img src="${esc(f.stemma)}" alt="Sigillo"></p>`
      : `<img class="stemma" src="${esc(f.stemma)}" alt="">`
    : "";
  return `<div class="foglio ${a}"><div>${a === "lettera" ? "" : stemma}${testata ? `<h2>${esc(testata)}</h2>` : ""}${img}${html(resto, trova)}${a === "lettera" ? stemma : ""}</div></div>`;
}

const RIGHE =
  "repeating-linear-gradient(transparent 0 calc(1.75em - 1px),rgb(60 90 120/22%) calc(1.75em - 1px) 1.75em)";
const CARTA =
  "radial-gradient(120% 90% at 50% 45%,transparent 55%,rgb(120 80 30/26%)),radial-gradient(40% 30% at 12% 88%,rgb(120 80 30/13%),transparent),radial-gradient(35% 25% at 90% 8%,rgb(120 80 30/11%),transparent),#f3e6c8";
/** Le misure vanno con la larghezza del foglio: è lo stesso su una TV e su un A4. */
export const STILE_FOGLIO = `.foglio{container-type:inline-size;width:100%;max-width:40rem;margin:0 auto;color:#2a1d12;background:${CARTA};box-shadow:0 .3rem 1.6rem rgb(0 0 0/30%);-webkit-print-color-adjust:exact;print-color-adjust:exact}.foglio>div{padding:9cqw;font-size:max(3.1cqw,.85rem);line-height:1.5;overflow-wrap:anywhere}.foglio h2,.foglio h3{margin:0 0 .6em;line-height:1.1;color:inherit;font-weight:400}.foglio p{margin:0 0 .8em}.foglio :is(ul,ol){margin:0 0 .8em;padding-left:1.3em}.foglio a{color:inherit}.foglio .figura{display:block;max-width:70%;max-height:60cqw;margin:0 auto 1em;border-radius:0;filter:sepia(.45) contrast(1.02)}.foglio .stemma{display:block;width:17cqw;height:17cqw;object-fit:contain;margin:0 auto .8em}.foglio.lettera>div,.foglio.diario>div{font-family:"GDR Aurore","Segoe Script","Bradley Hand",cursive;font-size:max(4.1cqw,1.05rem);line-height:1.55}.foglio.lettera h2,.foglio.diario h2{font-size:1.25em}.foglio .sigillo{display:grid;place-items:center;width:17cqw;height:17cqw;margin:1em 0 0 auto;border-radius:47% 53% 50% 50%/52% 48% 54% 46%;background:radial-gradient(circle at 35% 30%,#c4412f,#8e1f16 60%,#6c130d);box-shadow:0 .3cqw .9cqw rgb(60 10 5/55%),inset 0 0 0 1.1cqw rgb(255 255 255/9%)}.foglio .sigillo img{width:52%;height:52%;object-fit:contain;filter:grayscale(1) brightness(.62) sepia(1) hue-rotate(-28deg) saturate(3.4)}.foglio.diario>div{padding-block:3.5em;line-height:1.75em;background:${RIGHE}}.foglio.diario :is(p,ul,ol,h2){margin-bottom:1.75em;line-height:1.75em}.foglio.diario h2{font-size:1em;text-decoration:underline}.foglio.bando>div,.foglio.taglia>div,.foglio.libro>div{font-family:"GDR Fell",Georgia,serif}.foglio:is(.bando,.taglia)>div{text-align:center;margin:3cqw;padding:7cqw;border:.55cqw double #4a3320;outline:.25cqw solid #4a3320;outline-offset:1.1cqw;position:relative}.foglio:is(.bando,.taglia)>div{display:flow-root}.foglio:is(.bando,.taglia){padding:2.4cqw 2.4cqw;display:flow-root}.foglio.bando h2,.foglio.taglia h2{font-family:"GDR Pirata",Georgia,serif;font-size:2.5em}.foglio.taglia h2{font-size:3.4em;letter-spacing:.02em}.foglio.taglia .figura{max-width:78%;border:.5cqw solid #4a3320}.foglio:is(.bando,.taglia) :is(ul,ol){display:inline-block;text-align:left}.foglio.libro p{text-align:justify;hyphens:auto}.foglio.libro h2{text-align:center;font-size:1.6em}.foglio.libro h2+p::first-letter,.foglio.libro>div>p:first-child::first-letter{float:left;margin:.06em .1em 0 0;font:3.1em/.78 "GDR Pirata",Georgia,serif;color:#8c2f1b}`;

/** Una pagina sola, da stampare: niente titoli né segreti attorno. */
export function paginaFoglio(nome: string, corpo: string, caratteri: string): string {
  return `<!DOCTYPE html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(nome)}</title>
<style>${caratteri}${STILE_FOGLIO}@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;background:#5c5348}body>.foglio{display:grid;max-width:210mm;min-height:297mm;margin:1rem auto}button{position:fixed;right:1rem;top:1rem;font:1rem system-ui;padding:.5rem 1rem}@media print{body{background:none}body>.foglio{margin:0;max-width:none;width:210mm;box-shadow:none}button{display:none}}</style></head>
<body><button onclick="print()">Stampa</button>${corpo}</body></html>`;
}
