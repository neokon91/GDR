// IL LIBRO DEL MONDO: tutto quello che è scritto, impaginato per la stampa o per un PDF. Puro: nessuna lettura qui dentro.
import { ancora, esc, html, type Momento } from "./sito";
import { senzaLink } from "./modello";

export type VoceLibro = {
  id: string;
  nome: string;
  /** Che cos'è: «Luogo, insediamento». */
  sotto: string;
  frase: string;
  testo: string;
  fatti: [string, string][];
  /** Riservato al master; vuoto nel libro per i giocatori. */
  segreti: [string, string][];
  legami: [string, { id: string; nome: string; motivo: string }[]][];
  immagine: string;
  stemma: boolean;
};
export type Capitolo = { nome: string; voci: VoceLibro[] };
export type Libro = {
  mondo: string;
  premessa: string;
  copertina: string;
  sottotitolo: string;
  capitoli: Capitolo[];
  storia: Momento[];
};

/** La prosa di una nota: senza proprietà, blocchi di codice e commenti, che sono appunti di lavoro. */
export function prosa(nota: string): string {
  const out: string[] = [];
  let fence = "";
  for (const r of nota.replace(/^---\n[\s\S]*?\n---\n?/, "").split("\n")) {
    const f = /^\s*(`{3,}|~{3,})/.exec(r)?.[1];
    if (fence) {
      if (f && f.startsWith(fence) && !r.trim().slice(f.length)) fence = "";
      continue;
    }
    if (f) fence = f;
    else out.push(r);
  }
  return out
    .join("\n")
    .replace(/%%[\s\S]*?(?:%%|$)/g, "")
    .replace(/<!--[\s\S]*?(?:-->|$)/g, "")
    .replace(/!\[\[[^\]]*\]\]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Un capitolo di poche voci continua nella pagina di prima. */
const POCHE = 4;
const STILE = `@page{size:A4;margin:20mm 18mm}*{box-sizing:border-box}body{margin:0 auto;max-width:48rem;padding:1.5rem;color:#221c16;background:#fff;font:11pt/1.5 Georgia,"Times New Roman",serif}h1,h2,h3{line-height:1.15;break-after:avoid;text-wrap:balance}a{color:inherit;text-decoration:none}img{max-width:100%}
.copertina{min-height:90vh;display:grid;align-content:center;justify-items:center;gap:1.2rem;text-align:center;break-after:page}.copertina h1{font-size:34pt;margin:0}.copertina img{max-height:55vh;border-radius:4px}.copertina p{margin:0;max-width:30rem;font-size:13pt}.sotto{color:#6d6256;font-size:10pt}
.indice{break-after:page}.indice ul{columns:3 11rem;list-style:none;padding:0;margin:.3rem 0 1.2rem;font-size:10pt}.indice li{break-inside:avoid}.indice h3{margin:.8rem 0 0}
.capitolo{break-before:page}.capitolo.breve{break-before:auto;margin-top:2.5rem}.voce>:is(.sotto,.frase){break-after:avoid}.voce dl div:first-child{break-before:avoid}.capitolo>h2{font-size:24pt;margin:0 0 1.4rem;padding-bottom:.4rem;border-bottom:2px solid #8a7a63}.voce{margin:0 0 1.8rem}.voce>h3{font-size:15pt;margin:0}.voce>.sotto{margin:.1rem 0 .5rem}.voce>.frase{font-style:italic;margin:0 0 .6rem}.voce::after{content:"";display:block;clear:both}.voce>img{float:right;width:38%;max-height:9cm;object-fit:contain;object-position:top;margin:0 0 .6rem 1rem}.voce>img.stemma{width:18%}
.voce :is(h1,h2,h4,h5,h6),.voce div h3{font-size:12pt;margin:.8rem 0 .2rem}dl{margin:.6rem 0;font-size:10pt}dl div{display:flex;gap:.7rem;break-inside:avoid;margin:.12rem 0}dt{flex:0 0 9rem;color:#6d6256}dd{margin:0}.segreti{margin:.7rem 0;padding:.5rem .8rem;border:1px solid #b9ab95;background:#f6f1e7;break-inside:avoid-page;print-color-adjust:exact;-webkit-print-color-adjust:exact}.segreti p{margin:0;font-size:9pt;color:#6d6256}.segreti dl{margin:.2rem 0 0}
table{border-collapse:collapse}th,td{padding:.15rem .5rem;border:1px solid #b9ab95}blockquote{margin:.6rem 0;padding-left:.8rem;border-left:2px solid #b9ab95}.storia ol{list-style:none;padding:0}.storia li{margin:0 0 .5rem;break-inside:avoid}.storia b{display:inline-block;min-width:9rem}
.stampa{position:sticky;top:0;padding:.6rem 0;background:#fff}.stampa button{font:inherit;padding:.4rem 1rem;cursor:pointer}@media print{body{padding:0;max-width:none}.stampa{display:none}}`;

export function libro(
  { mondo, premessa, copertina, sottotitolo, capitoli, storia }: Libro,
  trova: (link: string, da: string) => string | null,
): string {
  const pieni = capitoli.filter((c) => c.voci.length),
    ci = new Set(pieni.flatMap((c) => c.voci.map((v) => v.id)));
  const righe = (ff: [string, string][]) =>
    ff.length
      ? `<dl>${ff.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(senzaLink(v))}</dd></div>`).join("")}</dl>`
      : "";
  const voce = (v: VoceLibro) =>
    `<article class="voce" id="${ancora(v.id)}">${v.immagine ? `<img${v.stemma ? ' class="stemma"' : ""} src="${esc(v.immagine)}" alt="">` : ""}<h3>${esc(v.nome)}</h3><p class="sotto">${esc(v.sotto)}</p>${v.frase ? `<p class="frase">${esc(senzaLink(v.frase))}</p>` : ""}${
      v.testo
        ? `<div>${html(v.testo, (l) => {
            const id = trova(l, v.id);
            return id && ci.has(id) ? id : null;
          })}</div>`
        : ""
    }${righe(v.fatti)}${
      v.legami.length
        ? `<dl>${v.legami.map(([k, nn]) => `<div><dt>${esc(k)}</dt><dd>${nn.map((n) => `${ci.has(n.id) ? `<a href="#${ancora(n.id)}">${esc(n.nome)}</a>` : esc(n.nome)}${n.motivo ? ` (${esc(n.motivo)})` : ""}`).join(", ")}</dd></div>`).join("")}</dl>`
        : ""
    }${v.segreti.length ? `<div class="segreti"><p>Riservato al master</p>${righe(v.segreti)}</div>` : ""}</article>`;
  const indice = pieni
    .map(
      (c) =>
        `<h3>${esc(c.nome)}</h3><ul>${c.voci.map((v) => `<li><a href="#${ancora(v.id)}">${esc(v.nome)}</a></li>`).join("")}</ul>`,
    )
    .join("");
  return `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(mondo)}</title><style>${STILE}</style></head><body>
<div class="stampa"><button onclick="print()">Stampa o salva in PDF</button></div>
<section class="copertina">${copertina ? `<img src="${esc(copertina)}" alt="">` : ""}<h1>${esc(mondo)}</h1>${premessa ? `<p>${esc(senzaLink(premessa))}</p>` : ""}<p class="sotto">${esc(sottotitolo)}</p></section>
<section class="indice"><h2>Indice</h2>${storia.length > 1 ? '<h3><a href="#storia">Cronologia</a></h3>' : ""}${indice}</section>
${storia.length > 1 ? `<section class="capitolo storia" id="storia"><h2>Cronologia</h2><ol>${storia.map((m) => `<li><b>${esc(m.quando)}</b> ${esc(m.nome)}${m.cosa ? `, ${esc(m.cosa)}` : ""}${m.frase ? `. <i>${esc(senzaLink(m.frase))}</i>` : ""}</li>`).join("")}</ol></section>` : ""}
${pieni.map((c) => `<section class="capitolo${c.voci.length < POCHE ? " breve" : ""}"><h2>${esc(c.nome)}</h2>${c.voci.map(voce).join("")}</section>`).join("\n")}
</body></html>`;
}
