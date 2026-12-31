/** @file Ricerca nel testo delle note e riconoscimento dei nomi citati senza collegamento. */
import { piano } from "./catalogo";

/** Testo con spazi al posto di proprietà, blocchi di codice e collegamenti. Le posizioni sono conservate. */
const prosa = (t: string): string =>
  t.replace(
    /^---\n[\s\S]*?\n---(?=\n|$)|^```[\s\S]*?^```|`[^`\n]*`|!?\[\[[^\]\n]*\]\]|\[[^\]\n]*\]\([^)\n]*\)/gm,
    (x) => x.replace(/[^\n]/g, " "),
  );
/** Riga leggibile, priva di chiavi, collegamenti e segni di elenco. */
const pulita = (r: string): string =>
  r
    .replace(/^\s*(- )?([a-z][a-z0-9_]*: )?/, "")
    .replace(/!?\[\[([^\]|]*\|)?([^\]]*)\]\]/g, "$2")
    .replace(/^[#>*\s"']+|["'\s]+$/g, "");

const LARGO = 60;
/** Riga che contiene le parole cercate, se tutte presenti nella nota; altrimenti `null`. */
export function estratto(t: string, q: string): string | null {
  const parole = piano(q).split(/\s+/).filter(Boolean);
  if (!parole.length) return null;
  const righe = t
    .split("\n")
    // Esclude tipo, delimitatori e righe composte da soli collegamenti.
    .filter((r) => !/^(```|---|tipo: |genere: )/.test(r) && !/^\s*-?\s*"?\[\[[^\]]*\]\]"?\s*$/.test(r))
    .map(pulita)
    .filter(Boolean);
  const tutto = piano(righe.join("\n"));
  if (!parole.every((p) => tutto.includes(p))) return null;
  const conta = (r: string) => parole.filter((p) => piano(r).includes(p)).length;
  const riga = righe.reduce((a, b) => (conta(b) > conta(a) ? b : a));
  const i = Math.max(0, Math.min(...parole.map((p) => piano(riga).indexOf(p)).filter((x) => x >= 0)));
  const da = i <= LARGO ? 0 : riga.indexOf(" ", i - LARGO) + 1,
    a = da + LARGO * 3;
  return (da ? "… " : "") + riga.slice(da, a).trim() + (a < riga.length ? " …" : "");
}

/** Lunghezza minima di un nome riconoscibile. */
const CORTO = 3;
/** Gruppi: testo che precede il nome, nome. */
const cerca = (nome: string): RegExp => {
  const fuga = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const [prima = "", ...resto] = [...nome];
  // I nomi di più parole sono riconosciuti anche con iniziale minuscola: «il mulino secco».
  const inizio = nome.includes(" ") ? `[${prima.toLowerCase()}${prima.toUpperCase()}]` : fuga(prima);
  return new RegExp(
    `(^|[^\\p{L}\\p{N}])(${/\p{L}/u.test(prima) ? inizio : fuga(prima)}${fuga(resto.join(""))})(?![\\p{L}\\p{N}])`,
    "u",
  );
};
/** Nomi presenti nel testo senza collegamento, con priorità ai più lunghi. */
export function nominati(t: string, nomi: string[]): string[] {
  let resta = prosa(t);
  const basso = resta.toLowerCase();
  const out: string[] = [];
  for (const nome of [...new Set(nomi)].sort((a, b) => b.length - a.length)) {
    if (nome.length < CORTO || !basso.includes(nome.toLowerCase())) continue;
    const re = cerca(nome);
    if (!re.test(resta)) continue;
    out.push(nome);
    resta = resta.replace(
      new RegExp(re.source, "gu"),
      (x, avanti: string) => avanti + " ".repeat(x.length - avanti.length),
    );
  }
  return out;
}
/** Converte in collegamento la prima occorrenza del nome. */
export function mettiLink(t: string, nome: string, meta: string): string {
  const m = cerca(nome).exec(prosa(t));
  if (!m) return t;
  const da = m.index + m[1]!.length,
    detto = t.slice(da, da + m[2]!.length);
  return t.slice(0, da) + (detto === meta ? `[[${meta}]]` : `[[${meta}|${detto}]]`) + t.slice(da + detto.length);
}
