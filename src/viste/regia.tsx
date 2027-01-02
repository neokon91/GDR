/** @file Pannello della sessione sovrapposto alla mappa di Atlas. */
import { render } from "preact";
import { useState } from "preact/hooks";
import { senzaLink } from "../cuore/modello";
import { lista, oggetto, testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Icona, LinkNota, Md, Sezione, useMondo } from "./comuni";
import { Farebbe, PannelloTrattativa, Pensa } from "./incontro";
import { TiriIncontro } from "./meccaniche";
import { Tratti } from "./profilo";
import { Riparo } from "./riparo";
import { Gioca, leggiSessione, useBlocco } from "./sessione";
import { Colpo } from "./sfida";
import { useAtlas } from "./tavolo";

/** Dati essenziali di un personaggio: comportamento, obiettivi, debolezze. */
const PRESENTA = [
  "in_breve",
  "modi",
  "istinto",
  "obiettivo",
  "comportamento",
  "argomenti_efficaci",
  "motivi_irritazione",
  "tattica",
  "debolezza",
];

/** Assi con i valori più estremi, in una riga. */
function Carattere({ p, nota }: { p: Nucleo; nota: Nota }) {
  const tipo = p.config.tipo(nota.tipo);
  return tipo ? <Tratti p={p} tipo={tipo} fm={nota.fm} /> : null;
}

/** Valori usati a ogni turno: difesa e attacchi. */
function Turno({ p, nota }: { p: Nucleo; nota: Nota }) {
  const g = p.qui.numeri(nota);
  if (g.ca === undefined) return null;
  const capi = [`**CA** ${testo(g.ca)}`, testo(g.velocita) && `**Velocità** ${testo(g.velocita)}`].filter(Boolean);
  const mosse = [...lista(g.azioni), ...lista(g.azioni_bonus), ...lista(g.reazioni)].map(oggetto);
  const righe = mosse.filter((x) => testo(x.nome)).map((x) => `- **${testo(x.nome)}** ${testo(x.testo)}`);
  return <Md p={p} path={nota.file.path} classe="gdr-turno" testo={[capi.join(", "), "", ...righe].join("\n")} />;
}

/** Pannello della sessione sulla mappa di Atlas. */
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
                  {n.fm.genere !== "giocante" && <Turno p={p} nota={n} />}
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
          {dati && <Gioca {...leggiSessione(p, nota, dati)} davanti={presenti} />}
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
