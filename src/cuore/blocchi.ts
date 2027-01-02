/**
 * @file Lettura e scrittura dei blocchi `gdr-…`. Ogni modifica interessa solo il blocco indicato e conserva commenti,
 * ordine e resto della nota.
 */
import { parseDocument, type Document } from "yaml";
import { oggetto, type Dati } from "./valori";

/** Il blocco termina solo con tre apici isolati a inizio riga. */
const fence = (tipo: string) => new RegExp("^```gdr-" + tipo + "[^\\n]*\\n([\\s\\S]*?)^```[ \\t]*$", "m");

/** Contenuto del blocco, non elaborato. */
export const corpoBlocco = (nota: string, tipo: string): string | null => fence(tipo).exec(nota)?.[1] ?? null;

/** Dati di un blocco. Genera un errore descrittivo se lo YAML non è valido. */
export function leggiCorpo(corpo: string): Dati {
  const doc = parseDocument(corpo);
  const primo = doc.errors[0];
  if (primo) throw new Error(`verificare la riga ${primo.linePos?.[0].line ?? 1}`);
  return oggetto(doc.toJS());
}

/** Definizione inclusa nel plugin, già interpretata, oppure file YAML dell'utente. */
export type Fonte = Dati | string;
export const leggiFonte = (x: Fonte): Dati => (typeof x === "string" ? leggiCorpo(x) : x);

/** Riga dell'errore nelle proprietà; 0 se sono valide o assenti. */
export function proprietaRotte(nota: string): number {
  const m = /^---\r?\n([\s\S]*?)^---[ \t]*$/m.exec(nota);
  if (!m || m.index) return 0;
  const primo = parseDocument(m[1] ?? "").errors[0];
  return primo ? (primo.linePos?.[0].line ?? 1) + 1 : 0;
}

export function leggiBlocco(nota: string, tipo: string): Dati | null {
  const corpo = corpoBlocco(nota, tipo);
  return corpo === null ? null : leggiCorpo(corpo);
}

/** Variante senza eccezioni, per la lettura di più note: un blocco assente o non valido equivale a un blocco vuoto. */
export function bloccoSano(nota: string, tipo: string): Dati {
  try {
    return leggiBlocco(nota, tipo) ?? {};
  } catch {
    return {};
  }
}

/** Modifica il blocco `tipo` con `fn`. Se è assente o non valido, la nota resta invariata. */
export function scriviBlocco(nota: string, tipo: string, fn: (doc: Document) => void): string {
  const m = fence(tipo).exec(nota);
  if (!m) return nota;
  const doc = parseDocument(m[1] ?? "");
  if (doc.errors.length) return nota;
  if (doc.contents === null) doc.contents = doc.createNode({}) as never;
  fn(doc);
  const inizio = m.index + m[0].indexOf("\n") + 1;
  const vuoto = Object.keys(oggetto(doc.toJS())).length === 0;
  return (
    nota.slice(0, inizio) + (vuoto ? "" : doc.toString({ lineWidth: 0 })) + nota.slice(inizio + (m[1] ?? "").length)
  );
}

/** Aggiunge una voce a un elenco del blocco, creandolo se necessario. */
export function aggiungi(doc: Document, chiave: string, valore: unknown): void {
  const gia = oggetto(doc.toJS())[chiave];
  if (Array.isArray(gia) && gia.length) doc.addIn([chiave], doc.createNode(valore));
  else doc.set(chiave, doc.createNode([valore]));
}

/** Sostituisce la riga `i` del blocco, o la rimuove se vuota. Se il contenuto è cambiato, la nota resta invariata. */
export function cambiaRiga(nota: string, tipo: string, i: number, prima: string, nuova: string): string {
  const corpo = corpoBlocco(nota, tipo);
  const righe = corpo?.split("\n") ?? [];
  const ora = righe[i];
  if (corpo === null || !ora?.includes(prima)) return nota;
  const pulita = nuova
    .replace(/\s+/g, " ")
    .replace(/^`{3,}/, "")
    .trim();
  if (pulita) righe[i] = ora.replace(prima, () => pulita);
  else righe.splice(i, 1);
  const inizio = nota.indexOf("\n", fence(tipo).exec(nota)!.index) + 1;
  return nota.slice(0, inizio) + righe.join("\n") + nota.slice(inizio + corpo.length);
}

/** Aggiunge una riga in fondo al blocco. */
export function aggiungiRiga(nota: string, tipo: string, riga: string): string {
  const m = fence(tipo).exec(nota);
  if (!m) return nota;
  const fine = m.index + m[0].indexOf("\n") + 1 + (m[1] ?? "").length;
  return `${nota.slice(0, fine)}${riga.replace(/^`{3,}/, "")}\n${nota.slice(fine)}`;
}
