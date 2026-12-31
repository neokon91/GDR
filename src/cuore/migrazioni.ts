/**
 * @file Migrazioni del modello dati: ogni passo aggiorna le proprietà di una nota alla versione successiva e conserva
 * quelle non riconosciute.
 */
import { numero, type Dati } from "./valori";

type Passo = (fm: Dati) => void;
/** Versione del modello alla prima release pubblicata, 0.1.0. */
const PRIMO = 6;
/**
 * Dalla 0.12 la chiave di un asse indica il valore crescente: `tradizione: 5` indicava la massima innovazione. Il
 * valore numerico resta invariato. Le proprietà omonime che non sono assi non vengono modificate.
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
/** `PASSI[0]` aggiorna il modello della 0.1.0 al successivo. I passi non vanno rimossi né riordinati. */
const PASSI: Passo[] = [assiConcordi];
/** Versione corrente del modello. */
export const MODELLO = PRIMO + PASSI.length;

/** Proprietà aggiornate alla versione corrente; `null` se già aggiornate. L'originale non viene modificato. */
export function migra(fm: Dati, da: number, passi: Passo[] = PASSI): Dati | null {
  const nuovo = structuredClone(fm);
  for (const passo of passi.slice(Math.max(0, da - PRIMO))) passo(nuovo);
  return JSON.stringify(nuovo) === JSON.stringify(fm) ? null : nuovo;
}
