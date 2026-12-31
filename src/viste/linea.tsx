/** @file Linea del tempo grafica. */
import { useEffect, useRef, useState } from "preact/hooks";
import { leggiData } from "../cuore/calendario";
import { incorsia, scala } from "../cuore/linea";
import type { cronologia } from "../cuore/tempo";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { NotaDatata } from "../servizi/tempo";
import { Icona } from "./comuni";

const CARTA = 172,
  ALTA = 58,
  PASSO = ALTA + 10,
  MARGINE = 28,
  EPOCA = 26,
  ASSE = 56;
const TINTE = ["orange", "cyan", "purple", "pink", "yellow", "blue"];
/** Una persona può nascere e morire sulla stessa linea: il nome non basta a distinguere i due momenti. */
const id = (n: NotaDatata) => n.file.path + (n.cosa ? `#${n.cosa}` : "");
type Datate = ReturnType<typeof cronologia<NotaDatata>>["datate"];

/**
 * La storia del mondo su un asse che scorre. Le epoche sono fasce colorate su tutta l'altezza; i fatti stanno sopra e sotto
 * l'asse, col filo che scende al loro giorno; un arco unisce un fatto a quello che ha causato.
 */
export function Linea({ p, datate }: { p: Nucleo; datate: Datate }) {
  const el = useRef<HTMLDivElement>(null),
    [sopra, setSopra] = useState(""),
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
  const fasce = incorsia(
    epoche.map((e) => ({
      giorno: e.da,
      largo: Math.max((e.a === null ? s.larga : s.x(e.a)) - s.x(e.da) - 10, 0),
      cosa: e,
    })),
    s.x,
  );
  // Uno sopra e uno sotto: su ogni lato c'è il doppio dello spazio.
  const lato = (k: number) =>
    incorsia(
      punti.filter((_, i) => i % 2 === k).map(({ nota, data }) => ({ giorno: data.giorno, largo: CARTA, cosa: nota })),
      s.x,
    );
  const su = lato(0),
    giu = lato(1),
    larga = Math.max(s.larga + 60, ...[...su.posti, ...giu.posti].map((q) => q.x + CARTA)) + MARGINE * 2,
    testa = fasce.corsie * (EPOCA + 4) + 14,
    asse = testa + su.corsie * PASSO + ASSE / 2,
    alta = asse + ASSE / 2 + giu.corsie * PASSO + 22,
    xOggi = oggi === null ? null : s.x(oggi) + MARGINE;
  const carte = [
      ...su.posti.map((q) => ({ ...q, y: asse - ASSE / 2 - (q.corsia + 1) * PASSO + 8, su: true })),
      ...giu.posti.map((q) => ({ ...q, y: asse + ASSE / 2 + q.corsia * PASSO, su: false })),
    ],
    dove = new Map(carte.map((q) => [id(q.cosa), q]));
  const cause = carte.flatMap(({ cosa, x }) =>
    p.qui.verso(cosa, "causa").flatMap((n) => {
      const b = dove.get(n.file.path);
      return b && b.x !== x ? [{ a: id(cosa), b: n.file.path, da: x + MARGINE, al: b.x + MARGINE }] : [];
    }),
  );
  const legati = new Set(cause.flatMap((k) => (k.a === sopra ? [k.b] : k.b === sopra ? [k.a] : []))),
    lontano = (chi: string) => (legati.size && chi !== sopra && !legati.has(chi) ? "gdr-lontano" : "");
  // Si apre su oggi: quello che è successo da poco è quello che serve.
  useEffect(() => {
    if (el.current && xOggi !== null) el.current.scrollLeft = xOggi - el.current.clientWidth * 0.6;
  }, [xOggi, datate.length]);
  const tinta = (n: NotaDatata) => ({
    "--gdr-tinta": `var(--color-${p.config.tipo(n.tipo)?.scheda.colore || "purple"})`,
  });
  return (
    <div class="gdr-linea" ref={el} tabIndex={0} aria-label="Linea del tempo, scorre in orizzontale">
      <div style={{ width: `${larga}px`, height: `${alta}px` }}>
        {fasce.posti.map(({ cosa: e, x, corsia }, i) => {
          const w = Math.max((e.a === null ? larga - MARGINE - x : s.x(e.a) - x) - 2, 60),
            stile = {
              left: `${x + MARGINE}px`,
              width: `${w}px`,
              "--gdr-tinta": `var(--color-${TINTE[i % TINTE.length]})`,
            };
          return [
            <div
              key={`${e.nota.file.path}#fascia`}
              class={`gdr-fascia ${e.a === null ? "gdr-aperta" : ""}`}
              style={{ ...stile, top: `${corsia * (EPOCA + 4) + EPOCA / 2}px` }}
            />,
            <button
              key={e.nota.file.path}
              class="gdr-epoca"
              style={{ ...stile, top: `${corsia * (EPOCA + 4)}px`, height: `${EPOCA}px` }}
              title={`${e.nota.nome}: ${e.nota.data}${e.nota.fm.fine ? `, ${testo(e.nota.fm.fine)}` : ""}`}
              onClick={() => void p.note.apri(e.nota.file)}
            >
              <span>
                {e.nota.nome}{" "}
                <small>
                  {e.nota.data}–{testo(e.nota.fm.fine) || "oggi"}
                </small>
              </span>
            </button>,
          ];
        })}
        {xOggi !== null && <div class="gdr-domani" style={{ left: `${xOggi}px`, top: `${testa - 6}px` }} />}
        <div class="gdr-asse" style={{ top: `${asse - 1.5}px` }} />
        <svg width={larga} height={alta} aria-hidden="true">
          {carte.map(({ cosa: n, x, y, su: alto }) => (
            <g key={id(n)} style={tinta(n)} class={lontano(id(n))}>
              <path d={`M${x + MARGINE} ${alto ? y + ALTA : y}V${asse}`} />
              <circle cx={x + MARGINE} cy={asse} r="6" />
            </g>
          ))}
          {cause.map((k) => (
            <path
              key={`${k.a}>${k.b}`}
              class={`gdr-causa ${legati.size && k.a !== sopra && k.b !== sopra ? "gdr-lontano" : ""}`}
              d={`M${k.da} ${asse}Q${(k.da + k.al) / 2} ${asse - Math.min(ASSE - 10, 16 + Math.abs(k.al - k.da) * 0.2)} ${k.al - 7} ${asse - 3}`}
            />
          ))}
        </svg>
        {s.salti.map((j) => (
          <small key={j.x} class="gdr-salto" style={{ left: `${j.x + MARGINE}px`, top: `${asse - 9}px` }}>
            {j.anni} anni
          </small>
        ))}
        {xOggi !== null && (
          <div class="gdr-linea-oggi" style={{ left: `${xOggi}px`, top: `${testa - 6}px` }}>
            <small>Oggi</small>
          </div>
        )}
        {carte.map(({ cosa: n, x, y }) => (
          <button
            key={id(n)}
            class={`gdr-momento ${lontano(id(n))}`}
            data-tipo={n.tipo}
            style={{
              ...tinta(n),
              left: `${x + MARGINE - 12}px`,
              top: `${y}px`,
              width: `${CARTA}px`,
              height: `${ALTA}px`,
            }}
            title={testo(n.fm.in_breve) || n.nome}
            onPointerEnter={(e) => e.pointerType === "mouse" && setSopra(id(n))}
            onPointerLeave={() => setSopra("")}
            onFocus={() => setSopra(id(n))}
            onBlur={() => setSopra("")}
            onClick={() => void p.note.apri(n.file)}
          >
            <Icona nome={p.config.tipo(n.tipo)?.icona ?? "circle"} />
            <span>
              <b>{n.nome}</b>
              <small>
                {n.data}
                {n.cosa && `, ${n.cosa}`}
              </small>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
