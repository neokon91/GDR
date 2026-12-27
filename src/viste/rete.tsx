import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { disponi, piuLegate, unisci, type Arco } from "../cuore/grafo";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { iniziali } from "./volto";
import { Icona, LinkNota } from "./comuni";

const TIPI = ["fazione", "personaggio"];
/** Su un foglio stretto ci stanno meno nomi, scritti più grandi. */
const LARGO = { w: 1000, h: 680, carattere: 17, quante: 40 },
  STRETTO = { w: 420, h: 620, carattere: 15, quante: 16 };
const CORTO = 22;
/** Quanto è grande un volto. */
const R = 22;
const breve = (s: string) => (s.length > CORTO ? `${s.slice(0, CORTO - 1)}…` : s);

/** Chi sta con chi, e chi contro: fazioni e personaggi. Un clic su un nome mostra solo i suoi rapporti. */
export function Rete({ p }: { p: Nucleo }) {
  const [centro, setCentro] = useState(""),
    [soloFazioni, setSoloFazioni] = useState(false),
    [stretta, setStretta] = useState(false),
    r = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = r.current;
    if (!el) return;
    const o = new ResizeObserver(() => setStretta(el.clientWidth > 0 && el.clientWidth < 600));
    o.observe(el);
    return () => o.disconnect();
  }, []);
  const misura = stretta ? STRETTO : LARGO;
  const note = new Map(
    p.indice
      .tutte()
      .filter((n) => (soloFazioni ? n.tipo === "fazione" : TIPI.includes(n.tipo)))
      .map((n) => [n.file.path, n]),
  );
  const tutti = unisci(
    [...note.values()].flatMap((n) =>
      p.indice.legami(n).flatMap((l): Arco[] =>
        l.inversa || l.finito || !l.altra || !note.has(l.altra.file.path)
          ? []
          : [
              {
                a: n.file.path,
                b: l.altra.file.path,
                tono: l.relazione.tono,
                nomi: [`${n.nome} · ${l.etichetta.toLowerCase()} · ${l.altra.nome}`],
              },
            ],
      ),
    ),
  );
  const nota = note.get(centro);
  const suoi = nota ? tutti.filter((x) => x.a === centro || x.b === centro) : tutti;
  const visti = nota
    ? [centro, ...piuLegate(suoi, misura.quante).filter((x) => x !== centro)]
    : piuLegate(suoi, misura.quante);
  // In pochi, un foglio basso: vicini si legge meglio.
  const foglio = { ...misura, h: Math.min(misura.h, 240 + visti.length * (stretta ? 40 : 30)) };
  const dentro = new Set(visti);
  const archi = (nota ? tutti : suoi).filter((x) => dentro.has(x.a) && dentro.has(x.b));
  // Il disegno costa: si rifà solo quando cambiano le note o le linee.
  const chiave = `${foglio.w}|${foglio.h}|${visti.join("|")}|${archi.map((x) => `${x.a}>${x.b}`).join("|")}`;
  const posti = useMemo(() => disponi(visti, archi, foglio.w, foglio.h, foglio.carattere * 5), [chiave]);
  const quanti = new Set(tutti.flatMap((x) => [x.a, x.b])).size;
  const nodo = (n: Nota) => {
    const { x, y } = posti.get(n.file.path)!,
      figura = p.note.figura(n),
      apri = () => setCentro(n.file.path === centro ? "" : n.file.path);
    return (
      <g
        key={n.file.path}
        class={`gdr-nodo gdr-nodo-${n.tipo} ${n.file.path === centro ? "gdr-centro" : ""}`}
        role="button"
        tabindex={0}
        aria-label={n.nome}
        aria-pressed={n.file.path === centro}
        transform={`translate(${x} ${y})`}
        onClick={apri}
        onKeyDown={(e) => {
          if (e.key !== "Enter" && e.key !== " ") return;
          e.preventDefault();
          apri();
        }}
      >
        <title>{n.nome}</title>
        {n.tipo === "fazione" ? <rect x={-R} y={-R} width={R * 2} height={R * 2} rx="7" /> : <circle r={R} />}
        {figura ? (
          <image
            href={figura}
            {...{ x: -R + 3, y: -R + 3, width: R * 2 - 6, height: R * 2 - 6 }}
            preserveAspectRatio={n.tipo === "fazione" ? "xMidYMid meet" : "xMidYMin slice"}
            style={{ clipPath: n.tipo === "fazione" ? "none" : "circle(50%)" }}
          />
        ) : (
          <text class="gdr-sigla" y={R * 0.32} text-anchor="middle" font-size={R * 0.9}>
            {iniziali(n.nome)}
          </text>
        )}
        <text y={R + foglio.carattere + 3} text-anchor="middle" font-size={foglio.carattere}>
          {breve(n.nome)}
        </text>
      </g>
    );
  };
  return (
    <div ref={r} class="gdr-rete">
      <div class="gdr-riga">
        {nota ? (
          <>
            <LinkNota p={p} nota={nota} />
            <button class="gdr-piccolo" onClick={() => setCentro("")}>
              <Icona nome="arrow-left" /> Tutti
            </button>
          </>
        ) : (
          <label>
            <input
              type="checkbox"
              checked={soloFazioni}
              onChange={(e) => (setSoloFazioni(e.currentTarget.checked), setCentro(""))}
            />{" "}
            Solo le fazioni
          </label>
        )}
        <span class="gdr-legenda">
          <i class="gdr-amico" /> alleati <i class="gdr-ostile" /> nemici <i /> altri rapporti
        </span>
      </div>
      {archi.length ? (
        <svg viewBox={`0 -6 ${foglio.w} ${foglio.h + 26}`} role="group" aria-label="Mappa dei rapporti">
          {archi.map((x) => {
            const a = posti.get(x.a)!,
              b = posti.get(x.b)!;
            return (
              <line key={`${x.a}>${x.b}`} class={x.tono && `gdr-${x.tono}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y}>
                <title>{x.nomi.join("\n")}</title>
              </line>
            );
          })}
          {visti.map((id) => nodo(note.get(id)!))}
        </svg>
      ) : (
        <p class="gdr-piano">
          Nessun rapporto da mostrare. Collega {soloFazioni ? "le fazioni" : "personaggi e fazioni"} fra loro dal fondo
          delle note.
        </p>
      )}
      {!nota && quanti > visti.length && (
        <p class="gdr-piano">
          Ci sono i {visti.length} con più rapporti, su {quanti}. Cliccane uno per vedere tutti i suoi.
        </p>
      )}
      {nota && <ul>{suoi.flatMap((x) => x.nomi.map((n) => <li key={n}>{n}</li>))}</ul>}
    </div>
  );
}
