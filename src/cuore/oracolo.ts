/** @file Oracolo a risposta sì o no con probabilità e gradi intermedi. */
export const QUANTO: Record<string, number> = { Difficile: 25, "Alla pari": 50, Probabile: 75 };

/**
 * Confronta un d100 con la probabilità del sì. I risultati estremi rafforzano la risposta, quelli vicini al limite la
 * attenuano.
 */
export function risponde(d100: number, quanto: number): string {
  if (d100 <= quanto) return d100 <= quanto / 5 ? "Sì, e anche di più" : d100 > quanto * 0.8 ? "Sì, ma" : "Sì";
  const no = 100 - quanto;
  return d100 > 100 - no / 5 ? "No, e anche peggio" : d100 <= quanto + no / 5 ? "No, ma" : "No";
}
