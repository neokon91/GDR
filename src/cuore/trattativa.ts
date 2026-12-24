// TRATTATIVA: chi hai davanti ha un interesse e una pazienza. Finisce quando uno dei due è all'estremo, o quando lo decidi.
// L'idea viene dalle negoziazioni di Draw Steel; i numeri e gli esiti sono di questo plugin.
export type Trattativa = { interesse: number; pazienza: number; detto: string[] };
export type Argomento = "tocca" | "riesce" | "fallisce" | "irrita";
const INTERESSE: Record<string, number> = { ostile: 1, diffidente: 2, neutrale: 2, amichevole: 3, alleato: 4 };
const PAZIENZA: Record<string, number> = { ostile: 2, diffidente: 3, neutrale: 3, amichevole: 4, alleato: 5 };
const fra = (n: number) => Math.max(0, Math.min(5, n));

/** `fiducia`: il suo asse, da 1 a 5, se qualcuno l'ha scelto. */
export function comincia(atteggiamento: string, fiducia = 3): Trattativa {
  const pazienza = (PAZIENZA[atteggiamento] ?? 3) + (fiducia >= 5 ? 1 : fiducia <= 1 ? -1 : 0);
  return { interesse: INTERESSE[atteggiamento] ?? 2, pazienza: Math.max(1, fra(pazienza)), detto: [] };
}
const EFFETTO: Record<Argomento, [number, number, string]> = {
  tocca: [1, 0, "un argomento che gli sta a cuore"],
  riesce: [1, -1, "un argomento che regge"],
  fallisce: [0, -1, "un argomento che non regge"],
  irrita: [-1, -1, "qualcosa che lo irrita"],
};
export function argomenta(t: Trattativa, a: Argomento): Trattativa {
  if (finita(t)) return t;
  const [i, p, detto] = EFFETTO[a];
  return { interesse: fra(t.interesse + i), pazienza: fra(t.pazienza + p), detto: [...t.detto, detto] };
}
export const finita = (t: Trattativa): boolean => t.interesse <= 0 || t.interesse >= 5 || t.pazienza <= 0;
const ESITI = [
  "rifiuta, e se la lega al dito",
  "rifiuta",
  "rifiuta, ma lascia una porta aperta",
  "accetta, ma vuole qualcosa in cambio",
  "accetta",
  "accetta, e offre più di quanto gli avete chiesto",
];
export const esito = (t: Trattativa): string => ESITI[t.interesse]!;
