// DICERIE: la voce che porta a una missione, scritta con quello che della missione si sa già.
import { riempi } from "./articoli";

export type Noto = Partial<Record<"committente" | "luogo" | "avversario" | "ricompensa", string>>;
const CHIAVI = /\{(\w+)\}/g;

/** Le voci che si possono raccontare. Quelle generiche servono solo se di preciso non si può dire niente. */
export function voci(modelli: string[], noto: Noto): string[] {
  const di = (m: string) => [...m.matchAll(CHIAVI)].map((x) => x[1] as keyof Noto),
    buone = modelli.filter((m) => di(m).every((k) => noto[k])),
    precise = buone.filter((m) => di(m).length);
  return (precise.length ? precise : buone).map((m) => riempi(m, (k) => noto[k as keyof Noto] ?? ""));
}
