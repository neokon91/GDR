/** @file Pannello degli incantesimi. */
import { conSegno } from "../cuore/giocante";
import { numero, oggetto, type Dati } from "../cuore/valori";
import { FinestraIncantesimi } from "../finestre/incantesimi";
import { FinestraLancia } from "../finestre/lancia";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { cdDi, comeSiDice, magiaDi } from "../servizi/magia";
import { Icona } from "./comuni";

type Props = { p: Nucleo; nota: Nota; dati: Dati; scrivi: (chiave: string, v: unknown) => unknown };
export function Magia({ p, nota, dati, scrivi }: Props) {
  const m = magiaDi(p, dati);
  if (!m) return null;
  const cd = cdDi(dati, m.l),
    usati = oggetto(dati.slot_usati),
    gradi = [...new Set(m.suoi.map((x) => x.livello))].sort((a, b) => (a ?? 99) - (b ?? 99));
  const usa = (k: number, n: number) => {
    const nuovi = Object.fromEntries(Object.entries({ ...usati, [k]: n }).filter(([, x]) => numero(x)));
    scrivi("slot_usati", Object.keys(nuovi).length ? nuovi : null);
  };
  return (
    <section class="gdr-magia">
      <div class="gdr-testa">
        <h3>Incantesimi</h3>
        {cd && (
          <span class="gdr-piano">
            CD {cd.cd}, per colpire {conSegno(cd.colpire)}
          </span>
        )}
        <button class="gdr-lieve gdr-piccolo" onClick={() => new FinestraIncantesimi(p, nota).open()}>
          <Icona nome="list-checks" /> {m.suoi.length ? "Cambia incantesimi" : "Scegli incantesimi"}
        </button>
      </div>
      {m.slot.length > 0 && (
        <div class="gdr-slot">
          {m.slot.map(([k, n, spesi]) => (
            <span key={k} role="group" aria-label={`Slot di ${k}º livello: ${n - spesi} su ${n}`}>
              <small>{k}º</small>
              {Array.from({ length: n }, (_, i) => {
                const libero = i < n - spesi;
                return (
                  <button
                    key={i}
                    class={libero ? "gdr-libero" : ""}
                    aria-label={libero ? `Usa uno slot di ${k}º livello` : `Recupera uno slot di ${k}º livello`}
                    onClick={() => usa(k, libero ? spesi + 1 : spesi - 1)}
                  />
                );
              })}
            </span>
          ))}
        </div>
      )}
      {gradi.map((g) => (
        <p key={String(g)} class="gdr-incantesimi">
          <small>{comeSiDice(g)}</small>
          {m.suoi
            .filter((x) => x.livello === g)
            .map((x) =>
              x.voce ? (
                <button key={x.nome} class="gdr-piccolo" onClick={() => new FinestraLancia(p, nota, x.voce!).open()}>
                  {x.nome}
                </button>
              ) : (
                <span key={x.nome}>{x.nome}</span>
              ),
            )}
        </p>
      ))}
    </section>
  );
}
