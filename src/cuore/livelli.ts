// LIVELLI: quando i punti esperienza bastano per salire. La tabella è del gioco, sotto `regole.crescita`.
import { punti, type Regole } from "./regole";
import { numero, type Dati } from "./valori";

/** I PE di un personaggio: quelli scritti, o almeno quelli che servono per il suo livello. */
export function peDi(regole: Regole, gioco: Dati): number {
  return punti(gioco.pe) ?? regole.crescita[(numero(gioco.livello) ?? 1) - 1] ?? 0;
}
/** Il livello a cui può arrivare, se è più alto del suo; 0 se deve ancora aspettare. */
export function puoSalire(regole: Regole, gioco: Dati): number {
  const livello = numero(gioco.livello),
    pe = punti(gioco.pe);
  if (livello === undefined || pe === undefined) return 0;
  const raggiunto = regole.crescita.filter((x) => pe >= x).length;
  return raggiunto > livello ? raggiunto : 0;
}
export const haCrescita = (regole: Regole): boolean => regole.crescita.length > 0;
