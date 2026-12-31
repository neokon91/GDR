/** @file Selezione e ordinamento delle proposte per la preparazione di una sessione. */
import { perNome } from "./valori";
export type Proposta<T> = {
  nota: T;
  /** Motivo della proposta. */
  perche: string;
  /** Scena da aggiungere; in sua assenza la nota è aggiunta tra quelle utili. */
  scena: string;
  /** Scena già preparata nella nota, da contrassegnare anche lì quando è giocata. */
  pronta?: string;
  peso: number;
};
const QUANTE = 8;

/**
 * Proposte in ordine di priorità, una per nota oltre alle scene pronte, esclusi gli elementi già presenti nella
 * sessione.
 */
export function scegliProposte<T extends { nome: string }>(
  tutte: Proposta<T>[],
  gia: { note: Set<T>; scene: string[] },
): Proposta<T>[] {
  const viste = new Set<T>();
  return tutte
    .filter((x) => (x.scena ? !gia.scene.includes(x.scena) : !gia.note.has(x.nota)))
    .sort((a, b) => b.peso - a.peso || perNome(a.nota, b.nota))
    .filter((x) => !!x.pronta || (!viste.has(x.nota) && viste.add(x.nota)))
    .slice(0, QUANTE);
}
