/**
 * @file Conti alla rovescia in tempo reale, calcolati dall'orologio di sistema e quindi indipendenti dalla sospensione
 * del dispositivo.
 */
export type Rovescia = {
  id: string;
  nome: string;
  minuti: number;
  /** Istante di fine in millisecondi; `null` se in pausa. */
  fino: number | null;
  /** Tempo residuo al momento della pausa. */
  resta: number;
};
/** Formati ammessi: «Torcia 60», «Rituale 10 min». `null` se mancano i minuti. */
export function leggiRovescia(t: string): { nome: string; minuti: number } | null {
  const m = /^(.*?)\s*(\d{1,3})\s*(?:'|m|min|minut[oi])?$/i.exec(t.trim()),
    minuti = Number(m?.[2]);
  return minuti > 0 ? { nome: m![1]!.trim() || "Tempo", minuti } : null;
}
export const quantoResta = (r: Rovescia, ora: number): number => Math.max(0, r.fino === null ? r.resta : r.fino - ora);
export const scriviResta = (ms: number): string => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
export const pausa = (r: Rovescia, ora: number): Rovescia =>
  r.fino === null ? { ...r, fino: ora + r.resta } : { ...r, fino: null, resta: quantoResta(r, ora) };
