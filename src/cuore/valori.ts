/** @file Lettura sicura dei valori YAML inseriti dall'utente. */
export type Dati = Record<string, unknown>;

export const oggetto = (v: unknown): Dati => (v && typeof v === "object" && !Array.isArray(v) ? (v as Dati) : {});
export const lista = (v: unknown): unknown[] =>
  Array.isArray(v) ? v : v === undefined || v === null || v === "" ? [] : [v];
export const testo = (v: unknown): string =>
  typeof v === "string"
    ? v.trim()
    : typeof v === "number" || typeof v === "boolean" || typeof v === "bigint"
      ? String(v)
      : "";
/** Numero inserito dall'utente; `undefined` se assente o non valido. */
export const numero = (v: unknown): number | undefined => {
  if (v === "" || (typeof v !== "string" && typeof v !== "number")) return undefined;
  const n = Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
};
/** Indica se un valore è presente: `false` e `0` sono validi, il valore vuoto no. */
export const pieno = (v: unknown): boolean => v !== undefined && v !== null && v !== "";

const ALFABETO = new Intl.Collator("it", { numeric: true, sensitivity: "base" });
/** Ordinamento alfabetico naturale: «Sessione 3» precede «Sessione 29». */
export const perNome = (a: { nome: string }, b: { nome: string }): number => ALFABETO.compare(a.nome, b.nome);
