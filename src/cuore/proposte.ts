// PROPOSTE: che cosa il mondo mette in tavola per la prossima sessione. Qui si sceglie e si ordina; niente si scrive.

import { perNome } from "./valori";
export type Proposta<T> = {
  nota: T;
  /** Perché proprio adesso. */
  perche: string;
  /** La scena da aggiungere; senza, si aggiunge la nota fra quelle utili. */
  scena: string;
  /** È una scena preparata nella nota: quando si gioca, si spunta anche lì. */
  pronta?: string;
  peso: number;
};
const QUANTE = 8;

/** Le più urgenti, una per nota più le sue scene pronte, senza quello che nella sessione c'è già. */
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
