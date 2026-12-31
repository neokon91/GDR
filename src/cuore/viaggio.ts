/** @file Eventi di viaggio ed esplorazione con un unico dado, da Hazard System (Necropraxis, CC-BY). */
export const EVENTI = ["incontro", "fatica", "consumo", "luogo", "traccia", "vantaggio"] as const;
export type Evento = (typeof EVENTI)[number];
export const NOMI: Record<Evento, string> = {
  incontro: "Un incontro",
  fatica: "La fatica si fa sentire",
  consumo: "Qualcosa si esaurisce",
  luogo: "Il posto si muove",
  traccia: "Una traccia",
  vantaggio: "Un vantaggio",
};
export const evento = (d6: number): Evento => EVENTI[Math.max(1, Math.min(6, d6)) - 1]!;

const NUMERI: Record<string, number> = {
  un: 1,
  uno: 1,
  una: 1,
  due: 2,
  tre: 3,
  quattro: 4,
  cinque: 5,
  sei: 6,
  sette: 7,
  otto: 8,
  nove: 9,
  dieci: 10,
  quindici: 15,
  venti: 20,
};
/** Durata in giorni da un testo: «tre giorni di marcia», «una settimana a cavallo». 0 se inferiore a un giorno. */
export function giorniDi(scritto: string, settimana = 7): number {
  const m = /(\d+|\p{L}+)\s+(giorn|settiman)/iu.exec(scritto);
  if (!m) return 0;
  const n = Number(m[1]) || NUMERI[m[1]!.toLowerCase()] || 0;
  return m[2]!.toLowerCase() === "giorn" ? n : n * settimana;
}

/** Elemento casuale; `undefined` se l'elenco è vuoto. */
export const pesca = <T>(da: T[], caso: () => number = Math.random): T | undefined =>
  da[Math.floor(caso() * da.length)];
