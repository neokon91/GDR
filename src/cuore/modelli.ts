// MODELLI Handlebars: producono MARKDOWN, mai HTML né codice.
import Handlebars from "handlebars";
import { numero, type Dati } from "./valori";

const hb = Handlebars.create();
const conSegno = (n: number) => (n >= 0 ? `+${n}` : String(n));
/** Un aiutante su numeri: un valore che manca lascia il segnaposto, che `completo` riconosce. */
const MANCA = "\u2014";
const suNumeri =
  (f: (...n: number[]) => string | number) =>
  (...a: unknown[]) => {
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
