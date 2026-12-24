// ASSI: scale da 1 a 5 fra due poli opposti. Nella nota c'è il numero; che cosa vuol dire lo dice il modello.
import type { Campo } from "./modello";
import { numero, type Dati } from "./valori";

/** Un valore a caso: il centro esce più spesso, i poli di rado. */
export const tiraAsse = (caso: () => number = Math.random): number =>
  1 + Math.floor(caso() * 3) + Math.floor(caso() * 3);

/** Quello che di una nota si nota subito: gli assi lontani dal centro, i più estremi per primi. */
export function salienti(assi: Campo[], fm: Dati, quanti = 3): string[] {
  return assi
    .flatMap((c) => {
      const v = numero(fm[c.chiave]);
      const nome = c.opzioni.find((o) => o.valore === String(v))?.nome;
      return c.asse && v !== undefined && nome && v !== 3 ? [{ nome, quanto: Math.abs(v - 3) }] : [];
    })
    .sort((a, b) => b.quanto - a.quanto)
    .slice(0, quanti)
    .map((x) => x.nome);
}
