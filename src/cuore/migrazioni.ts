// MIGRAZIONI: quando il modello dati cambia, le note già scritte si adeguano da sole. Ogni passo porta le proprietà di
// una nota da una versione alla successiva; quello che non conosce lo lascia dov'è.
import type { Dati } from "./valori";

type Passo = (fm: Dati) => void;
/** Il modello della prima versione pubblicata, la 0.2.0. Da qui in poi si conta. */
const PRIMO = 6;
/** `PASSI[0]` porta da quello al seguente, e così via: non si toglie e non si riordina mai niente. */
const PASSI: Passo[] = [];
/** La versione del modello di questo plugin. */
export const MODELLO = PRIMO + PASSI.length;

/** Le proprietà aggiornate da questa versione a oggi; null se vanno già bene. L'originale non si tocca. */
export function migra(fm: Dati, da: number, passi: Passo[] = PASSI): Dati | null {
  const nuovo = structuredClone(fm);
  for (const passo of passi.slice(Math.max(0, da - PRIMO))) passo(nuovo);
  return JSON.stringify(nuovo) === JSON.stringify(fm) ? null : nuovo;
}
