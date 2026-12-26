import { useEffect, useRef } from "preact/hooks";
import { leggiData } from "../cuore/calendario";
import { incorsia, scala } from "../cuore/linea";
import type { cronologia } from "../cuore/tempo";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { NotaDatata } from "../servizi/tempo";
import { Icona } from "./comuni";

const ALTA = 44,
  MARGINE = 24;
type Datate = ReturnType<typeof cronologia<NotaDatata>>["datate"];

/** La cronologia come una riga che scorre: le epoche sono fasce, il resto punti, e «oggi» è un segno per tutta l'altezza. */
export function Linea({ p, datate }: { p: Nucleo; datate: Datate }) {
  const el = useRef<HTMLDivElement>(null),
    c = p.config.calendario,
    oggi = p.tempo.oggi();
  const epoche = datate.flatMap(({ nota, data }) => {
      if (nota.tipo !== "epoca") return [];
      const fine = leggiData(c, testo(nota.fm.fine));
      return [{ nota, da: data.giorno, a: fine && fine.giorno > data.giorno ? fine.giorno : null }];
    }),
    punti = datate.filter(({ nota }) => nota.tipo !== "epoca");
  const s = scala(
    [
      ...datate.map((x) => x.data.giorno),
      ...epoche.flatMap((e) => (e.a === null ? [] : [e.a])),
      ...(oggi === null ? [] : [oggi]),
    ],
    c.anno,
  );
  const ultimo = s.larga;
  const fasce = incorsia(
      epoche.map((e) => ({
        giorno: e.da,
        largo: Math.max((e.a === null ? ultimo : s.x(e.a)) - s.x(e.da) - 10, 0),
        cosa: e,
      })),
      s.x,
    ),
    // Una lettera è larga circa sette punti; sotto il nome c'è la data.
    posti = incorsia(
      punti.map(({ nota, data }) => ({
        giorno: data.giorno,
        largo: Math.max(nota.nome.length, nota.data.length) * 7 + 26,
        cosa: nota,
      })),
      s.x,
    );
  const coda = Math.max(0, ...posti.posti.map((x) => x.x + Math.max(x.cosa.nome.length, x.cosa.data.length) * 7 + 26)),
    larga = Math.max(ultimo, coda) + MARGINE * 2,
    sopra = fasce.corsie * 28 + 22;
  const xOggi = oggi === null ? null : s.x(oggi);
  // Si apre su oggi: quello che è successo da poco è quello che serve.
  useEffect(() => {
    if (el.current && xOggi !== null) el.current.scrollLeft = xOggi - el.current.clientWidth * 0.6;
  }, [xOggi, datate.length]);
  return (
    <div class="gdr-linea" ref={el} tabIndex={0} aria-label="Linea del tempo, scorre in orizzontale">
      <div style={{ width: `${larga}px`, height: `${sopra + posti.corsie * ALTA + 12}px` }}>
        {fasce.posti.map(({ cosa: e, x, corsia }) => (
          <button
            key={e.nota.file.path}
            class="gdr-epoca"
            style={{
              left: `${x + MARGINE}px`,
              top: `${corsia * 28}px`,
              width: `${Math.max((e.a === null ? ultimo : s.x(e.a)) - x, 60)}px`,
            }}
            title={`${e.nota.nome}: ${e.nota.data}${e.nota.fm.fine ? `, ${testo(e.nota.fm.fine)}` : ""}`}
            onClick={() => void p.note.apri(e.nota.file)}
          >
            <span>{e.nota.nome}</span>
          </button>
        ))}
        <div class="gdr-asse" style={{ top: `${sopra - 11}px` }} />
        {s.salti.map((j) => (
          <small key={j.x} class="gdr-salto" style={{ left: `${j.x + MARGINE}px`, top: `${sopra - 20}px` }}>
            {j.anni} anni
          </small>
        ))}
        {xOggi !== null && (
          <div class="gdr-linea-oggi" style={{ left: `${xOggi + MARGINE}px` }}>
            <small>Oggi</small>
          </div>
        )}
        {posti.posti.map(({ cosa: n, x, corsia }) => (
          <button
            key={n.file.path}
            class="gdr-momento"
            data-tipo={n.tipo}
            style={{ left: `${x + MARGINE}px`, top: `${sopra + corsia * ALTA}px` }}
            onClick={() => void p.note.apri(n.file)}
          >
            <Icona nome={p.config.tipo(n.tipo)?.icona ?? "circle"} />
            <span>
              {n.nome}
              <small>{n.data}</small>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
