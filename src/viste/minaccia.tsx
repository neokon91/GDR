import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { LinkNota } from "./comuni";

/** L'orologio di una minaccia, a spicchi. */
function Orologio({ passi, totali }: { passi: number; totali: number }) {
  const p = (i: number) => {
    const a = (i / totali) * 2 * Math.PI - Math.PI / 2;
    return `${50 + 46 * Math.cos(a)} ${50 + 46 * Math.sin(a)}`;
  };
  return (
    <svg class="gdr-orologio" viewBox="0 0 100 100" role="img" aria-label={`${passi} passi su ${totali}`}>
      {totali === 1 ? (
        <circle cx="50" cy="50" r="46" class={passi ? "pieno" : ""} />
      ) : (
        Array.from({ length: totali }, (_, i) => (
          <path key={i} class={i < passi ? "pieno" : ""} d={`M50 50 L${p(i)} A46 46 0 0 1 ${p(i + 1)} Z`} />
        ))
      )}
    </svg>
  );
}
export function Minaccia({ p, m }: { p: Nucleo; m: Nota & { passi: number; totali: number } }) {
  const compiuta = m.passi >= m.totali,
    cosa = testo(compiuta ? m.fm.conseguenza : m.fm.mossa);
  return (
    <div class="gdr-minaccia">
      <Orologio passi={m.passi} totali={m.totali} />
      <div>
        <LinkNota p={p} nota={m} />
        {cosa && (
          <p>
            <b>{compiuta ? "Si compie:" : "Prossima mossa:"}</b> {cosa}
          </p>
        )}
        <div class="gdr-riga">
          <button
            disabled={compiuta}
            onClick={() =>
              void p.note.cambiaFm(m.file, (fm) => {
                fm.passi = m.passi + 1;
              })
            }
          >
            Avanza
          </button>
          <button
            disabled={!m.passi}
            onClick={() =>
              void p.note.cambiaFm(m.file, (fm) => {
                fm.passi = m.passi - 1;
              })
            }
          >
            Indietro
          </button>
        </div>
      </div>
    </div>
  );
}
