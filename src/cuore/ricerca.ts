/** @file Ricerca nel testo delle note e riconoscimento dei nomi citati senza collegamento. */
import { piano } from "./catalogo";

/** Lo stesso testo con spazi al posto di ciò che non è prosa: proprietà, blocchi di codice, link già fatti. Le posizioni restano. */
const prosa = (t: string): string =>
  t.replace(
    /^---\n[\s\S]*?\n---(?=\n|$)|^```[\s\S]*?^```|`[^`\n]*`|!?\[\[[^\]\n]*\]\]|\[[^\]\n]*\]\([^)\n]*\)/gm,
    (x) => x.replace(/[^\n]/g, " "),
  );
/** Una riga da mostrare: senza la chiave della proprietà, i link e i segni di elenco. */
const pulita = (r: string): string =>
  r
    .replace(/^\s*(- )?([a-z][a-z0-9_]*: )?/, "")
    .replace(/!?\[\[([^\]|]*\|)?([^\]]*)\]\]/g, "$2")
    .replace(/^[#>*\s"']+|["'\s]+$/g, "");

const LARGO = 60;
/** Se in questa nota ci sono tutte le parole cercate, la riga in cui stanno; altrimenti null. */
export function estratto(t: string, q: string): string | null {
  const parole = piano(q).split(/\s+/).filter(Boolean);
  if (!parole.length) return null;
  const righe = t
    .split("\n")
    // Il tipo, le recinzioni e le righe che sono solo un link non raccontano niente.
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

/** Un nome di poche lettere si trova dappertutto. */
const CORTO = 3;
/** Il primo gruppo è quello che viene prima del nome, il secondo il nome. */
const cerca = (nome: string): RegExp => {
  const fuga = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const [prima = "", ...resto] = [...nome];
  // «Il mulino secco» in mezzo a una frase è «il mulino secco». Una parola sola invece potrebbe non essere un nome.
  const inizio = nome.includes(" ") ? `[${prima.toLowerCase()}${prima.toUpperCase()}]` : fuga(prima);
  return new RegExp(
    `(^|[^\\p{L}\\p{N}])(${/\p{L}/u.test(prima) ? inizio : fuga(prima)}${fuga(resto.join(""))})(?![\\p{L}\\p{N}])`,
    "u",
  );
};
/** I nomi che compaiono nella prosa senza link, i più lunghi per primi: «Pozzoalto Vecchio» non è «Pozzoalto». */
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
/** La prima volta che il nome compare nella prosa diventa un link; il testo intorno non cambia. */
export function mettiLink(t: string, nome: string, meta: string): string {
  const m = cerca(nome).exec(prosa(t));
  if (!m) return t;
  const da = m.index + m[1]!.length,
    detto = t.slice(da, da + m[2]!.length);
  return t.slice(0, da) + (detto === meta ? `[[${meta}]]` : `[[${meta}|${detto}]]`) + t.slice(da + detto.length);
}
