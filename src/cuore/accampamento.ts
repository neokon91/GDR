/** @file Accampamento: turni di guardia, eventi notturni e domande per i personaggi. */
import { lista, oggetto, testo, type Dati } from "./valori";

export type Rischio = "basso" | "medio" | "alto";
export const RISCHI: Record<Rischio, number> = { basso: 1, medio: 2, alto: 3 };
/** Numero di turni di guardia in una notte. */
export const TURNI = 4;

/** `se`: campo della scheda richiesto dalla domanda. */
export type Domanda = { se: string; chiedi: string };
export const domande = (v: unknown): Domanda[] =>
  lista(v)
    .map(oggetto)
    .flatMap((x) => (testo(x.chiedi) ? [{ se: testo(x.se), chiedi: testo(x.chiedi) }] : []));

/**
 * Turno di ogni membro, da 1; 0 per chi dorme tutta la notte. Mantiene le assegnazioni precedenti e distribuisce gli
 * altri nei turni meno coperti.
 */
export function turni(chi: string[], prima: Record<string, number> = {}, quanti = TURNI): Record<string, number> {
  const out: Record<string, number> = {};
  for (const x of chi) if (prima[x] !== undefined && prima[x] <= quanti) out[x] = prima[x];
  const in_ = (t: number) => Object.values(out).filter((y) => y === t).length;
  for (const x of chi) {
    if (out[x] !== undefined) continue;
    out[x] = Array.from({ length: quanti }, (_, i) => i + 1).reduce((a, b) => (in_(b) < in_(a) ? b : a));
  }
  return out;
}
/** Turno successivo nell'ordine 1, 2, …, riposo, 1. */
export const turnoDopo = (t: number, quanti = TURNI): number => (t + 1) % (quanti + 1);

/** Turno e tipo di evento della notte. Senza evento la notte è tranquilla. */
export function notte(
  rischio: Rischio,
  caso: () => number = Math.random,
): { d6: number; turno: number; evento: number } {
  const d6 = 1 + Math.floor(caso() * 6);
  const turno = 1 + Math.floor(caso() * TURNI);
  return { d6, turno, evento: d6 <= RISCHI[rischio] ? 1 + Math.floor(caso() * 3) : 0 };
}

/** Domande pertinenti: quelle collegate a un campo compilato precedono le generiche. */
export function pertinenti(tutte: Domanda[], fm: Dati, compagno: string): Domanda[] {
  const scritto = (k: string) => lista(fm[k]).some((x) => testo(x)),
    buone = tutte.filter((d) => (!d.se || scritto(d.se)) && (compagno || !d.chiedi.includes("{compagno}")));
  return buone.map((d) => ({ ...d, chiedi: d.chiedi.replace("{compagno}", compagno) }));
}
/** Domanda casuale diversa dalla precedente. Quelle collegate alla scheda hanno un peso maggiore. */
export function pescaDomanda(da: Domanda[], prima = "", caso: () => number = Math.random): Domanda | undefined {
  const altre = da.filter((d) => d.chiedi !== prima),
    pesate = (altre.length ? altre : da).flatMap((d) => (d.se ? [d, d, d] : [d]));
  return pesate[Math.floor(caso() * pesate.length)];
}
