/** @file Trasferimento del cursore ai campi mostrati al posto di un pulsante. */
import type Nucleo from "../main";

const CASELLE = 'input:not([type="checkbox"], [type="radio"], [type="range"], [type="file"]), textarea';
/** Tempo necessario al solo aggiornamento del componente. */
const DOPO = 40;

export function segueIlClic(p: Nucleo, doc: Document) {
  p.registerDomEvent(
    doc,
    "click",
    (e) => {
      const bottone = (e.target as Element | null)?.closest?.<HTMLElement>(".gdr button"),
        radice = bottone?.closest<HTMLElement>(".gdr");
      if (!bottone || !radice) return;
      const prima = new Set(radice.querySelectorAll(CASELLE));
      doc.defaultView?.setTimeout(() => {
        // Le linguette sono escluse, perché il cambio di contenuto non richiede lo spostamento del cursore.
        if (bottone.isConnected || !radice.isConnected || doc.activeElement?.matches(`.gdr :is(${CASELLE}, select)`))
          return;
        const nuova = [...radice.querySelectorAll<HTMLElement>(CASELLE)].find((x) => !prima.has(x) && x.isShown());
        nuova?.focus();
      }, DOPO);
    },
    { capture: true },
  );
}
