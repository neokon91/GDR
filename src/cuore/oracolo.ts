// CHIEDERE AL CASO: una domanda da sì o no, quando chi conduce non lo sa nemmeno lui.
export const QUANTO: Record<string, number> = { Difficile: 25, "Alla pari": 50, Probabile: 75 };

/** Un d100 contro la probabilità del sì. Ai due capi la risposta va oltre; vicino al confine ha un «ma». */
export function risponde(d100: number, quanto: number): string {
  if (d100 <= quanto) return d100 <= quanto / 5 ? "Sì, e anche di più" : d100 > quanto * 0.8 ? "Sì, ma" : "Sì";
  const no = 100 - quanto;
  return d100 > 100 - no / 5 ? "No, e anche peggio" : d100 <= quanto + no / 5 ? "No, ma" : "No";
}
