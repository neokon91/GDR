/** @file Avanzamento di livello in base ai punti esperienza, secondo `regole.crescita` del modulo. */
import { punti, type Regole } from "./regole";
import { numero, type Dati } from "./valori";

/** Punti esperienza indicati, o minimo previsto per il livello. */
export function peDi(regole: Regole, gioco: Dati): number {
  return punti(gioco.pe) ?? regole.crescita[(numero(gioco.livello) ?? 1) - 1] ?? 0;
}
/** Livello raggiungibile, se superiore all'attuale; altrimenti 0. */
export function puoSalire(regole: Regole, gioco: Dati): number {
  const livello = numero(gioco.livello),
    pe = punti(gioco.pe);
  if (livello === undefined || pe === undefined) return 0;
  const raggiunto = regole.crescita.filter((x) => pe >= x).length;
  return raggiunto > livello ? raggiunto : 0;
}
export const haCrescita = (regole: Regole): boolean => regole.crescita.length > 0;
