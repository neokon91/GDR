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

/** Uno a caso; niente se non ce n'è. */
export const pesca = <T>(da: T[], caso: () => number = Math.random): T | undefined =>
  da[Math.floor(caso() * da.length)];
