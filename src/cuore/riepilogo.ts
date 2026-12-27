// RIEPILOGO: una sessione su carta, per chi conduce. Puro: riceve tutto già letto, e torna una pagina da stampare.
import { reazione, teoria } from "./meccaniche";
import { senzaLink } from "./modello";
import { esc, html } from "./sito";

export type Persona = { nome: string; che: string; tratti: string; righe: [string, string][]; numeri: string };
export type Riepilogo = {
  titolo: string;
  mondo: string;
  quando: string;
  apertura: string;
  scene: string[];
  segreti: string[];
  inScena: Persona[];
  indizi: { nome: string; dice: string; dove: string }[];
  missioni: { nome: string; righe: string[] }[];
  /** Quello che si muove da solo: orologi, ritorsioni, obiettivi. */
  muove: { nome: string; cosa: string }[];
  scontri: { nome: string; chi: string }[];
  gruppo: Persona[];
  luoghi: Persona[];
};

const t = (s: string) => esc(senzaLink(s));
const sezione = (titolo: string, corpo: string) => (corpo ? `<section><h2>${titolo}</h2>${corpo}</section>` : "");
const elenco = (voci: string[]) => (voci.length ? `<ul>${voci.map((v) => `<li>${v}</li>`).join("")}</ul>` : "");
const daSpuntare = (voci: string[]) =>
  voci.length ? `<ul class="q">${voci.map((v) => `<li>${t(v)}</li>`).join("")}</ul>` : "";
const persona = (p: Persona) =>
  `<article><h3>${t(p.nome)} <small>${t(p.che)}</small></h3>${p.tratti ? `<p><em>${t(p.tratti)}</em></p>` : ""}${
    p.numeri ? html(p.numeri, () => null) : ""
  }${p.righe.length ? `<dl>${p.righe.map(([k, v]) => `<div><dt>${t(k)}</dt><dd>${t(v)}</dd></div>`).join("")}</dl>` : ""}</article>`;

/** Una riga per risultato: `da 3 a 5: …`. */
function fasce(min: number, max: number, dice: (n: number) => string): string {
  const out: { da: number; a: number; cosa: string }[] = [];
  for (let n = min; n <= max; n++) {
    const cosa = dice(n),
      ultima = out.at(-1);
    if (ultima?.cosa === cosa) ultima.a = n;
    else out.push({ da: n, a: n, cosa });
  }
  const nome = (x: { da: number; a: number }, i: number) =>
    i === 0 && out.length > 1 ? `${x.a} o meno` : i === out.length - 1 ? `${x.da} o più` : `${x.da}–${x.a}`;
  return `<table>${out.map((x, i) => `<tr><th>${nome(x, i)}</th><td>${esc(x.cosa)}</td></tr>`).join("")}</table>`;
}
const TIRI = `<div class="t"><div><h3>Reazione, 2d6</h3>${fasce(2, 12, reazione)}<p>Da −2 se ostile a +2 se alleato.</p></div>
<div><h3>Morale, 2d6</h3><p>Al primo caduto e quando sono dimezzati: oltre il valore, cedono.</p>
<h3>Teoria, 2d6</h3>${fasce(2, 12, teoria)}<p>Più gli indizi trovati, meno la complessità.</p></div></div>`;

export function riepilogo(r: Riepilogo): string {
  const corpo = [
    sezione("Si comincia così", r.apertura && html(senzaLink(r.apertura), () => null)),
    sezione("Scene", daSpuntare(r.scene)),
    sezione("Segreti da rivelare", daSpuntare(r.segreti)),
    sezione("Indizi", indizi(r.indizi)),
    sezione("Missioni attive", r.missioni.map((m) => `<h3>${t(m.nome)}</h3>${daSpuntare(m.righe)}`).join("")),
    sezione("Che cosa si muove", elenco(r.muove.map((m) => `<b>${t(m.nome)}</b> ${t(m.cosa)}`))),
    sezione("Scontri pronti", elenco(r.scontri.map((s) => `<b>${t(s.nome)}</b> ${t(s.chi)}`))),
    sezione("Luoghi", r.luoghi.map(persona).join("")),
    sezione("In scena", r.inScena.map(persona).join("")),
    sezione("Il gruppo", r.gruppo.map(persona).join("")),
    sezione("Tiri utili", TIRI),
  ].join("\n");
  return foglio(r.titolo, [r.mondo, r.quando], corpo);
}

/** Un'avventura intera: si legge una volta per prepararsi, e si tiene davanti giocando. */
export type Copione = {
  titolo: string;
  mondo: string;
  premessa: string;
  /** Come comincia, che cosa c'è in gioco, che cosa c'è sotto. */
  trama: [string, string][];
  scene: { titolo: string; righe: [string, string][] }[];
  domande: string[];
  missioni: { nome: string; che: string; righe: [string, string][]; daFare: string[] }[];
  indizi: Riepilogo["indizi"];
  segreti: { nome: string; dice: string }[];
  contro: Persona[];
  altri: Persona[];
  luoghi: (Persona & { stanze: { nome: string; righe: [string, string][] }[] })[];
  scontri: Riepilogo["scontri"];
  finali: string[];
};
export function copione(c: Copione): string {
  const coppie = (rr: [string, string][]) => rr.map(([k, v]) => `<p><b>${t(k)}.</b> ${t(v)}</p>`).join("");
  const corpo = [
    sezione("La storia", (c.premessa && `<p><em>${t(c.premessa)}</em></p>`) + coppie(c.trama)),
    sezione("Scene", c.scene.map((s) => `<article><h3>☐ ${t(s.titolo)}</h3>${coppie(s.righe)}</article>`).join("")),
    sezione(
      "Missioni",
      c.missioni
        .map(
          (m) =>
            `<article><h3>${t(m.nome)} <small>${t(m.che)}</small></h3>${coppie(m.righe)}${daSpuntare(m.daFare)}</article>`,
        )
        .join(""),
    ),
    sezione("Chi si oppone", c.contro.map(persona).join("")),
    sezione(
      "Luoghi",
      c.luoghi
        .map(
          (l) =>
            persona(l) +
            (l.stanze.length
              ? `<ol>${l.stanze.map((s) => `<li><b>${t(s.nome)}</b>${coppie(s.righe)}</li>`).join("")}</ol>`
              : ""),
        )
        .join(""),
    ),
    sezione("Scontri", elenco(c.scontri.map((s) => `<b>${t(s.nome)}</b> ${t(s.chi)}`))),
    sezione("Indizi", indizi(c.indizi)),
    sezione(
      "Segreti",
      c.segreti.length
        ? `<ul class="q">${c.segreti.map((s) => `<li><b>${t(s.nome)}</b> ${t(s.dice)}</li>`).join("")}</ul>`
        : "",
    ),
    sezione("Altri personaggi", c.altri.map(persona).join("")),
    sezione("Domande aperte", daSpuntare(c.domande)),
    sezione("Come può finire", daSpuntare(c.finali)),
  ].join("\n");
  return foglio(c.titolo, [c.mondo, "Avventura"], corpo);
}

const indizi = (ii: Riepilogo["indizi"]) =>
  ii.length
    ? `<ul class="q">${ii
        .map(
          (i) => `<li><b>${t(i.nome)}</b> ${t([i.dice, i.dove && `Dove: ${i.dove}`].filter(Boolean).join(". "))}</li>`,
        )
        .join("")}</ul>`
    : "";

function foglio(titolo: string, sotto: string[], corpo: string): string {
  return `<!DOCTYPE html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(titolo)}, per il master</title>
<style>@page{size:A4;margin:14mm}*{box-sizing:border-box}body{margin:0 auto;max-width:190mm;padding:1rem;color:#1d1a16;background:#fff;font:11pt/1.4 Georgia,"Iowan Old Style",serif}h1{font-size:20pt;margin:0}header{border-bottom:2px solid;margin-bottom:1rem;padding-bottom:.4rem}header p{margin:.2rem 0;color:#5a5348}main{columns:2;column-gap:9mm}section{margin-bottom:1rem}h2{font-size:13pt;margin:0 0 .3rem;border-bottom:1px solid #b9b0a0;break-after:avoid}h3{font-size:11pt;margin:.5rem 0 .2rem;break-after:avoid}h3 small{font-weight:normal;color:#5a5348}p,ul,dl{margin:.2rem 0}ul,ol{padding-left:1.1rem}li,article,tr{break-inside:avoid}article{margin-bottom:.6rem}.q{list-style:none;padding:0}.q li{padding-left:1.4rem;text-indent:-1.4rem}.q li::before{content:"";display:inline-block;width:.75em;height:.75em;margin-right:.6rem;border:1px solid;vertical-align:-.05em}dl div{display:flex;gap:.5rem}dt{flex:0 0 6.5rem;color:#5a5348}dd{margin:0}table{border-collapse:collapse}article th,article td{padding:0 .35rem;border:1px solid #b9b0a0;font-size:9.5pt;text-align:center}.t th{text-align:left;padding-right:.7rem;font-weight:normal;white-space:nowrap;vertical-align:top}.n{margin-top:1rem}.n div{border-bottom:1px solid #b9b0a0;height:8mm}button{font:inherit;padding:.3rem .8rem}@media print{body{padding:0}button{display:none}}@media(max-width:600px){main{columns:1}}</style></head>
<body><header><h1>${esc(titolo)}</h1><p>${t(sotto.filter(Boolean).join(" · "))} · <b>Riservato al master</b></p><button onclick="print()">Stampa</button></header>
<main>${corpo}</main>
<div class="n"><h2>Appunti</h2>${"<div></div>".repeat(8)}</div></body></html>
`;
}
