// MIGRAZIONI: quando il modello dati cambia, le note già scritte si adeguano da sole. Ogni passo porta le proprietà di
// una nota da una versione alla successiva; quello che non conosce lo lascia dov'è.
import { numero, type Dati } from "./valori";

type Passo = (fm: Dati) => void;
/** Il modello della 0.1.0, la prima versione pubblicata. Da qui in poi si conta. */
const PRIMO = 6;
/**
 * Dalla 0.12 la chiave di un asse dice che cosa cresce: `tradizione: 5` voleva dire molta innovazione. Il numero resta lo
 * stesso. Una proprietà con quel nome che non è un asse, per esempio un testo, non si tocca.
 */
const ASSI: Record<string, string> = {
  segretezza: "notorieta",
  tradizione: "innovazione",
  selvaggio: "civilta",
  reversibile: "irreversibile",
};
const assiConcordi: Passo = (fm) => {
  for (const [prima, dopo] of Object.entries(ASSI)) {
    const v = numero(fm[prima]);
    if (v === undefined || !Number.isInteger(v) || v < 1 || v > 5 || fm[dopo] !== undefined) continue;
    fm[dopo] = v;
    delete fm[prima];
  }
};
/** `PASSI[0]` porta dal modello della 0.1.0 al seguente, e così via: non si toglie e non si riordina mai niente. */
const PASSI: Passo[] = [assiConcordi];
/** La versione del modello di questo plugin. */
export const MODELLO = PRIMO + PASSI.length;

/** Le proprietà aggiornate da questa versione a oggi; null se vanno già bene. L'originale non si tocca. */
export function migra(fm: Dati, da: number, passi: Passo[] = PASSI): Dati | null {
  const nuovo = structuredClone(fm);
  for (const passo of passi.slice(Math.max(0, da - PRIMO))) passo(nuovo);
  return JSON.stringify(nuovo) === JSON.stringify(fm) ? null : nuovo;
}
