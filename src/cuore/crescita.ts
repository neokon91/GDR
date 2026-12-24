// CRESCITA: a che punto è una voce. Un abbozzo di una riga va già bene: è un punto di partenza, non un errore.
export type Stadio = "abbozzo" | "voce" | "approfondita";
/** Quanto testo fa un paragrafo, e quanto fa una pagina. */
const PARAGRAFO = 200,
  PAGINA = 1200;

/** `testo`: quante lettere ha scritto chi racconta; `risposte`: quante delle domande della sua voce hanno risposta. */
export function stadio(v: { testo: number; frase: boolean; risposte: number; legami: number }): Stadio {
  const raccontata = v.testo >= PARAGRAFO || (v.frase && v.risposte >= 3);
  if (!raccontata) return "abbozzo";
  return v.testo >= PAGINA && v.frase && v.legami >= 3 ? "approfondita" : "voce";
}
