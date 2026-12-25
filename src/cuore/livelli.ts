// LIVELLI: quando i punti esperienza bastano per salire. La tabella è del gioco, sotto `regole.crescita`.
import { punti } from "./sfida";
import { lista, numero, type Dati } from "./valori";

const soglie = (regole: Dati) => lista(regole.crescita).map((x) => punti(x) ?? Infinity);
/** I PE di un personaggio: quelli scritti, o almeno quelli che servono per il suo livello. */
export function peDi(regole: Dati, gioco: Dati): number {
  return punti(gioco.pe) ?? soglie(regole)[(numero(gioco.livello) ?? 1) - 1] ?? 0;
}
/** Il livello a cui può arrivare, se è più alto del suo; 0 se deve ancora aspettare. */
export function puoSalire(regole: Dati, gioco: Dati): number {
  const livello = numero(gioco.livello),
    pe = punti(gioco.pe);
  if (livello === undefined || pe === undefined) return 0;
  const raggiunto = soglie(regole).filter((x) => pe >= x).length;
  return raggiunto > livello ? raggiunto : 0;
}
export const haCrescita = (regole: Dati): boolean => lista(regole.crescita).length > 0;
