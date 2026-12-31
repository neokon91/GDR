/** @file Risorse a consumo di un personaggio. */
import { useState } from "preact/hooks";
import { leggiRisorsa, risorseDi } from "../cuore/attivita";
import { numero, oggetto, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import { Aggiungi, Icona } from "./comuni";

type Props = { p: Nucleo; path: string; dati: Dati; scrivi: (chiave: string, v: unknown) => unknown };
/** Quello che si spende e torna riposando: della classe, e quello che ci si aggiunge. */
export function Risorse({ p, path, dati, scrivi }: Props) {
  const [nuova, setNuova] = useState(false),
    rr = risorseDi(p.contenuti.voci(), dati);
  const usa = (nome: string, n: number) => {
    const u = Object.fromEntries(
      Object.entries({ ...oggetto(dati.risorse_usate), [nome]: n }).filter(([, x]) => (numero(x) ?? 0) > 0),
    );
    scrivi("risorse_usate", Object.keys(u).length ? u : null);
  };
  const togli = (nome: string) => {
    const { [nome]: _via, ...altre } = oggetto(dati.risorse);
    scrivi("risorse", Object.keys(altre).length ? altre : null);
  };
  return (
    <section class="gdr-magia">
      {rr.length > 0 && <h3>Risorse</h3>}
      <div class="gdr-slot">
        {rr.map((r) => (
          <span key={r.nome} role="group" aria-label={`${r.nome}: ${r.quante - r.usate} su ${r.quante}`}>
            <small>
              {r.nome}
              {r.dado && ` (${r.dado})`}
            </small>
            {r.quante > 6 ? (
              // Venti pallini non si contano: meglio un numero.
              <span class="gdr-passo">
                <button
                  class="gdr-x clickable-icon"
                  aria-label={`${r.nome}: spendi 1`}
                  disabled={r.usate >= r.quante}
                  onClick={() => usa(r.nome, r.usate + 1)}
                >
                  <Icona nome="minus" />
                </button>
                <b>
                  {r.quante - r.usate}/{r.quante}
                </b>
                <button
                  class="gdr-x clickable-icon"
                  aria-label={`${r.nome}: recupera 1`}
                  disabled={!r.usate}
                  onClick={() => usa(r.nome, r.usate - 1)}
                >
                  <Icona nome="plus" />
                </button>
              </span>
            ) : (
              Array.from({ length: r.quante }, (_, i) => {
                const libera = i < r.quante - r.usate;
                return (
                  <button
                    key={i}
                    class={libera ? "gdr-libero" : ""}
                    aria-label={`${r.nome}: ${libera ? "usa" : "recupera"}`}
                    onClick={() => usa(r.nome, r.usate + (libera ? 1 : -1))}
                  />
                );
              })
            )}
            {r.sua && (
              <button class="gdr-x clickable-icon" aria-label={`Rimuovi ${r.nome}`} onClick={() => togli(r.nome)}>
                <Icona nome="x" />
              </button>
            )}
          </span>
        ))}
        {!nuova && (
          <button class="gdr-lieve gdr-piccolo gdr-altra" onClick={() => setNuova(true)}>
            <Icona nome="plus" /> Risorsa
          </button>
        )}
      </div>
      {nuova && (
        <Aggiungi
          p={p}
          id={`${path}|risorsa`}
          etichetta="Nome e quantità, es. Punti fortuna 3"
          fatto={(t) => {
            const r = leggiRisorsa(t);
            if (r) scrivi("risorse", { ...oggetto(dati.risorse), [r[0]]: r[1] });
          }}
        />
      )}
    </section>
  );
}
