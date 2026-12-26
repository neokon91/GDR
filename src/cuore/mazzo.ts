// CARTE DA STAMPARE: nove per foglio, grandi come quelle da gioco (63 × 88 mm), da ritagliare. Puro: riceve tutto già letto.
import { esc, html } from "./sito";

export type CartaDaGioco = {
  nome: string;
  /** Che cos'è: «anello, raro», «invocazione, livello 3». */
  riga: string;
  /** Markdown. */
  testo: string;
  immagine: string;
  colore: string;
};
const PER_FOGLIO = 9;
/** Quante lettere entrano in una carta coi caratteri più piccoli che si leggono; un'immagine ne porta via. */
const CAPIENZA = 1110,
  CON_IMMAGINE = 620;

/** Quanto posto prende un testo: ogni a capo lascia in bianco un pezzo di riga. */
export const peso = (t: string): number => t.length + (t.match(/\n/g)?.length ?? 0) * 22;

/** Un paragrafo troppo lungo, a pezzi: per righe se è un elenco, altrimenti per frasi. `con` è come si riattaccano. */
function pezzi(p: string, posto: number): { t: string; con: string }[] {
  if (peso(p) <= posto) return [{ t: p, con: "\n\n" }];
  const righe = p.split("\n");
  if (righe.length < 3) {
    const frasi = p.match(/[^.!?]+[.!?]+\s*|[^.!?]+$/g) ?? [p];
    return frasi.map((t, i) => ({ t: t.trimEnd(), con: i ? " " : "\n\n" }));
  }
  return righe.map((t, i) => ({ t, con: i ? "\n" : "\n\n" }));
}
const eTabella = (r: string) => /^\s*\|/.test(r);
/** Quello che non sta in una carta continua sulla prossima. Una tabella spezzata ripete le sue intestazioni. */
export function dividi(testo: string, prima: number, poi = CAPIENZA): string[] {
  if (peso(testo) <= prima) return [testo.trim()];
  const out: string[] = [];
  let ora = "",
    testa = "";
  const posto = () => (out.length ? poi : prima);
  for (const p of testo.split(/\n{2,}/)) {
    testa = eTabella(p) ? p.split("\n").slice(0, 2).join("\n") : "";
    for (const { t, con } of pezzi(p, Math.min(prima, poi) * 0.8)) {
      if (ora && peso(ora) + peso(t) + 40 > posto()) {
        out.push(ora.trim());
        ora = con === "\n" && testa && !testa.includes(t) ? `${testa}\n${t}` : t;
      } else ora += (ora && con) + t;
    }
  }
  if (ora.trim()) out.push(ora.trim());
  return out;
}
/** Più testo c'è, più piccolo si scrive: fra 9 e 6 punti. */
export const corpo = (lettere: number, immagine: boolean): number => {
  const pieno = lettere / (immagine ? CON_IMMAGINE : CAPIENZA);
  return pieno < 0.3 ? 9 : pieno < 0.5 ? 8 : pieno < 0.72 ? 7 : 6.2;
};

export function carteDi(c: CartaDaGioco): string[] {
  const parti = dividi(c.testo, c.immagine ? CON_IMMAGINE : CAPIENZA);
  return parti.map((t, i) => {
    const img = !i && c.immagine ? `<img src="${esc(c.immagine)}" alt="">` : "",
      nome = parti.length > 1 ? `${esc(c.nome)} <small>${i + 1}/${parti.length}</small>` : esc(c.nome);
    return `<article style="--c:${esc(c.colore)}"><h2>${nome}</h2>${c.riga ? `<p class="r">${esc(c.riga)}</p>` : ""}${img}<div style="font-size:${corpo(peso(t), !!img)}pt">${html(t, () => null)}</div></article>`;
  });
}

export function paginaCarte(titolo: string, carte: CartaDaGioco[], note: string[]): string {
  const tutte = carte.flatMap(carteDi),
    fogli = Array.from({ length: Math.ceil(tutte.length / PER_FOGLIO) }, (_, i) =>
      tutte.slice(i * PER_FOGLIO, (i + 1) * PER_FOGLIO),
    );
  return `<!DOCTYPE html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(titolo)}</title>
<style>@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;background:#77736c;color:#1d1a16;font-family:Georgia,"Iowan Old Style",serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}main{display:grid;grid-template-columns:repeat(3,63mm);grid-auto-rows:88mm;place-content:center;width:210mm;height:296mm;margin:1rem auto;background:#fff;position:relative;break-after:page}main:last-of-type{break-after:auto}article{display:flex;flex-direction:column;overflow:hidden;padding:3.2mm;border:.2mm dashed #9a958b;background:linear-gradient(var(--c) 0 1.6mm,transparent 0)}h2{margin:.6mm 0 0;font-size:11pt;line-height:1.1}h2 small{color:#77716a;font-weight:400;font-size:7pt}.r{margin:.5mm 0 1.2mm;padding-bottom:1mm;border-bottom:.2mm solid var(--c);color:#5a5348;font-style:italic;font-size:7.5pt;line-height:1.2}article img{display:block;max-width:100%;max-height:32mm;object-fit:contain;margin:0 auto 1.5mm}article div{line-height:1.28;overflow-wrap:anywhere}article :is(p,ul,ol,table){margin:0 0 1.2mm}article :is(h3,h4){margin:.6mm 0;font-size:1.05em}article :is(ul,ol){padding-left:1.1em}table{border-collapse:collapse;font-size:.92em}th,td{padding:0 .8mm;border:.15mm solid #b9b0a0;text-align:left}footer{position:absolute;inset:auto 10mm 3mm;color:#77716a;font:5.5pt/1.25 system-ui;text-align:center}button{position:fixed;right:1rem;top:1rem;font:1rem system-ui;padding:.5rem 1rem}@media print{body{background:none}main{margin:0}button{display:none}}</style></head>
<body><button onclick="print()">Stampa</button>${fogli.map((f) => `<main>${f.join("")}${note.length ? `<footer>${note.map(esc).join(" ")}</footer>` : ""}</main>`).join("")}</body></html>`;
}
