/** @file Selezione delle dicerie applicabili a una missione in base ai dati disponibili. */
import { riempi } from "./articoli";

export type Noto = Partial<Record<"committente" | "luogo" | "avversario" | "ricompensa", string>>;
const CHIAVI = /\{(\w+)\}/g;

/** Dicerie applicabili. Quelle generiche sono usate solo in assenza di alternative specifiche. */
export function voci(modelli: string[], noto: Noto): string[] {
  const di = (m: string) => [...m.matchAll(CHIAVI)].map((x) => x[1] as keyof Noto),
    buone = modelli.filter((m) => di(m).every((k) => noto[k])),
    precise = buone.filter((m) => di(m).length);
  return (precise.length ? precise : buone).map((m) => riempi(m, (k) => noto[k as keyof Noto] ?? ""));
}
