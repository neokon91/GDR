// SITO DEI GIOCATORI: una pagina HTML sola, da mandare o pubblicare. Puro: nessuna lettura qui dentro.
// Regola: si pubblica solo ciò che il DM ha svelato. Una nota entra se ha `svelata: true`; del suo
// testo entra solo la sezione «Per i giocatori»; i campi segreti e i legami non svelabili mai.
import { nomeFile } from "./modello";

export type Pagina = {
  id: string;
  nome: string;
  tipo: string;
  gruppo: string;
  testo: string;
  fatti: [string, string][];
  legami: [string, string[]][];
  immagine: string;
};
export const TITOLO_SEZIONE = "Per i giocatori";

/** Il testo della sezione «Per i giocatori», fino al prossimo titolo dello stesso livello o al prossimo blocco. */
export function perIGiocatori(nota: string): string {
  const righe = nota.replace(/^---\n[\s\S]*?\n---\n/, "").split("\n"),
    out: string[] = [];
  let livello = 0,
    fence = "";
  for (const r of righe) {
    const f = /^\s*(`{3,}|~{3,})/.exec(r)?.[1];
    if (fence) {
      if (f && f.startsWith(fence) && !r.trim().slice(f.length)) fence = "";
      continue;
    }
    if (f) {
      fence = f;
      if (livello) livello = 0;
      continue;
    }
    const t = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(r);
    if (t && livello && t[1]!.length <= livello) livello = 0;
    if (t && !livello && t[2]!.toLowerCase() === TITOLO_SEZIONE.toLowerCase()) {
      livello = t[1]!.length;
      continue;
    }
    if (livello) out.push(r);
  }
  // I commenti di Obsidian sono appunti del DM; uno non chiuso toglie tutto quello che segue.
  return out
    .join("\n")
    .replace(/%%[\s\S]*?(?:%%|$)/g, "")
    .replace(/<!--[\s\S]*?(?:-->|$)/g, "")
    .trim();
}

/** Le scene proposte dal mondo finiscono con chi c'è dietro, fra parentesi: se non è svelato, i giocatori non lo leggono. */
export const senzaMandanti = (testo: string, svelata: (link: string) => boolean): string =>
  testo.replace(/[ \t]*\(\[\[([^\]|#]+)[^\]]*\]\]\)/g, (tutto, link: string) => (svelata(link.trim()) ? tutto : ""));

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ancora = (id: string) =>
  `p-${Array.from(id)
    .map((c) => (/[a-z0-9]/i.test(c) ? c.toLowerCase() : c.codePointAt(0)!.toString(36)))
    .join("")}`;

/** `trova` dice la pagina di un link, o null se la nota non è svelata: allora resta solo il testo. */
function inLinea(s: string, trova: (link: string) => string | null): string {
  const pezzi: string[] = [],
    tieni = (h: string) => `\u0000${pezzi.push(h) - 1}\u0000`;
  let t = s
    .replace(/\u0000/g, "")
    .replace(/!\[\[[^\]]*\]\]|!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/`([^`]*)`/g, (_, c: string) =>
      tieni(/^dado:/i.test(c) ? esc(c.slice(5).trim()) : `<code>${esc(c)}</code>`),
    )
    .replace(/\[\[([^\]]+)\]\]/g, (_, l: string) => {
      const [d = "", alias] = l.split("|"),
        id = trova(d.split("#")[0]!.trim()),
        nome = esc(alias ?? d.split("/").pop()!.split("#")[0]!);
      return tieni(id ? `<a href="#${ancora(id)}">${nome}</a>` : nome);
    })
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, n: string, u: string) =>
      tieni(`<a href="${esc(u)}" rel="noreferrer">${esc(n)}</a>`),
    );
  t = esc(t)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(?<![\w*])\*(?!\s)(.+?)\*(?!\w)/g, "<em>$1</em>")
    .replace(/(?<!\w)_(?!\s)(.+?)_(?!\w)/g, "<em>$1</em>");
  return t.replace(/\u0000(\d+)\u0000/g, (_, i: string) => pezzi[Number(i)]!);
}
export function html(md: string, trova: (link: string) => string | null): string {
  const out: string[] = [];
  let par: string[] = [],
    elenco = "",
    cita: string[] = [],
    tabella: string[][] = [];
  const chiudi = () => {
    if (par.length) out.push(`<p>${par.map((r) => inLinea(r, trova)).join("<br>")}</p>`);
    if (elenco) out.push(`</${elenco}>`);
    if (cita.length) out.push(`<blockquote>${html(cita.join("\n"), trova)}</blockquote>`);
    if (tabella.length)
      out.push(
        `<table>${tabella
          .map((r, i) => {
            const tag = i ? "td" : "th";
            return `<tr>${r.map((c) => `<${tag}>${inLinea(c.trim(), trova)}</${tag}>`).join("")}</tr>`;
          })
          .join("")}</table>`,
      );
    tabella = [];
    par = [];
    elenco = "";
    cita = [];
  };
  for (const r of md.split("\n")) {
    const q = /^>\s?(.*)$/.exec(r),
      t = /^#{1,6}\s+(.*)$/.exec(r),
      li = /^\s*(?:([-*+])|\d+[.)])\s+(.*)$/.exec(r);
    if (q) {
      if (!cita.length) chiudi();
      cita.push(q[1]!.replace(/^\[![^\]]*\][+-]?\s*/, ""));
      continue;
    }
    if (cita.length) chiudi();
    const celle = /^\s*\|(.*)\|\s*$/.exec(r)?.[1]?.split("|");
    if (celle) {
      if (!tabella.length) chiudi();
      // La riga coi trattini separa le intestazioni: non è una riga.
      if (!celle.every((c) => /^\s*:?-+:?\s*$/.test(c))) tabella.push(celle);
      continue;
    }
    if (tabella.length) chiudi();
    if (!r.trim()) chiudi();
    else if (t) {
      chiudi();
      out.push(`<h3>${inLinea(t[1]!, trova)}</h3>`);
    } else if (li) {
      const tag = li[1] ? "ul" : "ol";
      if (elenco !== tag) {
        chiudi();
        out.push(`<${tag}>`);
        elenco = tag;
      }
      out.push(`<li>${inLinea(li[2]!, trova)}</li>`);
    } else {
      if (elenco) chiudi();
      par.push(r.trim());
    }
  }
  chiudi();
  return out.join("\n");
}

export function sito(mondo: string, pagine: Pagina[], trova: (link: string, da: string) => string | null): string {
  const gruppi = [...new Set(pagine.map((p) => p.gruppo))];
  const pagina = (p: Pagina) => {
    const t = (l: string) => trova(l, p.id);
    return `<article id="${ancora(p.id)}" data-n="${esc(p.nome.toLowerCase())}"><p class="t">${esc(p.tipo)}</p><h2>${esc(p.nome)}</h2>${p.immagine ? `<img src="${esc(p.immagine)}" alt="${esc(p.nome)}" loading="lazy">` : ""}${p.fatti.length ? `<dl>${p.fatti.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${inLinea(v, t)}</dd></div>`).join("")}</dl>` : ""}
${html(p.testo, t)}${p.legami.length ? `<dl class="l">${p.legami.map(([k, ids]) => `<div><dt>${esc(k)}</dt><dd>${ids.map((id) => `<a href="#${ancora(id)}">${esc(pagine.find((x) => x.id === id)?.nome ?? "")}</a>`).join(", ")}</dd></div>`).join("")}</dl>` : ""}<a class="su" href="#indice">Torna all'indice</a></article>`;
  };
  return `<!DOCTYPE html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(mondo)}</title>
<style>:root{color-scheme:light dark;--f:light-dark(#fbf8f2,#1c1a17);--i:light-dark(#26211a,#ece6da);--m:light-dark(#6a6052,#a89f90);--a:light-dark(#7a2f1d,#f0a184);--b:light-dark(#ddd4c4,#3d3831)}*{box-sizing:border-box}body{margin:0 auto;max-width:46rem;padding:1.5rem 1.1rem 4rem;background:var(--f);color:var(--i);font:1.06rem/1.6 Georgia,"Iowan Old Style",serif}h1,h2,h3{line-height:1.15;margin:.2em 0 .5em}h1{font-size:2.3rem}h2{font-size:1.8rem}a{color:var(--a)}img{max-width:100%;border-radius:6px}input{width:100%;font:inherit;padding:.6rem .8rem;border:1px solid var(--b);border-radius:6px;background:transparent;color:inherit}nav ul{list-style:none;padding:0;columns:14rem}nav li{padding:.25rem 0}article{border-top:1px solid var(--b);margin-top:2.5rem;padding-top:1.5rem;overflow-wrap:anywhere}.t,dt,.su{color:var(--m);font-size:.95rem;margin:0}table{border-collapse:collapse}th,td{padding:.15rem .5rem;border:1px solid var(--b)}dl div{display:flex;gap:.8rem;margin:.2rem 0}dt{flex:0 0 8rem}dd{margin:0}blockquote{margin:1rem 0;padding-left:1rem;border-left:2px solid var(--b)}.js article:not(.v){display:none}.js article{border:0;margin-top:0}.js .nota nav,.js .nota header{display:none}</style></head>
<body><main id="indice"><header><h1>${esc(mondo)}</h1>${pagine.length ? `<input type="search" id="cerca" aria-label="Cerca" placeholder="Cerca un nome">` : "<p>Ancora niente da scoprire.</p>"}</header>
<nav>${gruppi
    .map(
      (g) =>
        `<section><h3>${esc(g)}</h3><ul>${pagine
          .filter((p) => p.gruppo === g)
          .map((p) => `<li data-n="${esc(p.nome.toLowerCase())}"><a href="#${ancora(p.id)}">${esc(p.nome)}</a></li>`)
          .join("")}</ul></section>`,
    )
    .join("")}</nav>
${pagine.map(pagina).join("\n")}</main>
<script>{const d=document,m=d.getElementById("indice"),c=d.getElementById("cerca");d.documentElement.classList.add("js");const v=()=>{let h=d.getElementById(location.hash.slice(1));if(!h||h===m)h=null;d.querySelectorAll("article").forEach(a=>a.classList.toggle("v",a===h));m.classList.toggle("nota",!!h);scrollTo(0,0)};addEventListener("hashchange",v);v();c&&c.addEventListener("input",()=>{const q=c.value.trim().toLowerCase();d.querySelectorAll("nav li").forEach(l=>l.hidden=!l.dataset.n.includes(q));d.querySelectorAll("nav section").forEach(s=>s.hidden=![...s.querySelectorAll("li")].some(l=>!l.hidden))})}</script></body></html>
`;
}
export const nomeSito = (mondo: string) => `${nomeFile(mondo) || "Mondo"} - sito dei giocatori.html`;
