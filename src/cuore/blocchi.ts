// BLOCCHI: legge e riscrive i blocchi ```gdr-…``` di una nota.
// La nota è la verità: ogni azione cambia solo il blocco che la riguarda; commenti, ordine e
// resto della nota restano come li ha scritti l'utente.
import { parseDocument, type Document } from "yaml";
import { oggetto, type Dati } from "./valori";

/** Il fence si chiude solo con tre apici a inizio riga, da soli: un testo che li contiene non lo spezza. */
const fence = (tipo: string) => new RegExp("^```gdr-" + tipo + "[^\\n]*\\n([\\s\\S]*?)^```[ \\t]*$", "m");

/** Il testo dentro il blocco, così com'è. */
export const corpoBlocco = (nota: string, tipo: string): string | null => fence(tipo).exec(nota)?.[1] ?? null;

/** I dati di un blocco. Lancia un errore leggibile se lo YAML è sbagliato. */
export function leggiCorpo(corpo: string): Dati {
  const doc = parseDocument(corpo);
  const primo = doc.errors[0];
  if (primo) throw new Error(`verificare la riga ${primo.linePos?.[0].line ?? 1}`);
  return oggetto(doc.toJS());
}

/** La riga della nota dove le proprietà sono scritte male; 0 se vanno bene, o se non ce ne sono. */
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

/** Lo stesso, per chi raccoglie da molte note: un blocco rotto o che manca non ha niente da dire. Che è rotto lo dice lui, nella sua nota. */
export function bloccoSano(nota: string, tipo: string): Dati {
  try {
    return leggiBlocco(nota, tipo) ?? {};
  } catch {
    return {};
  }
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
  return (
    nota.slice(0, inizio) + (vuoto ? "" : doc.toString({ lineWidth: 0 })) + nota.slice(inizio + (m[1] ?? "").length)
  );
}

/** Aggiunge una voce a una lista del blocco, creandola se manca o è vuota. */
export function aggiungi(doc: Document, chiave: string, valore: unknown): void {
  const gia = oggetto(doc.toJS())[chiave];
  if (Array.isArray(gia) && gia.length) doc.addIn([chiave], doc.createNode(valore));
  else doc.set(chiave, doc.createNode([valore]));
}

/** Riscrive la riga numero `i` del blocco; vuota, la toglie. Se nel frattempo è cambiata, la nota resta com'è. */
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

/** Aggiunge una riga di testo in fondo al blocco. */
export function aggiungiRiga(nota: string, tipo: string, riga: string): string {
  const m = fence(tipo).exec(nota);
  if (!m) return nota;
  const fine = m.index + m[0].indexOf("\n") + 1 + (m[1] ?? "").length;
  return `${nota.slice(0, fine)}${riga.replace(/^`{3,}/, "")}\n${nota.slice(fine)}`;
}
