import { render } from "preact";
import { useState } from "preact/hooks";
import { senzaLink } from "../cuore/modello";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import { Icona, LinkNota, Sezione, useMondo } from "./comuni";
import { Riparo } from "./riparo";
import { Gioca, leggiSessione, useBlocco } from "./sessione";
import { useAtlas } from "./tavolo";

/** Quello che serve di chi hai davanti: come si comporta, che cosa vuole, dove è debole. */
const PRESENTA = ["in_breve", "modi", "vuole", "comportamento", "tattica", "debolezza"];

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
