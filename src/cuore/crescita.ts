/** @file Stadio di sviluppo di una voce, da abbozzo a completa. */
export type Stadio = "abbozzo" | "voce" | "approfondita";
/** Soglie di lunghezza per paragrafo e pagina. */
const PARAGRAFO = 200,
  PAGINA = 1200;

/** `testo`: caratteri scritti dall'utente. `risposte`: domande della voce con risposta. */
export function stadio(v: { testo: number; frase: boolean; risposte: number; legami: number }): Stadio {
  const raccontata = v.testo >= PARAGRAFO || (v.frase && v.risposte >= 3);
  if (!raccontata) return "abbozzo";
  return v.testo >= PAGINA && v.frase && v.legami >= 3 ? "approfondita" : "voce";
}
