// Le mosse proposte per le fazioni: si conferma, se ne chiede un'altra, si scarta.
import { useState } from "preact/hooks";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import type { Proposta } from "../servizi/mosse";
import { ConLink, Icona, LinkNota } from "./comuni";

const TITOLO = "**Turno delle fazioni.**";
export function MosseProposte(props: {
  p: Nucleo;
  path: string;
  vicine: Nota[];
  lontane: Nota[];
  /** Se in questa sessione qualche mossa è già stata confermata. */
  fatto: boolean;
  annota: (t: string) => void;
}) {
  const { p, path, vicine, lontane, fatto, annota } = props;
  const [ora, setOra] = useState((p.schermo.mosse.get(path) as Proposta[] | undefined) ?? null);
  // Confermare riscrive il blocco, e Obsidian lo ridisegna da capo: le altre proposte si tengono fuori.
  const metti = (x: Proposta[]) => {
    p.schermo.mosse.set(path, x);
    setOra(x);
  };
  const conferma = async (quali: Proposta[]) => {
    metti((ora ?? []).filter((x) => !quali.includes(x)));
    const righe = await p.mosse.conferma(quali);
    if (righe.length) annota([...(fatto ? [] : [TITOLO]), ...righe].join("\n\n"));
  };
  const cambia = (x: Proposta) => {
    const n = p.indice.nota(x.path),
      mossa = n && p.mosse.una(n, x.mossa.testo);
    if (mossa) metti((ora ?? []).map((y) => (y === x ? { ...x, mossa } : y)));
  };
  return (
    <>
      <div class="gdr-riga">
        <button class="gdr-piccolo" onClick={() => metti(p.mosse.proponi(vicine, lontane))}>
          <Icona nome="dices" /> {ora || fatto ? "Proponi altre mosse" : "Proponi le mosse"}
        </button>
        {!!ora && ora.length > 1 && (
          <button class="gdr-piccolo" onClick={() => void conferma(ora)}>
            <Icona nome="check-check" /> Conferma tutte
          </button>
        )}
      </div>
      {!ora && <p class="gdr-piano">Nulla cambia nelle note finché una mossa non viene confermata.</p>}
      {ora?.map((x) => {
        const n = p.indice.nota(x.path);
        return (
          n && (
            <div key={x.path} class="gdr-proposta">
              <div>
                <LinkNota p={p} nota={n} da={path} />
                <p>
                  <ConLink p={p} testo={`${x.mossa.testo}.`} da={path} />
                </p>
              </div>
              <span class="gdr-riga">
                <button class="gdr-piccolo" onClick={() => void conferma([x])}>
                  <Icona nome="check" /> Conferma
                </button>
                <button class="gdr-x clickable-icon" aria-label={`${n.nome}: un'altra mossa`} onClick={() => cambia(x)}>
                  <Icona nome="refresh-cw" />
                </button>
                <button
                  class="gdr-x clickable-icon"
                  aria-label={`${n.nome}: scarta`}
                  onClick={() => metti(ora.filter((y) => y !== x))}
                >
                  <Icona nome="x" />
                </button>
              </span>
            </div>
          )
        );
      })}
    </>
  );
}
