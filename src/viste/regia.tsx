import { render } from "preact";
import { useState } from "preact/hooks";
import { salienti } from "../cuore/assi";
import { senzaLink } from "../cuore/modello";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Icona, LinkNota, Sezione, useMondo } from "./comuni";
import { Farebbe, Pensa, PannelloTrattativa } from "./incontro";
import { TiriIncontro } from "./meccaniche";
import { Colpo } from "./sfida";
import { Riparo } from "./riparo";
import { Gioca, leggiSessione, useBlocco } from "./sessione";
import { useAtlas } from "./tavolo";

/** Quello che serve di chi hai davanti: come si comporta, che cosa vuole, dove è debole. */
const PRESENTA = [
  "in_breve",
  "modi",
  "istinto",
  "vuole",
  "comportamento",
  "convince",
  "irrita",
  "tattica",
  "debolezza",
];

/** I suoi assi più estremi, in una riga: «mente per abitudine, temerario». */
function Carattere({ p, nota }: { p: Nucleo; nota: Nota }) {
  const tratti = salienti(p.config.tipo(nota.tipo)?.campi ?? [], nota.fm);
  return tratti.length ? <p class="gdr-tratti">{tratti.join(", ")}</p> : null;
}

/** La sessione aperta sopra la mappa di Atlas: si spuntano scene e segreti senza lasciare il tavolo. */
function Regia({ p, path, chiudi }: { p: Nucleo; path: string; chiudi: () => void }) {
  useMondo(p);
  useAtlas(p);
  const [aperta, setAperta] = useState(true);
  const dati = useBlocco(p, path, "sessione");
  const nota = p.indice.nota(path);
  if (!nota) return null;
  const presenti = p.atlas.sullaMappa();
  return (
    <div class={`gdr gdr-regia ${aperta ? "" : "gdr-chiusa"}`}>
      <div class="gdr-testa">
        <button class="gdr-lieve" aria-expanded={aperta} onClick={() => setAperta(!aperta)}>
          <Icona nome={aperta ? "chevron-down" : "chevron-up"} /> <b>{nota.nome}</b>
        </button>
        <button class="gdr-x clickable-icon" aria-label="Chiudi la regia" onClick={chiudi}>
          <Icona nome="x" />
        </button>
      </div>
      {aperta && (
        <div class="gdr-regia-corpo">
          {presenti.length > 0 && (
            <Sezione titolo="Sulla mappa">
              {presenti.map((n) => (
                <details key={n.file.path}>
                  <summary>
                    <LinkNota p={p} nota={n} da={path} />
                  </summary>
                  <Carattere p={p} nota={n} />
                  {["personaggio", "creatura"].includes(n.tipo) && n.fm.genere !== "giocante" && (
                    <>
                      <Pensa p={p} nota={n} />
                      <div class="gdr-riga">
                        <TiriIncontro p={p} nota={n} />
                        <PannelloTrattativa p={p} nota={n} subito />
                      </div>
                      <Farebbe p={p} nota={n} />
                    </>
                  )}
                  <Colpo p={p} nota={n} />
                  <dl class="gdr-letti">
                    {p.config
                      .tipo(n.tipo)
                      ?.campi.filter((c) => PRESENTA.includes(c.chiave) && testo(n.fm[c.chiave]))
                      .map((c) => (
                        <div key={c.chiave}>
                          <dt>{c.etichetta}</dt>
                          <dd>{senzaLink(testo(n.fm[c.chiave]))}</dd>
                        </div>
                      ))}
                  </dl>
                </details>
              ))}
            </Sezione>
          )}
          {dati && <Gioca {...leggiSessione(p, nota, dati)} />}
        </div>
      )}
    </div>
  );
}

export const disegnaRegia = (p: Nucleo, el: HTMLElement, path: string, chiudi: () => void) =>
  render(
    <Riparo>
      <Regia p={p} path={path} chiudi={chiudi} />
    </Riparo>,
    el,
  );
