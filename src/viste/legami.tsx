import { useState } from "preact/hooks";
import type Nucleo from "../main";
import { relazioniFra } from "../cuore/modello";
import type { Legame } from "../servizi/indice";
import { Icona, LinkNota, useMondo } from "./comuni";

/** I legami di una nota. L'inverso non è scritto da nessuna parte: si ricava. */
export function Legami({ p, path }: { p: Nucleo; path: string }) {
  useMondo(p);
  const nota = p.indice.nota(path);
  if (!nota) return null;
  const legami = p.indice.legami(nota),
    citate = p.indice.citate(nota).flatMap((c) => {
      const versi = relazioniFra(p.config.modello, nota.tipo, c.tipo);
      return versi.length ? [{ nota: c, versi }] : [];
    }),
    gruppi = [...new Set(legami.map((l) => l.etichetta))];
  return (
    <div class="gdr gdr-legami">
      <div class="gdr-testa">
        <h2 class="gdr-titolo">Legami</h2>
        <button onClick={() => p.legami.collega(nota)}>
          <Icona nome="link" /> Collega
        </button>
      </div>
      {!legami.length && (
        <p class="gdr-piano">
          Ancora nessuno. Cita un'altra nota nel testo con <code>[[</code> e qui ti propongo come collegarle.
        </p>
      )}
      <dl class="gdr-campi">
        {gruppi.map((g) => (
          <div key={g}>
            <dt>{g}</dt>
            <dd class="gdr-riga">
              <Gruppo p={p} path={path} legami={legami.filter((l) => l.etichetta === g)} />
            </dd>
          </div>
        ))}
      </dl>
      {citate.length > 0 && (
        <div class="gdr-citate">
          <p class="gdr-piano">Citati nel testo: scegli la relazione</p>
          {citate.map(({ nota: c, versi }) => (
            <div key={c.file.path} class="gdr-riga">
              <LinkNota p={p} nota={c} da={path} />
              {versi.length > MOLTI && (
                <button class="gdr-piccolo" onClick={() => p.legami.scegliRelazione(nota, c)}>
                  Scegli il rapporto…
                </button>
              )}
              {(versi.length > MOLTI ? [] : versi).map((r) => (
                <button
                  key={r.relazione.id + r.inversa}
                  class="gdr-piccolo"
                  onClick={() => void p.legami.lega(nota, c, r)}
                >
                  {r.nome}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Oltre, una fila di bottoni non si legge più: si sceglie da un elenco con la ricerca. */
const MOLTI = 8;
const PRIMI = 24;
/** I legami con la stessa etichetta. Una capitale può averne centinaia: si mostrano i primi. */
function Gruppo({ p, path, legami }: { p: Nucleo; path: string; legami: Legame[] }) {
  const [tutti, setTutti] = useState(false);
  const visti = tutti ? legami : legami.slice(0, PRIMI);
  return (
    <>
      {visti.map((l) => (
        <Pastiglia key={(l.altra?.file.path ?? l.link) + l.relazione.id} p={p} path={path} l={l} />
      ))}
      {legami.length > visti.length && (
        <button class="gdr-piccolo" onClick={() => setTutti(true)}>
          altri {legami.length - visti.length}
        </button>
      )}
    </>
  );
}
function Pastiglia({ p, path, l }: { p: Nucleo; path: string; l: Legame }) {
  return (
    <span class={`gdr-pastiglia ${l.finito ? "gdr-finito" : ""}`}>
      {l.altra ? (
        <LinkNota p={p} nota={l.altra} da={path} />
      ) : (
        <button class="gdr-lieve" onClick={() => p.finestraCrea(l.link)}>
          {l.link} (da scrivere)
        </button>
      )}
      {l.altra &&
        l.relazione.catena &&
        !l.inversa &&
        p.indice.catena(l.altra, l.relazione).map((x) => (
          <span key={x.file.path} class="gdr-piano">
            › <LinkNota p={p} nota={x} da={path} />
          </span>
        ))}
      {l.motivo && <span class="gdr-motivo">{l.motivo}</span>}
      <button
        class="gdr-x clickable-icon"
        aria-label={`${l.altra?.nome ?? l.link}: ${l.motivo ? "modifica il dettaglio" : "aggiungi ruolo, motivo o durata"}`}
        onClick={() => p.legami.chiediMotivo(l)}
      >
        <Icona nome="pencil" />
      </button>
      <button
        class="gdr-x clickable-icon"
        aria-label={`Scollega ${l.altra?.nome ?? l.link}`}
        onClick={() => void p.legami.scollega(l)}
      >
        <Icona nome="x" />
      </button>
    </span>
  );
}
