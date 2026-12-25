// VIAGGIO ED ESPLORAZIONE: un dado per ogni tratto di strada, ogni turno in un sotterraneo, ogni notte. L'idea del dado
// unico è di Hazard System (Necropraxis, CC-BY); che cosa succede davvero lo dicono le note del posto.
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
/** I giorni di un viaggio scritto come si parla: «tre giorni di marcia», «una settimana a cavallo». 0 se meno di uno. */
export function giorniDi(scritto: string, settimana = 7): number {
  const m = /(\d+|\p{L}+)\s+(giorn|settiman)/iu.exec(scritto);
  if (!m) return 0;
  const n = Number(m[1]) || NUMERI[m[1]!.toLowerCase()] || 0;
  return m[2]!.toLowerCase() === "giorn" ? n : n * settimana;
}

/** Uno a caso; niente se non ce n'è. */
export const pesca = <T>(da: T[], caso: () => number = Math.random): T | undefined =>
  da[Math.floor(caso() * da.length)];
