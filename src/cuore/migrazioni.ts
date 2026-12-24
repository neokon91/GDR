// MIGRAZIONI: quando il modello dati cambia, le note già scritte si adeguano da sole. Ogni passo porta le proprietà di
// una nota da una versione alla successiva; quello che non conosce lo lascia dov'è.
import { lista, testo, type Dati } from "./valori";

type Passo = (fm: Dati) => void;
/** `PASSI[0]` porta dalla versione 1 alla 2, e così via: non si toglie e non si riordina mai niente. */
const PASSI: Passo[] = [
  // 2: chi gioca si dice col ruolo nella storia, non più con una spunta.
  (fm) => {
    if (fm.tipo !== "personaggio" || !("giocante" in fm)) return;
    if (fm.giocante === true) fm.genere ??= "giocante";
    delete fm.giocante;
  },
  // 3: una fazione non ha più una «prossima mossa»: è il primo dei suoi obiettivi in corso.
  (fm) => {
    const mossa = fm.tipo === "fazione" ? testo(fm.mossa) : "";
    if (!mossa) return;
    fm.progetti = [mossa, ...lista(fm.progetti)];
    delete fm.mossa;
  },
  // 4: le note restano uguali; culture, popoli e leggi si accendono per tutti (lo fa `aggiornaModello`).
  () => {},
  // 5: la nota del mondo diventa una voce, col blocco in fondo (lo mette `aggiornaModello`).
  () => {},
  // 6: le copie di sicurezza smettono di essere note (lo fa `aggiornaModello`).
  () => {},
];
/** La versione del modello di questo plugin. */
export const MODELLO = PASSI.length + 1;

/** Le proprietà aggiornate da questa versione a oggi; null se vanno già bene. L'originale non si tocca. */
export function migra(fm: Dati, da: number, passi: Passo[] = PASSI): Dati | null {
  const nuovo = structuredClone(fm);
  for (const passo of passi.slice(Math.max(0, da - 1))) passo(nuovo);
  return JSON.stringify(nuovo) === JSON.stringify(fm) ? null : nuovo;
}
