// MOTORE: legge e riscrive i blocchi ```gdr-…``` di una nota. Niente Obsidian e niente DOM.
// La nota è la verità: ogni azione cambia solo il blocco che la riguarda; commenti, ordine e
// resto della nota restano come li ha scritti l'utente.
import Handlebars from "handlebars";
import { parseDocument, type Document } from "yaml";

export type Dati = Record<string, unknown>;

/** Il fence si chiude solo con tre apici a inizio riga, da soli: un testo che li contiene non lo spezza. */
const fence = (tipo: string) => new RegExp("^```gdr-" + tipo + "[^\\n]*\\n([\\s\\S]*?)^```[ \\t]*$", "m");

export const oggetto = (v: unknown): Dati => (v && typeof v === "object" && !Array.isArray(v) ? (v as Dati) : {});
export const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : v === undefined || v === null || v === "" ? [] : [v]);
export const testo = (v: unknown): string => (v === undefined || v === null || typeof v === "object" ? "" : String(v)).trim();
/** Un numero scritto dall'utente; undefined se manca o non è un numero (mai uno 0 inventato). */
export const numero = (v: unknown): number | undefined => {
  if (v === undefined || v === null || v === "" || typeof v === "boolean" || typeof v === "object") return undefined;
  const n = Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
};

/** I dati di un blocco. Lancia un errore leggibile se lo YAML è sbagliato. */
export function leggiCorpo(corpo: string): Dati {
  const doc = parseDocument(corpo);
  const primo = doc.errors[0];
  if (primo) throw new Error(primo.message.split("\n")[0]);
  return oggetto(doc.toJS());
}

export function leggiBlocco(nota: string, tipo: string): Dati | null {
  const m = fence(tipo).exec(nota);
  return m ? leggiCorpo(m[1] ?? "") : null;
}

/** Cambia il blocco `tipo` con `fn`. Se manca, o se il suo YAML è rotto, la nota torna identica. */
export function scriviBlocco(nota: string, tipo: string, fn: (doc: Document) => void): string {
  const m = fence(tipo).exec(nota);
  if (!m) return nota;
  const doc = parseDocument(m[1] ?? "");
  if (doc.errors.length) return nota;
  if (doc.contents === null) doc.contents = doc.createNode({}) as never;
  fn(doc);
  const inizio = m.index + m[0].indexOf("\n") + 1;
  const vuoto = Object.keys(oggetto(doc.toJS())).length === 0;
  return nota.slice(0, inizio) + (vuoto ? "" : doc.toString({ lineWidth: 0 })) + nota.slice(inizio + (m[1] ?? "").length);
}

/** Aggiunge una voce a una lista del blocco, creandola se manca o è vuota. */
export function aggiungi(doc: Document, chiave: string, valore: unknown): void {
  if (Array.isArray(oggetto(doc.toJS())[chiave])) doc.addIn([chiave], doc.createNode(valore));
  else doc.set(chiave, doc.createNode([valore]));
}

// --- Modelli Handlebars: producono MARKDOWN, mai HTML né codice ---------------------------------
const hb = Handlebars.create();
const conSegno = (n: number) => (n >= 0 ? `+${n}` : String(n));
/** Un aiutante su numeri: un valore che manca lascia il segnaposto, che `completo` riconosce. */
const MANCA = "\u2014";
const suNumeri = (f: (...n: number[]) => string | number) => (...a: unknown[]) => {
  const n = a.slice(0, -1).map(numero);
  return n.some((x) => x === undefined) ? MANCA : f(...(n as number[]));
};
hb.registerHelper({
  mod: suNumeri((p) => conSegno(Math.floor((p - 10) / 2))),
  segno: suNumeri(conSegno),
  piu: suNumeri((a, b) => a + b),
  meno: suNumeri((a, b) => a - b),
  per: suNumeri((a, b) => a * b),
  uguale: (a: unknown, b: unknown) => a === b,
  // Un valore che manca si vede come trattino, non come un buco nella frase.
  helperMissing: () => MANCA,
});
const compilati = new Map<string, Handlebars.TemplateDelegate>();
export function rendi(modello: string, dati: Dati): string {
  let t = compilati.get(modello);
  if (!t) {
    if (compilati.size > 200) compilati.clear();
    compilati.set(modello, (t = hb.compile(modello, { noEscape: true })));
  }
  return t(dati);
}
/** Come `rendi`, ma null se un valore manca: un tiro a metà non si propone. */
export function rendiCompleto(modello: string, dati: Dati): string | null {
  const r = rendi(modello, dati).trim();
  return r === "" || r.includes(MANCA) ? null : r;
}
