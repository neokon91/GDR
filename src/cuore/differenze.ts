// DIFFERENZE: che cosa cambia fra due versioni delle proprietà di una nota, e come si torna indietro.
import type { Dati } from "./valori";

export type Differenza = { chiave: string; prima: unknown; dopo: unknown };
const uguali = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export const differenze = (prima: Dati, dopo: Dati): Differenza[] =>
  [...new Set([...Object.keys(prima), ...Object.keys(dopo)])]
    .filter((k) => !uguali(prima[k], dopo[k]))
    .map((chiave) => ({ chiave, prima: prima[chiave], dopo: dopo[chiave] }));

/** Rimette i valori di prima. Torna quanti non ha potuto: erano già cambiati di nuovo. */
export function torna(fm: Dati, campi: Differenza[]): number {
  let saltati = 0;
  for (const { chiave, prima, dopo } of campi) {
    if (!uguali(fm[chiave], dopo)) saltati++;
    else if (prima === undefined) delete fm[chiave];
    else fm[chiave] = structuredClone(prima);
  }
  return saltati;
}
