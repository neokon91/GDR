// SITO DEI GIOCATORI: una pagina HTML sola, da mandare o pubblicare. Puro: nessuna lettura qui dentro.
// Regola: si pubblica solo ciò che il DM ha svelato. Una nota entra se ha `svelata: true`; del suo
// testo entra solo la sezione «Per i giocatori»; i campi segreti e i legami non svelabili mai.
import { STILE_FOGLIO } from "./foglio";
import { carta, STILE_CARTA, type Carta } from "./carta";
import { nomeFile, senzaLink } from "./modello";

export type Pagina = {
  id: string;
  nome: string;
  tipo: string;
  gruppo: string;
  testo: string;
  fatti: [string, string][];
  legami: [string, string[]][];
  immagine: string;
  /** Di una sessione: quale, e che giorno era nel mondo. */
  sessione?: { numero: number; quando: string };
  /** La pianta di una città, disegnata. */
  pianta?: string;
  mappa?: Carta;
  /** Gli esagoni che hanno esplorato, già disegnati. */
  esagoni?: string;
  /** Un documento: al posto del testo c'è il suo foglio. */
  foglio?: string;
  /** Di un personaggio che non è dei giocatori: come si presenta in una riga. */
  presenta?: string;
  /** Di una sessione: quello che hanno scritto i giocatori, se chi conduce lo pubblica. */
  diario?: string;
  /** L'immagine è uno stemma: si vede intera anche piccola. */
  stemma?: boolean;
};
/** Un momento della storia che i giocatori conoscono: un evento, una nascita, o l'inizio di un'epoca. */
export type Momento = { id: string; nome: string; quando: string; cosa: string; frase: string; epoca: boolean };
const STILE_STORIA = `#storia ol{list-style:none;margin:0;padding:0 0 0 1rem;border-left:2px solid var(--b)}#storia li{position:relative;margin:0 0 1.1rem}#storia li::before{content:"";position:absolute;left:calc(-1rem - 6px);top:.6rem;width:10px;height:10px;border-radius:50%;background:var(--f);border:2px solid var(--a)}#storia .e{margin-top:1.8rem;font-size:1.25rem}#storia .e::before{background:var(--a);top:.75rem}#storia p{margin:0}`;
/** La storia del mondo, dal momento più lontano. */
const storiaHtml = (mm: Momento[], trova: (link: string) => string | null): string =>
  `<article id="storia"><p class="t">Cronologia</p><h2>Storia del mondo</h2><ol>${mm
    .map(
      (m) =>
        `<li${m.epoca ? ' class="e"' : ""}><p class="t">${esc(m.quando)}${m.cosa ? `, ${esc(m.cosa)}` : ""}</p><a href="#${ancora(m.id)}">${esc(m.nome)}</a>${m.frase ? `<p>${inLinea(m.frase, trova)}</p>` : ""}</li>`,
    )
    .join("")}</ol><a class="su" href="#indice">Torna all'indice</a></article>`;

/** Come si presenta il sito. Ognuno segue il chiaro e lo scuro di chi legge, tranne «Notte». */
export const ASPETTI: Record<string, { nome: string; colori: string; carattere: string }> = {
  pergamena: {
    nome: "Pergamena",
    colori:
      "color-scheme:light dark;--f:light-dark(#fbf8f2,#1c1a17);--i:light-dark(#26211a,#ece6da);--m:light-dark(#6a6052,#a89f90);--a:light-dark(#7a2f1d,#f0a184);--b:light-dark(#ddd4c4,#3d3831)",
    carattere: 'Georgia,"Iowan Old Style",serif',
  },
  notte: {
    nome: "Notte",
    colori: "color-scheme:dark;--f:#10151d;--i:#e3e8ef;--m:#93a0b2;--a:#8fc3ea;--b:#2a3442",
    carattere: 'Georgia,"Iowan Old Style",serif',
  },
  semplice: {
    nome: "Semplice",
    colori:
      "color-scheme:light dark;--f:light-dark(#fff,#17181a);--i:light-dark(#1d1f23,#e8e9eb);--m:light-dark(#62666d,#9b9fa6);--a:light-dark(#1f5fa8,#8ab8ee);--b:light-dark(#dfe1e5,#34373c)",
    carattere: "system-ui,sans-serif",
  },
  bosco: {
    nome: "Bosco",
    colori:
      "color-scheme:light dark;--f:light-dark(#fafbf5,#151c17);--i:light-dark(#1f2a1c,#e0ebe0);--m:light-dark(#4d5b43,#a5b8a8);--a:light-dark(#2f6b3a,#86cf93);--b:light-dark(#cbd5bb,#33433a)",
    carattere: 'Georgia,"Iowan Old Style",serif',
  },
  abisso: {
    nome: "Abisso",
    colori:
      "color-scheme:light dark;--f:light-dark(#f8fbfd,#0d1524);--i:light-dark(#122633,#e3eaf6);--m:light-dark(#455d6b,#a3b4ce);--a:light-dark(#0b6a80,#e6c36a);--b:light-dark(#c3d4de,#2a3a55)",
    carattere: 'Georgia,"Iowan Old Style",serif',
  },
  brace: {
    nome: "Brace",
    colori:
      "color-scheme:light dark;--f:light-dark(#fdf9f6,#1a1614);--i:light-dark(#2b1d17,#f0e6df);--m:light-dark(#665148,#bfaea3);--a:light-dark(#b0400f,#ff9a5c);--b:light-dark(#dfcdc2,#40352f)",
    carattere: "system-ui,sans-serif",
  },
};
/** Oltre questo numero di pagine i gruppi lunghi dell'indice partono chiusi: su un telefono si vedono tutti i titoli. */
const INDICE_CORTO = 40,
  GRUPPO_CORTO = 12;
export const TITOLO_SEZIONE = "Per i giocatori";

/** Come si può intitolare quello che legge un giocatore solo: «Per Ysolde», o col nome intero. */
export const titoliDi = (nome: string): string[] =>
  [...new Set([nome, nome.split(" ")[0]!])].map((x) => `per ${x.trim().toLowerCase()}`);
/**
 * Il testo della sezione «Per i giocatori», fino al prossimo titolo dello stesso livello o al prossimo blocco. `titoli`:
 * altre sezioni al suo posto. `tranne`: quelle che, anche lì dentro, sono di qualcun altro.
 */
export function perIGiocatori(
  nota: string,
  titoli: string[] = [TITOLO_SEZIONE.toLowerCase()],
  tranne: string[] = [],
): string {
  const righe = nota.replace(/^---\n[\s\S]*?\n---\n/, "").split("\n"),
    out: string[] = [];
  let livello = 0,
    saltata = 0,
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
    if (t && saltata && t[1]!.length <= saltata) saltata = 0;
    if (t && tranne.includes(t[2]!.toLowerCase())) saltata ||= t[1]!.length;
    if (t && livello && t[1]!.length <= livello) livello = 0;
    if (t && !livello && titoli.includes(t[2]!.toLowerCase())) {
      livello = t[1]!.length;
      continue;
    }
    if (livello && !saltata) out.push(r);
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
export const ancora = (id: string) =>
  `p-${Array.from(id)
    .map((c) => (/[a-z0-9]/i.test(c) ? c.toLowerCase() : c.codePointAt(0)!.toString(36)))
    .join("")}`;

/** `trova` dice la pagina di un link, o null se la nota non è svelata: allora resta solo il testo. */
function inLinea(s: string, trova: (link: string) => string | null): string {
  const pezzi: string[] = [],
    tieni = (h: string) => `\uE000${pezzi.push(h) - 1}\uE000`;
  let t = s
    .replace(/\uE000/g, "")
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
    .replace(/(^|[^\w*])\*(?!\s)(.+?)\*(?!\w)/g, "$1<em>$2</em>")
    .replace(/(^|\W)_(?!\s)(.+?)_(?!\w)/g, "$1<em>$2</em>");
  return t.replace(/\uE000(\d+)\uE000/g, (_, i: string) => pezzi[Number(i)]!);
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

/** Una missione in bacheca: disponibile, o già accettata. */
export type Avviso = { id: string; nome: string; testo: string; attiva: boolean; dettagli: string[] };
const bachecaHtml = (tutti: Avviso[]): string => {
  const parte = (titolo: string, aa: Avviso[]) =>
    aa.length
      ? `<h3>${titolo}</h3><ul>${aa.map((a) => `<li><a href="#${ancora(a.id)}">${esc(a.nome)}</a>${a.testo ? ` ${esc(senzaLink(a.testo))}` : ""}${a.dettagli.length ? ` <small class="t">${esc(a.dettagli.map(senzaLink).join(" · "))}</small>` : ""}</li>`).join("")}</ul>`
      : "";
  return tutti.length
    ? `<section class="u"><h2>Bacheca delle missioni</h2>${parte(
        "Disponibili",
        tutti.filter((a) => !a.attiva),
      )}${parte(
        "In corso",
        tutti.filter((a) => a.attiva),
      )}</section>`
    : "";
};
/** «[[Ilda Moro|la Rossa]]»: se la Rossa è un suo soprannome, il collegamento direbbe chi è. Resta la parola. */
export const senzaIdentita = (t: string, soprannomi: (link: string) => string[]): string =>
  t.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, (tutto, link: string, detto: string) =>
    soprannomi(link).some((x) => x.trim().toLowerCase() === detto.trim().toLowerCase()) ? detto : tutto,
  );
/** I personaggi nominati nelle sessioni pubblicate, da quelli visti per ultimi: è quello che si dimentica prima. */
export function incontrati(
  sessioni: Pagina[],
  pagine: Pagina[],
  trova: (link: string, da: string) => string | null,
): { chi: Pagina; dove: Pagina }[] {
  const per = new Map(pagine.filter((p) => p.presenta !== undefined).map((p) => [p.id, p])),
    out = new Map<string, { chi: Pagina; dove: Pagina }>();
  for (const dove of sessioni)
    for (const [, l] of dove.testo.matchAll(/\[\[([^\]|]+)[^\]]*\]\]/g)) {
      const chi = per.get(trova(l!, dove.id) ?? "");
      if (chi && !out.has(chi.id)) out.set(chi.id, { chi, dove });
    }
  return [...out.values()];
}
const IN_VISTA = 8;
const incontratiHtml = (tutti: { chi: Pagina; dove: Pagina }[]): string => {
  if (!tutti.length) return "";
  const riga = ({ chi, dove }: (typeof tutti)[number]) =>
      `<li><a href="#${ancora(chi.id)}">${esc(chi.nome)}</a>${chi.presenta ? ` ${esc(chi.presenta)}` : ""} <small class="t">${esc(dove.nome)}</small></li>`,
    elenco = (x: typeof tutti) => `<ul>${x.map(riga).join("")}</ul>`,
    altri = tutti.slice(IN_VISTA);
  return `<section class="u"><h2>Personaggi incontrati</h2>${elenco(tutti.slice(0, IN_VISTA))}${altri.length ? `<details><summary>Precedenti (${altri.length})</summary>${elenco(altri)}</details>` : ""}</section>`;
};

export function sito(
  mondo: string,
  pagine: Pagina[],
  trova: (link: string, da: string) => string | null,
  {
    aspetto = "pergamena",
    premessa = "",
    mondoId = "",
    caratteri = "",
    storia = [] as Momento[],
    bacheca = [] as Avviso[],
    /** Quello che sta davanti a tutto: la scheda, nella pagina di un giocatore solo. */
    prima = null as { titolo: string; html: string; stile: string; script: string } | null,
  } = {},
): string {
  const { colori, carattere } = ASPETTI[aspetto] ?? ASPETTI.pergamena!;
  // Chi torna sul sito cerca l'ultima serata: sta in cima, e le sessioni vanno dalla più recente.
  const sessioni = pagine
    .filter((p) => p.sessione)
    .sort((a, b) => b.sessione!.numero - a.sessione!.numero || b.nome.localeCompare(a.nome, "it", { numeric: true }));
  const diari = sessioni.filter((p) => p.diario);
  const ultima = sessioni.find((p) => p.testo.trim());
  const diGruppo = (g: string) => [
    ...sessioni.filter((p) => p.gruppo === g),
    ...pagine.filter((p) => p.gruppo === g && !p.sessione),
  ];
  const mondoSuo = pagine.find((p) => p.id === mondoId && p.mappa);
  const quando = (p: Pagina) => (p.sessione?.quando ? `, ${p.sessione.quando}` : "");
  const gruppi = [...new Set(pagine.map((p) => p.gruppo))];
  const vuota = (p: Pagina) =>
    !(p.foglio || p.testo.trim() || p.diario || p.immagine || p.pianta || p.mappa || p.esagoni) &&
    !p.fatti.length &&
    !p.legami.length;
  const pagina = (p: Pagina) => {
    const t = (l: string) => trova(l, p.id);
    return `<article id="${ancora(p.id)}" data-n="${esc(p.nome.toLowerCase())}"><p class="t">${esc(p.tipo + quando(p))}</p><h2>${esc(p.nome)}</h2>${p.immagine ? `<img${p.stemma ? ' class="stemma"' : ""} src="${esc(p.immagine)}" alt="${esc(p.nome)}" loading="lazy">` : ""}${p.pianta ? `<img src="${esc(p.pianta)}" alt="Pianta di ${esc(p.nome)}" loading="lazy">` : ""}${p.mappa ? `<div class="mappa">${carta(p.mappa, `Mappa di ${p.nome}`)}</div>` : ""}${p.esagoni ? `<div class="mappa">${p.esagoni}</div>` : ""}${p.fatti.length ? `<dl>${p.fatti.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${inLinea(v, t)}</dd></div>`).join("")}</dl>` : ""}
${p.foglio ?? html(p.testo, t)}${vuota(p) ? `<p class="t">Non ci sono ancora informazioni.</p>` : ""}${p.diario ? `<h3>Diario dei giocatori</h3>${html(p.diario, t)}` : ""}${p.legami.length ? `<dl class="l">${p.legami.map(([k, ids]) => `<div><dt>${esc(k)}</dt><dd>${ids.map((id) => `<a href="#${ancora(id)}">${esc(pagine.find((x) => x.id === id)?.nome ?? "")}</a>`).join(", ")}</dd></div>`).join("")}</dl>` : ""}<a class="su" href="#indice">Torna all'indice</a></article>`;
  };
  return `<!DOCTYPE html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(prima?.titolo ?? mondo)}</title>
<style>:root{${colori}}*{box-sizing:border-box}body{margin:0 auto;max-width:46rem;padding:1.5rem 1.1rem 4rem;background:var(--f);color:var(--i);font:1.06rem/1.6 ${carattere}}h1,h2,h3{line-height:1.15;margin:.2em 0 .5em}h1{font-size:2.3rem}h2{font-size:1.8rem}a{color:var(--a)}img{max-width:100%;border-radius:6px}input{width:100%;font:inherit;padding:.6rem .8rem;border:1px solid var(--b);border-radius:6px;background:transparent;color:inherit}nav ul{list-style:none;margin:.2rem 0 1rem;padding:0;columns:14rem}nav li{break-inside:avoid}nav a{display:flex;gap:.6rem;align-items:center;min-height:2.6rem}nav summary{padding:.5rem 0;border-bottom:1px solid var(--b);font-size:1.17em;font-weight:700;cursor:pointer}nav summary small{color:var(--m);font-weight:400}nav a img{width:1.9rem;height:1.9rem;object-fit:cover;object-position:top;border-radius:4px}article>img{max-height:70vh}nav img.stemma{object-fit:contain}.mappa{cursor:zoom-in;margin:0 0 1.2rem}.mappa.g{position:fixed;inset:0;z-index:3;display:grid;place-items:safe center;margin:0;overflow:auto;cursor:zoom-out;background:var(--f)}.mappa .esagoni{display:block;width:100%;height:auto;border-radius:6px;background:#f4eedd}.mappa.g .esagoni{max-height:100vh}.mappa.g .carta{width:min(100vw,calc(100vh*var(--r)))}@media (orientation:portrait){.mappa.g .carta{width:max(100vw,calc(100vh*var(--r)))}.mappa.g .esagoni{width:auto;max-width:none;height:100vh;max-height:none}}${STILE_CARTA}${storia.length > 1 ? STILE_STORIA : ""}${pagine.some((p) => p.foglio) ? caratteri + STILE_FOGLIO : ""}.p{font-size:1.2rem;margin-top:0}.u{margin:1.5rem 0 2rem;padding:1rem 1.2rem;border:1px solid var(--b);border-radius:6px}.u h2{font-size:1.4rem}.u>:last-child{margin-bottom:0}article{border-top:1px solid var(--b);margin-top:2.5rem;padding-top:1.5rem;overflow-wrap:anywhere}.t,dt,.su{color:var(--m);font-size:.95rem;margin:0}table{border-collapse:collapse}th,td{padding:.15rem .5rem;border:1px solid var(--b)}dl div{display:flex;gap:.8rem;margin:.2rem 0}dt{flex:0 0 8rem}dd{margin:0}blockquote{margin:1rem 0;padding-left:1rem;border-left:2px solid var(--b)}.js article:not(.v){display:none}.js article{border:0;margin-top:0;padding-top:.5rem}.su{display:inline-flex;align-items:center;min-height:2.75rem}.barra{display:none}.js .nota .barra{display:block;position:sticky;top:0;z-index:2;margin:-1.5rem -1.1rem 0;padding:0 1.1rem;background:var(--f);border-bottom:1px solid var(--b)}.js .nota article .su{display:none}.js .nota nav,.js .nota .u,.js .nota header,.js .nota .s,.js .nota .c{display:none}${prima?.stile ?? ""}</style></head>
<body><main id="indice">${pagine.length ? `<div class="barra"><a class="su" href="#indice">‹ Indice</a></div>` : ""}${prima?.html ?? ""}${prima && !pagine.length ? "<header hidden>" : "<header>"}<h1>${esc(mondo)}</h1>${premessa ? `<p class="p">${esc(premessa)}</p>` : ""}${mondoSuo ? `<div class="c" data-di="${ancora(mondoSuo.id)}"></div>` : ""}${pagine.length ? `<input type="search" id="cerca" aria-label="Cerca" placeholder="Cerca un nome o una parola">` : "<p>Ancora niente da scoprire.</p>"}</header>
${ultima ? `<section class="u"><p class="t">L'ultima volta${esc(quando(ultima))}</p><h2><a href="#${ancora(ultima.id)}">${esc(ultima.nome)}</a></h2>${html(ultima.testo, (l) => trova(l, ultima.id))}</section>` : ""}${bachecaHtml(bacheca)}${incontratiHtml(incontrati(sessioni, pagine, trova))}${storia.length > 1 ? `<p class="s"><a href="#storia">Storia del mondo</a></p>` : ""}${diari.length ? `<p class="s"><a href="#diario">Diario dei giocatori</a></p>` : ""}<nav>${gruppi
    .map(
      (g) =>
        `<section><details${pagine.length <= INDICE_CORTO || diGruppo(g).length <= GRUPPO_CORTO ? " open" : ""}><summary>${esc(g)} <small>${diGruppo(g).length}</small></summary><ul>${diGruppo(
          g,
        )
          .map((p) => `<li data-n="${esc(p.nome.toLowerCase())}"><a href="#${ancora(p.id)}">${esc(p.nome)}</a></li>`)
          .join("")}</ul></details></section>`,
    )
    .join("")}</nav>
${pagine.map(pagina).join("\n")}${storia.length > 1 ? storiaHtml(storia, (l) => trova(l, "")) : ""}${diari.length ? `<article id="diario"><h2>Diario dei giocatori</h2>${diari.map((p) => `<h3><a href="#${ancora(p.id)}">${esc(p.nome)}</a></h3>${html(p.diario!, (l) => trova(l, p.id))}`).join("")}<a class="su" href="#indice">Torna all'indice</a></article>` : ""}</main>
<script>{const d=document,m=d.getElementById("indice"),c=d.getElementById("cerca");d.documentElement.classList.add("js");history.scrollRestoration="manual";const testi={};d.querySelectorAll("nav a").forEach(a=>{const i=d.querySelector(a.hash+">img");if(i&&i.alt===a.textContent){const m=new Image;m.src=i.src;m.alt="";m.className=i.className;a.prepend(m)}});const k=d.querySelector(".c");k&&k.append(d.querySelector("#"+k.dataset.di+">.mappa").cloneNode(true));d.querySelectorAll(".mappa").forEach(i=>i.onclick=e=>{const a=e.target.closest("a");a?i.classList.remove("g"):i.classList.toggle("g")&&i.scrollTo((i.scrollWidth-i.clientWidth)/2,0)});addEventListener("keydown",e=>{e.key==="Escape"&&d.querySelector(".mappa.g")?.classList.remove("g")});let y=0,era=null;const v=()=>{let h=d.getElementById(location.hash.slice(1));if(!h||h===m)h=null;d.querySelectorAll("article").forEach(a=>a.classList.toggle("v",a===h));if(h&&!era)y=scrollY;m.classList.toggle("nota",!!h);scrollTo(0,h?0:y);era=h};addEventListener("hashchange",v);v();c&&c.addEventListener("input",()=>{const q=c.value.trim().toLowerCase();const dice=l=>l.dataset.n.includes(q)||(q.length>2&&(testi[l.dataset.n]??=(d.querySelector(l.firstChild.hash)?.textContent||"").toLowerCase()).includes(q));d.querySelectorAll("nav li").forEach(l=>l.hidden=!dice(l));d.querySelectorAll("nav section").forEach(s=>{const x=s.firstChild;s.hidden=![...s.querySelectorAll("li")].some(l=>!l.hidden);x.dataset.o??=x.open?1:"";x.open=q?true:!!x.dataset.o})})}${prima?.script ?? ""}</script></body></html>
`;
}
export const nomeSito = (mondo: string) => `${nomeFile(mondo) || "Mondo"} - sito dei giocatori.html`;

/** Un brano come può stare nella sezione: i titoli la chiuderebbero, e diventano righe in grassetto. */
const senzaTitoli = (t: string): string =>
  t
    .trim()
    .replace(/^#{1,6}\s+(.+?)\s*#*$/gm, "**$1**")
    .replace(/\n{3,}/g, "\n\n");
/**
 * Aggiunge un brano alla sezione «Per i giocatori», creandola se manca. Va prima dei suoi sottotitoli: sotto «Per Ysolde»
 * lo leggerebbe solo lei. Torna null se c'è già, o se contiene un blocco, che nella sezione non può stare.
 */
export function perTutti(nota: string, brano: string): string | null {
  const b = senzaTitoli(brano);
  if (!b || /^\s*(`{3,}|~{3,})/m.test(b) || perIGiocatori(nota).includes(b)) return null;
  const righe = nota.split("\n"),
    i = righe.findIndex((r) => new RegExp(`^#{1,6}\\s+${TITOLO_SEZIONE}\\s*#*\\s*$`, "i").test(r));
  if (i < 0) {
    const k = nota.lastIndexOf("```gdr-legami"),
      sezione = `## ${TITOLO_SEZIONE}\n\n${b}\n`;
    return k < 0 ? `${nota.trimEnd()}\n\n${sezione}` : `${nota.slice(0, k).trimEnd()}\n\n${sezione}\n${nota.slice(k)}`;
  }
  const dopo = righe.slice(i + 1).findIndex((r) => /^(#{1,6}\s|\s*(`{3,}|~{3,}))/.test(r)),
    fine = dopo < 0 ? righe.length : i + 1 + dopo,
    prima = righe.slice(0, fine).join("\n").trimEnd(),
    resto = righe.slice(fine).join("\n");
  return `${prima}\n\n${b}\n${resto ? `\n${resto}` : ""}`;
}
