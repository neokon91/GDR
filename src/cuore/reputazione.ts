/** @file Reputazione del gruppo presso fazioni, luoghi e popoli, ereditata dai membri privi di un valore proprio. */
export const SCALA = ["ostile", "diffidente", "neutrale", "amichevole", "alleato"] as const;

/** Gruppo che trasmette il proprio atteggiamento; `peso` ne indica la vicinanza. */
export type Appartenenza<T> = { nota: T; peso: number; come: string; valore: string };
export type Atteggiamento<T> = {
  valore: string;
  /** Origine dell'atteggiamento, se ereditato. */
  da: T | null;
  come: string;
};
const quanto = (v: string) => SCALA.indexOf(v as (typeof SCALA)[number]) - 2;

/**
 * Atteggiamento proprio o, in sua assenza, quello del gruppo più vicino. A parità di vicinanza prevale il più marcato.
 */
export function atteggiamento<T>(suo: string, gruppi: Appartenenza<T>[]): Atteggiamento<T> {
  if (suo) return { valore: suo, da: null, come: "" };
  const g = gruppi
    .filter((x) => quanto(x.valore) >= -2)
    .sort((a, b) => b.peso - a.peso || Math.abs(quanto(b.valore)) - Math.abs(quanto(a.valore)))[0];
  return g ? { valore: g.valore, da: g.nota, come: g.come } : { valore: "", da: null, come: "" };
}
/** Variazione di un livello, a partire da quello centrale se assente. */
export function muovi(valore: string, verso: 1 | -1): string {
  const i = SCALA.indexOf(valore as (typeof SCALA)[number]);
  return SCALA[Math.max(0, Math.min(4, (i < 0 ? 2 : i) + verso))]!;
}
/** Effetto sui gruppi collegati: gli alleati seguono la variazione, i nemici quella opposta. */
export const riflesso = (relazione: string, verso: 1 | -1): 1 | -1 | 0 =>
  ["alleato_di", "fa_parte_di", "serve"].includes(relazione)
    ? verso
    : relazione === "nemico_di"
      ? (-verso as 1 | -1)
      : 0;
