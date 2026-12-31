/** @file Riposo lungo: recupero di punti ferita, slot e risorse. */
import { risorseDi } from "../cuore/attivita";
import { numero, oggetto, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "./indice";

/** Valori da aggiornare dopo un riposo lungo e relativa descrizione; `null` se non c'è nulla da recuperare. */
export function riposoLungo(p: Nucleo, dati: Dati): { cambi: Dati; detto: string } | null {
  const pf = numero(dati.pf),
    max = numero(dati.pf_max),
    ferito = pf !== undefined && max !== undefined && pf < max,
    spesi = Object.keys(oggetto(dati.slot_usati)).length > 0,
    usate = risorseDi(p.contenuti.voci(), dati).some((r) => r.usate > 0);
  if (!ferito && !spesi && !usate) return null;
  return {
    cambi: {
      ...(ferito && { pf: max }),
      ...(spesi && { slot_usati: null }),
      ...(usate && { risorse_usate: null }),
    },
    detto: [ferito && `PF a ${max}`, spesi && "recupera gli slot", usate && "recupera le risorse"]
      .filter(Boolean)
      .join(", "),
  };
}
export const riposa = async (p: Nucleo, n: Nota) => {
  const r = riposoLungo(p, p.qui.numeri(n));
  if (r) await p.agganci.tutti(n, r.cambi);
};
