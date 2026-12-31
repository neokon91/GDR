// VALORI: leggere con prudenza quello che l'utente ha scritto in YAML. Mai un valore inventato.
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
/** Un numero scritto dall'utente; undefined se manca o non è un numero (mai uno 0 inventato). */
export const numero = (v: unknown): number | undefined => {
  if (v === "" || (typeof v !== "string" && typeof v !== "number")) return undefined;
  const n = Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
};
/** Se un valore c'è: `false` e `0` contano, il vuoto no. */
export const pieno = (v: unknown): boolean => v !== undefined && v !== null && v !== "";

const ALFABETO = new Intl.Collator("it", { numeric: true, sensitivity: "base" });
/** In ordine alfabetico, coi numeri in ordine di numero: la sessione 3 viene prima della 29. */
export const perNome = (a: { nome: string }, b: { nome: string }): number => ALFABETO.compare(a.nome, b.nome);
