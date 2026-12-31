// INTEGRITÀ: quello che succede ai file fuori da Obsidian. Due dispositivi cambiano la stessa nota e ne nasce una copia; una
// virgoletta dimenticata rende illeggibili tutte le proprietà. Qui si riconosce che cosa è successo; nessun file si tocca.
import { isMap, isScalar, parseDocument } from "yaml";
import { lista, pieno, type Dati } from "./valori";

/** I nomi che i programmi di sincronizzazione danno alle copie: Syncthing, Obsidian Sync, Dropbox, Nextcloud. */
const COPIE = [
  /^(.+)\.sync-conflict-\d{8}-\d{6}(?:-\w+)?$/i,
  /^(.+?) ?\([^()]*(?:conflicted copy|copia in conflitto|conflitto)[^()]*\)$/i,
];
/** La nota di cui questa è una copia in conflitto, se quella nota c'è ancora. */
export function originaleDi(path: string, esiste: (path: string) => boolean): string {
  const m = /^(.*\/)?([^/]+)\.md$/.exec(path);
  if (!m) return "";
  for (const re of COPIE) {
    const suo = re.exec(m[2]!)?.[1];
    if (!suo) continue;
    const originale = `${m[1] ?? ""}${suo.trim()}.md`;
    return esiste(originale) ? originale : "";
  }
  return "";
}

/** Le proprietà scritte in testa a una nota, e il testo dopo. `null` se non cominciano, o non finiscono. */
export function dividi(nota: string): { proprieta: string; corpo: string } | null {
  const m = /^---\r?\n([\s\S]*?)(?:^|\n)---[ \t]*(?:\r?\n|$)/.exec(nota);
  return m ? { proprieta: m[1]!, corpo: nota.slice(m[0].length) } : null;
}

export type Guasto = { riga: number; motivo: string };
const MOTIVI: Record<string, string> = {
  BLOCK_AS_IMPLICIT_KEY: "un valore contiene i due punti e va scritto fra virgolette",
  DUPLICATE_KEY: "la stessa proprietà è scritta due volte",
  TAB_AS_INDENT: "il rientro usa una tabulazione al posto degli spazi",
  BAD_INDENT: "il rientro non corrisponde alle righe vicine",
  MISSING_CHAR: "manca una virgoletta o una parentesi di chiusura",
  BAD_ALIAS: "un valore comincia con un simbolo riservato e va scritto fra virgolette",
  BAD_SCALAR_START: "un valore comincia con un simbolo riservato e va scritto fra virgolette",
  MULTILINE_IMPLICIT_KEY: "una proprietà va a capo prima dei due punti",
};
/** Perché le proprietà di una nota del mondo non si leggono; `null` se vanno bene o se non è una nota nostra. */
export function guasto(nota: string): Guasto | null {
  if (!/^---\r?\n/.test(nota)) return null;
  const divisa = dividi(nota);
  if (!divisa) {
    // Senza la riga che chiude, tutto il testo sembra una proprietà.
    return /^tipo:/m.test(nota) ? { riga: 1, motivo: "manca la riga «---» che chiude le proprietà" } : null;
  }
  const { proprieta } = divisa;
  if (!/^tipo:/m.test(proprieta) && !nota.includes("```gdr-")) return null;
  const segno = proprieta.split("\n").findIndex((r) => /^(?:<{7}|={7}|>{7})/.test(r));
  if (segno >= 0)
    return { riga: segno + 2, motivo: "contiene due versioni non unite, separate da «<<<<<<<» e «>>>>>>>»" };
  const doc = parseDocument(proprieta);
  const errore = doc.errors[0];
  if (errore)
    return { riga: (errore.linePos?.[0].line ?? 1) + 1, motivo: MOTIVI[errore.code] ?? "la scrittura non è valida" };
  return isMap(doc.contents) ? null : { riga: 2, motivo: "le proprietà non hanno la forma «nome: valore»" };
}

/** Un valore messo fra virgolette. */
const fraVirgolette = (v: string) => JSON.stringify(v.replace(/^["'](?=[^"']*$)/, "").replace(/(^[^"']*)["']$/, "$1"));
/**
 * Le proprietà corrette, quando la correzione è una sola: tabulazioni nei rientri, e un valore da mettere fra virgolette.
 * `null` se non basta: allora decide chi legge.
 */
export function correggi(nota: string): string | null {
  if (!guasto(nota)) return null;
  const divisa = dividi(nota);
  if (!divisa) return null;
  const inizio = nota.length - divisa.corpo.length;
  let righe = divisa.proprieta.replace(/\r/g, "").split("\n");
  const chiude = (rr: string[]) => {
    const nuova = `---\n${rr.join("\n")}\n---\n${nota.slice(inizio)}`;
    return guasto(nuova) ? null : nuova;
  };
  righe = righe.map((r) => r.replace(/^[ \t]+/, (s) => s.replace(/\t/g, "  ")));
  for (let giro = 0; giro < 8; giro++) {
    const fatta = chiude(righe);
    if (fatta) return fatta;
    const g = guasto(`---\n${righe.join("\n")}\n---\n`);
    // Una virgoletta mai chiusa si vede solo in fondo: si cerca dove comincia. Il resto, qui o sulla riga prima.
    const aperta = righe.findIndex((r) => /(?:: |^\s*- )(["'])(?:(?!\1).)*$/.test(r));
    if (aperta >= 0) {
      righe[aperta] = righe[aperta]!.replace(
        /((?:: |^\s*- ))(["'].*)$/,
        (_, k: string, v: string) => k + fraVirgolette(v.trim()),
      );
      continue;
    }
    // L'errore si vede a volte sulla riga dopo quella che lo causa.
    const dove = g
      ? [g.riga - 2, g.riga - 3].find((i) => /^\s*(?:- |[^\s:#-][^:]*: )\S/.test(righe[i] ?? ""))
      : undefined;
    if (dove === undefined) return null;
    const m = /^(\s*(?:- |[^\s:#-][^:]*: ))(.*\S)\s*$/.exec(righe[dove]!)!;
    const nuova = `${m[1]}${fraVirgolette(m[2]!)}`;
    if (nuova === righe[dove]) return null;
    righe[dove] = nuova;
  }
  return null;
}

/** Due versioni non unite, come le lascia git: tiene la prima o la seconda di ogni punto, nelle proprietà e nel testo. */
export const scegliVersione = (nota: string, seconda: boolean): string =>
  nota.replace(/^<{7}[^\n]*\n([\s\S]*?)^={7}[^\n]*\n([\s\S]*?)^>{7}[^\n]*(?:\n|$)/gm, (_, a: string, b: string) =>
    seconda ? b : a,
  );

/** Altre righe in fondo al testo: prima dei legami, che chiudono la nota. */
export function inFondo(nota: string, righe: string[]): string {
  const i = nota.lastIndexOf("\n```gdr-legami"),
    testa = (i < 0 ? nota : nota.slice(0, i)).trimEnd();
  return `${testa}\n\n${righe.join("\n")}\n${i < 0 ? "" : nota.slice(i)}`;
}

/** Le righe del testo che stanno solo nella seconda versione, nell'ordine in cui sono scritte. */
export function soloIn(prima: string, dopo: string): string[] {
  const gia = new Set(prima.split("\n").map((r) => r.trim()));
  return dopo.split("\n").filter((r) => r.trim() && !gia.has(r.trim()));
}
/** Due versioni di una proprietà in una: quello che manca si aggiunge, un elenco li tiene tutti. */
export function unisci(qui: unknown, la: unknown): unknown {
  if (!pieno(qui)) return la;
  if (Array.isArray(qui) && Array.isArray(la)) {
    const gia = new Set(qui.map((x) => JSON.stringify(x)));
    return [...lista(qui), ...lista(la).filter((x) => !gia.has(JSON.stringify(x)))];
  }
  return qui;
}
export const leggiProprieta = (nota: string): Dati => {
  const d = dividi(nota);
  if (!d) return {};
  const doc = parseDocument(d.proprieta);
  return doc.errors.length || !isMap(doc.contents) || isScalar(doc.contents) ? {} : (doc.toJS() as Dati);
};
