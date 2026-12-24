// REPUTAZIONE: come un gruppo di persone guarda i personaggi. Chi ne fa parte parte da lì, finché non ha un'idea sua.
export const SCALA = ["ostile", "diffidente", "neutrale", "amichevole", "alleato"] as const;

/** Chi può passare il suo atteggiamento: `peso` dice quanto è vicino, più alto conta prima. */
export type Appartenenza<T> = { nota: T; peso: number; come: string; valore: string };
export type Atteggiamento<T> = {
  valore: string;
  /** Da chi viene, se non è suo. */
  da: T | null;
  come: string;
};
const quanto = (v: string) => SCALA.indexOf(v as (typeof SCALA)[number]) - 2;

/** Il suo, se ce l'ha. Altrimenti quello del gruppo più vicino; fra due ugualmente vicini, il più marcato. */
export function atteggiamento<T>(suo: string, gruppi: Appartenenza<T>[]): Atteggiamento<T> {
  if (suo) return { valore: suo, da: null, come: "" };
  const g = gruppi
    .filter((x) => quanto(x.valore) >= -2)
    .sort((a, b) => b.peso - a.peso || Math.abs(quanto(b.valore)) - Math.abs(quanto(a.valore)))[0];
  return g ? { valore: g.valore, da: g.nota, come: g.come } : { valore: "", da: null, come: "" };
}
/** Un gradino verso l'ostilità o l'alleanza; da vuoto si parte dal centro. */
export function muovi(valore: string, verso: 1 | -1): string {
  const i = SCALA.indexOf(valore as (typeof SCALA)[number]);
  return SCALA[Math.max(0, Math.min(4, (i < 0 ? 2 : i) + verso))]!;
}
/** Che cosa pensa chi è legato a un gruppo quando la reputazione lì cambia: gli alleati seguono, i nemici fanno il contrario. */
export const riflesso = (relazione: string, verso: 1 | -1): 1 | -1 | 0 =>
  ["alleato_di", "fa_parte_di", "serve"].includes(relazione)
    ? verso
    : relazione === "nemico_di"
      ? (-verso as 1 | -1)
      : 0;
