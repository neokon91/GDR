/** @file Pannello di vendita di una bottega. */
import { useState } from "preact/hooks";
import { basta, ritocca } from "../cuore/bottega";
import { conMigliaia, scriviSomme, type Somma } from "../cuore/cassa";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Aggiungi, Icona, LinkNota } from "./comuni";

const PASSO = 10,
  LIMITE = 50;
const detto = (s: Somma) => `${conMigliaia(s.quante)} ${s.che}`;
/** Quello che c'è in vendita: chi lo prende lo dice un clic, e la cassa paga. */
export function BancoVendita({ p, nota }: { p: Nucleo; nota: Nota }) {
  const { botteghe, cassa } = p,
    tutte = botteghe.tutte(),
    suo = botteghe.diSolito(nota);
  const [quale, setQuale] = useState(suo?.id ?? ""),
    [ritocco, setRitocco] = useState(0),
    [paga, setPaga] = useState(true);
  const merce = botteghe.merce(nota),
    gruppo = p.indice.gruppo(),
    valori = p.config.modulo?.regole.monete ?? {},
    scelta = tutte.find((b) => b.id === quale),
    resta = cassa.resta(),
    vendono = merce.length && gruppo.length ? botteghe.daRivendere() : [];
  const conRitocco = (s: Somma, verso = 1) => ritocca(s, 1 + (verso * ritocco) / 100, valori);
  return (
    <div class="gdr-bottega">
      {tutte.length > 0 && p.contenuti.voci().length > 0 && (
        <div class="gdr-riga">
          <select
            class="dropdown"
            aria-label="Che bottega è"
            value={quale}
            onChange={(e) => setQuale(e.currentTarget.value)}
          >
            <option value="">Che bottega è?</option>
            {tutte.map((b) => (
              <option key={b.id} value={b.id}>
                {b.nome}
              </option>
            ))}
          </select>
          <button
            class="gdr-piccolo"
            disabled={!scelta}
            title="Rinnova l'assortimento dal catalogo. Gli articoli aggiunti a mano restano."
            onClick={() => scelta && void p.annulla.insieme(() => botteghe.rifornisci(nota, scelta))}
          >
            <Icona nome="dices" /> {merce.length ? "Rinnova l'assortimento" : "Genera l'assortimento"}
          </button>
        </div>
      )}
      {merce.length > 0 && gruppo.length > 0 && (
        <div class="gdr-riga">
          <span class="gdr-passo">
            <button
              class="gdr-x clickable-icon"
              aria-label="Prezzi più bassi"
              disabled={ritocco <= -LIMITE}
              onClick={() => setRitocco(ritocco - PASSO)}
            >
              <Icona nome="minus" />
            </button>
            <b>{ritocco ? `Prezzi ${ritocco > 0 ? "+" : "−"}${Math.abs(ritocco)}%` : "Prezzi normali"}</b>
            <button
              class="gdr-x clickable-icon"
              aria-label="Prezzi più alti"
              disabled={ritocco >= LIMITE}
              onClick={() => setRitocco(ritocco + PASSO)}
            >
              <Icona nome="plus" />
            </button>
          </span>
          <label class="gdr-piano">
            <input type="checkbox" checked={paga} onChange={(e) => setPaga(e.currentTarget.checked)} /> Paga la cassa (
            {resta.length ? scriviSomme(resta) : "vuota"})
          </label>
        </div>
      )}
      {gruppo.length > 0 && merce.some((x) => !x.consuma && x.merce.quanti !== 0) && (
        <p class="gdr-piano">Accanto al prezzo, scegli chi compra.</p>
      )}
      {merce.map((x) => {
        const { nome, quanti } = x.merce,
          prezzo = x.merce.prezzo ? conRitocco(x.merce.prezzo) : null,
          { o, voce } = p.contenuti.oggetto(nome),
          finito = quanti === 0;
        const compra = (chi: Nota | null) => void botteghe.compra(nota, x, chi, paga ? prezzo : null);
        return (
          <div key={x.riga} class={`gdr-riga gdr-merce ${finito ? "gdr-fatta" : ""}`}>
            <span class="gdr-riga-testo">
              {o ? (
                <LinkNota p={p} nota={o} da={nota.file.path} />
              ) : voce ? (
                <button class="gdr-lieve gdr-nome" onClick={() => p.contenuti.consulta(voce)}>
                  {nome}
                </button>
              ) : (
                nome
              )}{" "}
              {quanti !== undefined && <small>{finito ? "finito" : `×${quanti}`}</small>}
            </span>
            {prezzo && (
              <b
                class={paga && !basta(resta, prezzo, valori) ? "gdr-errore" : ""}
                title={paga && !basta(resta, prezzo, valori) ? "Fondi insufficienti nella cassa del gruppo" : ""}
              >
                {detto(prezzo)}
              </b>
            )}
            {!finito &&
              (x.consuma ? (
                prezzo && (
                  <button class="gdr-piccolo" aria-label={`Acquista ${nome}`} onClick={() => compra(null)}>
                    Acquista
                  </button>
                )
              ) : (
                <span class="gdr-chi-prende">
                  {gruppo.map((g) => (
                    <button
                      key={g.file.path}
                      class="gdr-piccolo"
                      aria-label={`${g.nome} compra ${nome}`}
                      onClick={() => compra(g)}
                    >
                      {g.nome}
                    </button>
                  ))}
                </span>
              ))}
            <button
              class="gdr-x clickable-icon"
              aria-label={`Rimuovi dalla vendita: ${nome}`}
              onClick={() => void p.annulla.insieme(() => botteghe.togli(nota, x.riga))}
            >
              <Icona nome="x" />
            </button>
          </div>
        );
      })}
      <Aggiungi
        p={p}
        id={nota.file.path + "merce"}
        etichetta="Es. una mappa della costa, 5 mo"
        fatto={(t) => void p.annulla.insieme(() => botteghe.aggiungi(nota, t))}
      />
      {vendono.length > 0 && (
        <details>
          <summary>Il gruppo vende</summary>
          {vendono.map((x) => {
            const prezzo = conRitocco(x.prezzo, -1);
            return (
              <div key={x.chi.file.path + x.oggetto.file.path} class="gdr-riga gdr-merce">
                <span class="gdr-riga-testo">
                  <LinkNota p={p} nota={x.oggetto} da={nota.file.path} />{" "}
                  <small>
                    di {x.chi.nome}
                    {x.quanti > 1 && ` ×${x.quanti}`}
                  </small>
                </span>
                <button
                  class="gdr-piccolo"
                  aria-label={`${x.chi.nome} vende ${x.oggetto.nome}`}
                  onClick={() => void botteghe.vendi(nota, x, prezzo)}
                >
                  Vende a {detto(prezzo)}
                </button>
              </div>
            );
          })}
        </details>
      )}
    </div>
  );
}
