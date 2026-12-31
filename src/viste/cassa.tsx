/** @file Pannello della cassa del gruppo. */
import { useState } from "preact/hooks";
import { conMigliaia, leggiMovimento, scriviSomme } from "../cuore/cassa";
import type Nucleo from "../main";
import { ConLink, Icona, prontoDentro } from "./comuni";

const ULTIME = 5;
/** Saldo e movimenti della cassa; se non utilizzata mostra il solo pulsante di aggiunta. */
export function CassaDelGruppo({ p }: { p: Nucleo }) {
  const [aperta, setAperta] = useState(false),
    [tutte, setTutte] = useState(false),
    [t, setT] = useState("");
  const dove = p.cassa.dove()?.file.path ?? "";
  const righe = p.cassa.righe(),
    resta = p.cassa.resta(),
    scritto = leggiMovimento(t);
  if (!righe.length && !aperta)
    return (
      <button class="gdr-lieve gdr-piccolo gdr-inizio" onClick={() => setAperta(true)}>
        <Icona nome="coins" /> Cassa del gruppo
      </button>
    );
  const segna = (verso: 1 | -1) => {
    if (!scritto) return;
    setT("");
    void p.annulla.insieme(() => p.cassa.segna({ ...scritto, quante: verso * Math.abs(scritto.quante) }));
  };
  const esempio = p.config.modulo?.regole.monete.mo ? "mo" : "monete";
  return (
    <section class="gdr-cassa">
      <button class="gdr-lieve gdr-inizio" aria-expanded={aperta} onClick={() => setAperta(!aperta)}>
        <Icona nome="coins" /> Cassa del gruppo:{" "}
        <b class={resta.some((x) => x.quante < 0) ? "gdr-errore" : ""}>{resta.length ? scriviSomme(resta) : "vuota"}</b>
      </button>
      {aperta && (
        <>
          <form
            class="gdr-riga"
            ref={prontoDentro}
            onSubmit={(e) => {
              e.preventDefault();
              // Senza segno l'importo è considerato un'entrata.
              segna(scritto && scritto.quante < 0 ? -1 : 1);
            }}
          >
            <input
              type="text"
              aria-label="Una somma e il motivo"
              placeholder={`Es. 30 ${esempio} per la barca`}
              value={t}
              onInput={(e) => setT(e.currentTarget.value)}
            />
            <button type="submit" disabled={!scritto}>
              Entrata
            </button>
            <button type="button" disabled={!scritto} onClick={() => segna(-1)}>
              Spesa
            </button>
          </form>
          {t.trim() && !scritto && (
            <small class="gdr-piano">Indicare prima la somma: «30 {esempio} per la barca».</small>
          )}
          <ul class="gdr-movimenti">
            {[...righe]
              .reverse()
              .slice(0, tutte ? undefined : ULTIME)
              .map((r, i) => {
                const m = leggiMovimento(r);
                return (
                  <li key={`${i}${r}`}>
                    {m ? (
                      <span>
                        <b>
                          {m.quante < 0 ? "−" : "+"}
                          {conMigliaia(Math.abs(m.quante))} {m.che}
                        </b>{" "}
                        <ConLink p={p} testo={m.per} da={dove} />
                      </span>
                    ) : (
                      <span class="gdr-errore">{r}: importo non riconosciuto, escluso dal totale</span>
                    )}
                    <button
                      class="gdr-x clickable-icon"
                      aria-label={`Rimuovi: ${r}`}
                      onClick={() => void p.annulla.insieme(() => p.cassa.togli(r))}
                    >
                      <Icona nome="x" />
                    </button>
                  </li>
                );
              })}
          </ul>
          {righe.length > ULTIME && (
            <button class="gdr-lieve gdr-piccolo" onClick={() => setTutte(!tutte)}>
              {tutte ? "Solo le ultime" : `Tutte e ${righe.length}`}
            </button>
          )}
        </>
      )}
    </section>
  );
}
