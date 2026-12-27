// SCHERMO DEL MASTER da stampare: due metà A5 per foglio A4 orizzontale, da tagliare o piegare. Puro: riceve tutto già letto.
import { esc, html } from "./sito";

export type Scheda = { titolo: string; riga: string; testo: string };
/** Ogni sezione comincia una metà nuova solo se serve: il testo scorre, e una voce non si spezza finché ci sta. */
export type Sezione = { titolo: string; schede: Scheda[] };

/** I titoletti vanno sulla riga del loro testo, come nei manuali: `### Danni` o `**Danni**`, e a capo quello che dice. */
export const compatto = (t: string): string =>
  t.replace(
    /^(?:#{1,6} +(.+?)|\*\*([^*\n]+)\*\*) *\n+(?=[^\s#|>*+\-\d])/gm,
    (_, a: string | undefined, b: string) => `**${(a ?? b).replace(/\*\*|[.:]$/g, "")}.** `,
  );

const LUNGA = 1400;
export function paginaSchermo(titolo: string, sezioni: Sezione[], fonti: string[]): string {
  const corpo = sezioni
    .filter((s) => s.schede.length)
    .map(
      (s) =>
        `<h1>${esc(s.titolo)}</h1>${s.schede
          .map(
            (x) =>
              `<section${x.testo.length > LUNGA ? ' class="lunga"' : ""}><h2>${esc(x.titolo)}${x.riga ? ` <small>${esc(x.riga)}</small>` : ""}</h2>${html(compatto(x.testo), () => null)}</section>`,
          )
          .join("")}`,
    )
    .join("");
  return `<!DOCTYPE html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(titolo)}</title>
<style>@page{size:A4 landscape;margin:9mm}*{box-sizing:border-box}body{margin:0;color:#1d1a16;background:#fff;font:8.6pt/1.32 Georgia,"Iowan Old Style",serif}main{columns:2;column-gap:18mm}h1{margin:0 0 2mm;padding-bottom:.6mm;border-bottom:.5mm solid #8c2f1b;color:#8c2f1b;font-size:13pt;line-height:1.1;break-after:avoid}section+h1{margin-top:4mm}section{break-inside:avoid;margin:0 0 2.6mm}section.lunga{break-inside:auto}h2{margin:0;font-size:9.6pt;line-height:1.2;break-after:avoid}h2 small{color:#6b655c;font-weight:400;font-style:italic;font-size:7.6pt}p,ul,ol,table{margin:.3mm 0 .6mm}ul,ol{padding-left:1.2em}h3,h4,h5,h6{margin:.6mm 0 .2mm;font-size:1em}table{border-collapse:collapse;font-size:.92em}th,td{padding:.2mm 1mm;border:.15mm solid #b9b0a0;text-align:left}footer{margin-top:3mm;color:#77716a;font:5.5pt/1.3 system-ui}button{position:fixed;right:1rem;top:1rem;font:1rem system-ui;padding:.5rem 1rem}@media screen and (max-width:700px){main{columns:1!important}}@media screen{body{padding:1rem;background:#77736c}main{max-width:279mm;min-height:192mm;margin:auto;padding:9mm;background:#fff}}@media print{button{display:none}}</style></head>
<body><button onclick="print()">Stampa</button><main>${corpo}${fonti.length ? `<footer>${fonti.map(esc).join(" ")}</footer>` : ""}</main></body></html>`;
}
