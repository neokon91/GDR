// CURSORE: un bottone che lascia il posto a una casella le lascia anche il cursore. Altrimenti, dentro una nota, quello che si
// scrive subito dopo il clic finisce nel testo.
import type Nucleo from "../main";

const CASELLE = 'input:not([type="checkbox"], [type="radio"], [type="range"], [type="file"]), textarea';
/** Il tempo di ridisegnare il pezzo toccato, non di rileggere la nota. */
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
        // Una linguetta resta dov'è e mostra altre caselle: lì il cursore non lo ha chiesto nessuno.
        if (bottone.isConnected || !radice.isConnected || doc.activeElement?.matches(`.gdr :is(${CASELLE}, select)`))
          return;
        const nuova = [...radice.querySelectorAll<HTMLElement>(CASELLE)].find((x) => !prima.has(x) && x.isShown());
        nuova?.focus();
      }, DOPO);
    },
    { capture: true },
  );
}
