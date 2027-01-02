/** @file Mappa dei rapporti tra fazioni e personaggi. */
import type { RefObject } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { curva, disponi, piuLegate, RAPPORTI, rapportoDi, unisci, type Arco, type Rapporto } from "../cuore/grafo";
import { nomeDa } from "../cuore/modello";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Icona, LinkNota, useNome } from "./comuni";
import { iniziali } from "./volto";

const TIPI = ["fazione", "personaggio"];
/** Limiti per le viste strette: meno nomi, in dimensione maggiore. */
const LARGO = { w: 940, nome: 124, raggio: 25, carattere: 14, quante: 40 },
  STRETTO = { w: 400, nome: 112, raggio: 24, carattere: 14, quante: 16 };
/** Colori delle isole. Verde e rosso sono riservati ad alleati e nemici. */
const TINTE = ["purple", "cyan", "orange", "pink", "blue", "yellow"];

/** Divide i nomi composti su due righe e abbrevia quelli lunghi. */
function righe(nome: string, larga: number): string[] {
  const out: string[] = [];
  for (const x of nome.split(" ")) {
    const ultima = out[out.length - 1];
    if (ultima !== undefined && `${ultima} ${x}`.length <= larga) out[out.length - 1] = `${ultima} ${x}`;
    else out.push(x);
  }
  const due = out.length > 2 ? [out[0]!, `${out[1]}…`] : out;
  return due.map((x) => (x.length > larga + 2 ? `${x.slice(0, larga + 1)}…` : x));
}

type Misure = typeof LARGO;
type Stile = { "--gdr-tinta": string } | undefined;

/** Indica se la vista è stretta, per la scelta delle misure. */
function useStretta(r: RefObject<HTMLElement>): boolean {
  const [stretta, setStretta] = useState(false);
  useEffect(() => {
    const el = r.current;
    if (!el) return;
    const o = new ResizeObserver(() => setStretta(el.clientWidth > 0 && el.clientWidth < 600));
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return stretta;
}

/** Rapporti tra le note indicate, con i tipi presenti e la fazione di ogni personaggio. */
function rapporti(p: Nucleo, note: ReadonlyMap<string, Nota>, solo: Rapporto | "") {
  // Fazione di riferimento: la prima indicata; le altre sono rappresentate da linee.
  const isola = new Map<string, string>();
  const presenti = new Set<Rapporto>();
  const tutti = unisci(
    [...note.values()].flatMap((n) =>
      p.indice.legami(n).flatMap((l): Arco[] => {
        if (l.inversa || l.finito || !l.altra || !note.has(l.altra.file.path)) return [];
        if (l.relazione.id === "fa_parte_di" && n.tipo === "personaggio" && !isola.has(n.file.path))
          isola.set(n.file.path, l.altra.file.path);
        const genere = rapportoDi(l.relazione.id, l.relazione.tono);
        presenti.add(genere);
        if (solo && solo !== genere) return [];
        return [
          {
            a: n.file.path,
            b: l.altra.file.path,
            tono: l.relazione.tono,
            visto: {
              [n.file.path]: l.etichetta.toLowerCase(),
              [l.altra.file.path]: nomeDa(l.relazione, n.tipo, true).toLowerCase(),
            },
            nomi: [`${n.nome} · ${l.etichetta.toLowerCase()} · ${l.altra.nome}`],
          },
        ];
      }),
    ),
  );
  return { tutti, presenti, isola };
}

type PropsNodo = {
  p: Nucleo;
  nota: Nota;
  m: Misure;
  posto: { x: number; y: number };
  scelto: boolean;
  lontano: boolean;
  stile: Stile;
  scegli: () => void;
  indica: (path: string) => void;
};
/** Fazione o personaggio, con immagine o iniziali. */
function Nodo({ p, nota, m, posto, scelto, lontano, stile, scegli, indica }: PropsNodo) {
  const R = m.raggio,
    id = nota.file.path,
    figura = p.note.figura(nota),
    fazione = nota.tipo === "fazione";
  return (
    <g
      class={`gdr-nodo gdr-nodo-${nota.tipo} ${scelto ? "gdr-centro" : ""} ${lontano ? "gdr-lontano" : ""}`}
      style={stile}
      role="button"
      tabindex={0}
      aria-label={nota.nome}
      aria-pressed={scelto}
      transform={`translate(${posto.x} ${posto.y})`}
      onClick={(e) => (e.stopPropagation(), scegli())}
      onPointerEnter={(e) => e.pointerType === "mouse" && indica(id)}
      onPointerLeave={() => indica("")}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        scegli();
      }}
    >
      <title>{nota.nome}</title>
      {fazione ? <rect x={-R} y={-R} width={R * 2} height={R * 2} rx="9" /> : <circle r={R} />}
      {figura ? (
        <image
          href={figura}
          {...{ x: -R + 2, y: -R + 2, width: R * 2 - 4, height: R * 2 - 4 }}
          preserveAspectRatio={fazione ? "xMidYMid meet" : "xMidYMin slice"}
          style={{ clipPath: fazione ? "none" : "circle(50%)" }}
        />
      ) : (
        <text class="gdr-sigla" y={R * 0.32} text-anchor="middle" font-size={R * 0.9}>
          {iniziali(nota.nome)}
        </text>
      )}
      <text class="gdr-nome" text-anchor="middle" font-size={m.carattere}>
        {righe(nota.nome, 15).map((t, i) => (
          <tspan key={i} x="0" y={R + m.carattere + 3 + i * m.carattere * 1.12}>
            {t}
          </tspan>
        ))}
      </text>
    </g>
  );
}

type PropsBarra = {
  p: Nucleo;
  nota: Nota | undefined;
  soloFazioni: boolean;
  setSoloFazioni: (v: boolean) => void;
  solo: Rapporto | "";
  setSolo: (v: Rapporto | "") => void;
  presenti: ReadonlySet<Rapporto>;
  tutti: () => void;
};
/** Filtri e legenda. */
function Barra({ p, nota, soloFazioni, setSoloFazioni, solo, setSolo, presenti, tutti }: PropsBarra) {
  return (
    <div class="gdr-riga">
      {nota ? (
        <>
          <LinkNota p={p} nota={nota} />
          <button class="gdr-piccolo" onClick={tutti}>
            <Icona nome="arrow-left" /> Tutti
          </button>
        </>
      ) : (
        <label>
          <input
            type="checkbox"
            class="gdr-levetta"
            checked={soloFazioni}
            onChange={(e) => (setSoloFazioni(e.currentTarget.checked), tutti())}
          />{" "}
          Solo le fazioni
        </label>
      )}
      {(presenti.size > 1 || solo) && (
        <select
          class="dropdown"
          aria-label="Rapporti da mostrare"
          value={solo}
          onChange={(e) => setSolo(e.currentTarget.value as Rapporto | "")}
        >
          <option value="">Tutti i rapporti</option>
          {(Object.keys(RAPPORTI) as Rapporto[])
            .filter((k) => presenti.has(k) || k === solo)
            .map((k) => (
              <option key={k} value={k}>
                {RAPPORTI[k]}
              </option>
            ))}
        </select>
      )}
      <button
        class="gdr-lieve gdr-piccolo"
        title="Grafo di Obsidian: tutte le note e i collegamenti, un colore per tipo"
        onClick={() => void p.app.workspace.getLeaf("tab").setViewState({ type: "graph", active: true })}
      >
        <Icona nome="git-fork" /> Tutte le note
      </button>
      <span class="gdr-legenda">
        <i class="gdr-amico" /> alleati <i class="gdr-ostile" /> nemici <i /> altri rapporti
      </span>
    </div>
  );
}

/**
 * Mappa delle relazioni. Ogni fazione è un'isola che comprende i propri membri; le linee rappresentano gli altri
 * rapporti. Un clic su un nome ne evidenzia le relazioni.
 */
export function Rete({ p }: { p: Nucleo }) {
  const [centro, setCentro] = useState(""),
    [sopra, setSopra] = useState(""),
    [soloFazioni, setSoloFazioni] = useState(false),
    [solo, setSolo] = useState<Rapporto | "">(""),
    r = useRef<HTMLDivElement>(null);
  const m: Misure = useStretta(r) ? STRETTO : LARGO,
    R = m.raggio;
  const note = new Map(
    p.indice
      .tutte()
      .filter((n) => (soloFazioni ? n.tipo === "fazione" : TIPI.includes(n.tipo)))
      .map((n) => [n.file.path, n]),
  );
  const { tutti, presenti, isola } = rapporti(p, note, solo);
  const nota = note.get(centro),
    suoi = nota ? tutti.filter((x) => x.a === centro || x.b === centro) : [],
    base = piuLegate(tutti, m.quante);
  // Se la mappa esclude alcune relazioni del nodo selezionato, sono disegnate solo le sue; altrimenti la disposizione
  // resta invariata.
  const manca = suoi.some((x) => !base.includes(x.a) || !base.includes(x.b)),
    visti = manca ? [centro, ...piuLegate(suoi, m.quante).filter((x) => x !== centro)] : base,
    dentro = new Set(visti),
    archi = tutti.filter((x) => dentro.has(x.a) && dentro.has(x.b));
  const di = (id: string) => isola.get(id),
    // L'appartenenza all'isola è implicita; la linea è disegnata solo se ha un significato ulteriore.
    eDentro = (x: Arco) => !x.tono && x.nomi.length === 1 && (di(x.a) === x.b || di(x.b) === x.a);
  // La disposizione è ricalcolata solo al variare di note o relazioni.
  const chiave = `${m.w}|${visti.map((x) => `${x}<${di(x) ?? ""}`).join("|")}|${archi.map((x) => `${x.a}>${x.b}${x.tono}${x.nomi.length}`).join("|")}`;
  const { mappa, linee } = useMemo(() => {
    const mappa = disponi(visti, archi, di, m),
      punto = (id: string) => mappa.posti.get(id)!;
    return {
      mappa,
      linee: archi
        .filter((x) => !eDentro(x))
        .map((x) => ({
          x,
          c: curva(punto(x.a), punto(x.b), visti.filter((id) => id !== x.a && id !== x.b).map(punto), R),
        })),
    };
  }, [chiave]);
  const [chiama, nome] = useNome("Mappa dei rapporti");
  const quanti = new Set(tutti.flatMap((x) => [x.a, x.b])).size,
    acceso = centro || sopra,
    vicini = new Set(archi.flatMap((x) => (x.a === acceso ? [x.b] : x.b === acceso ? [x.a] : []))),
    tocca = (x: Arco) => x.a === acceso || x.b === acceso;
  const tinta = new Map(mappa.isole.filter((x) => x.quanti).map((x, i) => [x.id, TINTE[i % TINTE.length]!])),
    colore = (id: string): Stile => {
      const c = tinta.get(id) ?? tinta.get(di(id) ?? "");
      return c ? { "--gdr-tinta": `var(--color-${c})` } : undefined;
    };
  return (
    <div ref={r} class="gdr-rete">
      <Barra
        p={p}
        nota={nota}
        soloFazioni={soloFazioni}
        setSoloFazioni={setSoloFazioni}
        solo={solo}
        setSolo={setSolo}
        presenti={presenti}
        tutti={() => setCentro("")}
      />
      {nome}
      {archi.length ? (
        <svg
          viewBox={`-8 -8 ${mappa.w + 16} ${mappa.h + 16}`}
          class={acceso ? "gdr-acceso" : ""}
          style={{ maxHeight: `${Math.round((mappa.h + 16) * 1.25)}px` }}
          role="group"
          {...chiama}
          onClick={() => setCentro("")}
        >
          {mappa.isole.map(
            (x) =>
              x.quanti > 0 && (
                <circle key={x.id} class="gdr-isola" style={colore(x.id)} cx={x.x} cy={x.y} r={x.r - 4} />
              ),
          )}
          {linee.map(({ x, c }) => (
            <path
              key={`${x.a}>${x.b}`}
              class={`gdr-filo ${x.tono && `gdr-${x.tono}`} ${acceso && !tocca(x) ? "gdr-lontano" : ""}`}
              d={c.d}
            >
              <title>{x.nomi.join("\n")}</title>
            </path>
          ))}
          {visti.map((id) => (
            <Nodo
              key={id}
              p={p}
              nota={note.get(id)!}
              m={m}
              posto={mappa.posti.get(id)!}
              scelto={id === centro}
              lontano={!!acceso && id !== acceso && !vicini.has(id)}
              stile={colore(id)}
              scegli={() => setCentro(id === centro ? "" : id)}
              indica={setSopra}
            />
          ))}
          {/* Etichette delle relazioni del nodo selezionato. */}
          {centro &&
            linee
              // Tra nodi vicini l'etichetta è omessa e riportata nell'elenco.
              .filter(({ x, c }) => tocca(x) && c.lunga > m.nome * 1.3)
              .map(({ x, c }) => (
                <text
                  key={`${x.a}>${x.b}`}
                  class={`gdr-rapporto ${x.tono && `gdr-${x.tono}`}`}
                  x={c.x}
                  y={c.y}
                  text-anchor="middle"
                  dominant-baseline="middle"
                  font-size={m.carattere - 2}
                >
                  {x.visto?.[centro]}
                  {x.nomi.length > 1 && ` +${x.nomi.length - 1}`}
                </text>
              ))}
        </svg>
      ) : (
        <p class="gdr-piano">
          Nessun rapporto da mostrare. Collegare {soloFazioni ? "le fazioni" : "personaggi e fazioni"} tra loro dalla
          sezione «Collegamenti» delle note.
        </p>
      )}
      {!nota && quanti > visti.length && (
        <p class="gdr-piano">
          Ci sono i {visti.length} con più rapporti, su {quanti}. Selezionare un nome per vedere tutti i suoi rapporti.
        </p>
      )}
      {nota && <ul>{suoi.flatMap((x) => x.nomi.map((n) => <li key={n}>{n}</li>))}</ul>}
    </div>
  );
}
