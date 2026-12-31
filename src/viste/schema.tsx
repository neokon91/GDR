/** @file Schema delle scene di un'avventura. */
import { useEffect, useRef, useState } from "preact/hooks";
import { conNota, eLibera, senzaIndizi, senzaNota } from "../cuore/trama";
import { daCreare, senzaLink } from "../cuore/modello";
import { ScegliNota, Scegli } from "../finestre/scegli";
import type Nucleo from "../main";
import type { Scena } from "../servizi/avventure";
import type { Nota } from "../servizi/indice";
import { leggiRighe, scriviRiga } from "../cuore/meccaniche";
import { DettagliScena } from "./scene";
import { useBlocco } from "./sessione";
import { Aggiungi, ConLink, Icona, LinkNota, Segreto, useMondo } from "./comuni";

const LARGO = 200,
  /** Più stretta di così una scena non si legge: allora è un elenco. */
  MINIMA = 118,
  ALTO = 74,
  FRA_X = 18,
  FRA_Y = 44,
  BORDO = 34;
/** Verso il basso si va dritti; di fianco da lato a lato; tornando indietro si gira intorno. */
function freccia(a: { x: number; y: number }, b: { x: number; y: number }, larga: number) {
  if (b.y > a.y) {
    const [x1, y1, x2, y2] = [a.x + larga / 2, a.y + ALTO, b.x + larga / 2, b.y - 8],
      m = FRA_Y * 0.7;
    return {
      d: `M ${x1} ${y1} C ${x1} ${y1 + m} ${x2} ${y2 - m} ${x2} ${y2}`,
      punta: `M ${x2 - 5} ${y2} l 5 8 l 5 -8 z`,
      x: (x1 + x2) / 2,
      y: (y1 + y2) / 2 + 4,
    };
  }
  if (b.y === a.y) {
    const v = b.x > a.x ? 1 : -1,
      y = a.y + ALTO / 2 + v * 8,
      x1 = v > 0 ? a.x + larga : a.x,
      x2 = (v > 0 ? b.x : b.x + larga) - v * 8;
    return { d: `M ${x1} ${y} L ${x2} ${y}`, punta: `M ${x2} ${y - 5} l ${v * 8} 5 l ${-v * 8} 5 z`, x: x1, y: y - 6 };
  }
  const [x1, y1, x2, y2] = [a.x + larga, a.y + ALTO / 2, b.x + larga + 8, b.y + ALTO / 2 + 10],
    x = Math.max(x1, x2) + BORDO - 8;
  return {
    d: `M ${x1} ${y1} C ${x} ${y1} ${x} ${y2} ${x2} ${y2}`,
    punta: `M ${x2} ${y2 - 5} l -8 5 l 8 5 z`,
    x: x - 14,
    y: (y1 + y2) / 2,
  };
}
const TAPPE = ["luogo", "personaggio", "creatura", "fazione"];
/** La scena scelta resta scelta anche quando Obsidian ridisegna la nota. */
const scelte = new Map<string, string>();

/** Le scene di un'avventura e gli indizi che portano dall'una all'altra: si vede dove il gruppo può fermarsi. */
export function Schema({ p, nota }: { p: Nucleo; nota: Nota }) {
  useMondo(p);
  const [, ridisegna] = useState(0),
    [spazio, setSpazio] = useState(0),
    r = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = r.current;
    if (!el) return;
    const o = new ResizeObserver(() => setSpazio(el.clientWidth));
    o.observe(el);
    return () => o.disconnect();
  }, []);
  const s = p.avventure.schema(nota),
    { scene, passi } = s,
    avventura = nota.tipo === "avventura";
  // Una missione dentro un'avventura si vede nello schema di quella.
  if (!avventura && (scene.length < 2 || p.avventure.di(nota))) return null;
  const per = new Map(scene.map((x) => [x.id, x])),
    scelta = per.get(scelte.get(nota.file.path) ?? ""),
    scegli = (id: string) => {
      scelte.set(nota.file.path, scelte.get(nota.file.path) === id ? "" : id);
      ridisegna((n) => n + 1);
    };
  const dillo = (x: Scena): [string, string] =>
    x.fatta
      ? ["giocata", ""]
      : x.id === scene[0]?.id
        ? ["inizio", ""]
        : x.libera
          ? ["succede comunque", ""]
          : s.isolate.includes(x.id)
            ? ["nessun indizio collegato", "male"]
            : s.lontane.includes(x.id)
              ? ["raggiungibile solo da scene irraggiungibili", "male"]
              : s.fragili.includes(x.id)
                ? ["un solo indizio", "attento"]
                : ["", ""];
  const nodo = (x: Scena, stile?: { left: string; top: string; width: string }) => {
    const [stato, tono] = dillo(x);
    return (
      <button
        key={x.id}
        class={`gdr-scena ${tono && `gdr-${tono}`} ${x.fatta ? "gdr-fatta" : ""}`}
        style={stile}
        aria-pressed={x.id === scelta?.id}
        title={nomeScena(x)}
        onClick={() => scegli(x.id)}
      >
        <span>{nomeScena(x)}</span>
        {stato && <small>{stato}</small>}
      </button>
    );
  };

  // Dall'alto in basso: una riga per ogni passaggio dall'inizio. Così sta nella colonna di una nota.
  const posto = new Map<string, { x: number; y: number }>(),
    affiancate = Math.max(1, ...s.colonne.map((c) => c.length)),
    larga = Math.min(LARGO, Math.floor((spazio - BORDO * 2 - FRA_X * (affiancate - 1)) / affiancate)),
    stretto = larga < MINIMA,
    largo = affiancate * (larga + FRA_X) - FRA_X,
    alto = s.colonne.length * (ALTO + FRA_Y) - FRA_Y;
  for (const [i, c] of s.colonne.entries()) {
    const da = (largo - (c.length * (larga + FRA_X) - FRA_X)) / 2;
    for (const [k, id] of c.entries()) posto.set(id, { x: da + k * (larga + FRA_X), y: i * (ALTO + FRA_Y) });
  }
  // Più indizi fra le stesse due scene sono una freccia sola, col suo numero.
  const frecce = new Map<string, { a: string; b: string; fili: Nota[] }>();
  for (const q of passi) {
    const k = `${q.a}\n${q.b}`,
      f = frecce.get(k) ?? { a: q.a, b: q.b, fili: [] },
      n = q.filo && p.indice.nota(q.filo);
    if (n) f.fili.push(n);
    frecce.set(k, f);
  }
  const disegno = (
    <div class="gdr-schema">
      <div style={{ width: `${largo}px`, height: `${alto}px` }}>
        <svg width={largo} height={alto} aria-hidden="true">
          {[...frecce.values()].map(({ a, b, fili }) => {
            const { d, punta, x, y } = freccia(posto.get(a)!, posto.get(b)!, larga);
            const tocca = !scelta || [a, b].includes(scelta.id);
            return (
              <g key={`${a}>${b}`} class={`${fili.length ? "" : "gdr-via"} ${tocca ? "" : "gdr-lontano"}`}>
                <path class="gdr-freccia" d={d} />
                <path class="gdr-punta" d={punta} />
                {fili.length > 1 && (
                  <text x={x + 6} y={y}>
                    {fili.length}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        {scene.map((x) => {
          const q = posto.get(x.id)!;
          return nodo(x, { left: `${q.x}px`, top: `${q.y}px`, width: `${larga}px` });
        })}
      </div>
    </div>
  );
  const dettaglio = scelta && (
    <Dettaglio key="scelta" p={p} nota={nota} scena={scelta} scene={scene} frecce={[...frecce.values()]} />
  );
  const rotte = s.isolate.length + s.lontane.length;
  return (
    <section ref={r} class="gdr-meccanica">
      <h3>
        Schema delle scene <Segreto />
      </h3>
      {scene.length > 1 ? (
        <>
          <p class="gdr-piano" aria-live="polite">
            {rotte
              ? `${rotte === 1 ? "Una scena è irraggiungibile" : `${rotte} scene sono irraggiungibili`}: aggiungere un indizio o un collegamento, oppure indicare che ${rotte === 1 ? "succede" : "succedono"} comunque.`
              : s.fragili.length
                ? "Tutte le scene sono raggiungibili. Per quelle con un solo indizio ne sono consigliati altri due."
                : "Tutte le scene sono raggiungibili."}{" "}
            Selezionare una scena per vederne gli accessi.
          </p>
          {stretto ? (
            // In un elenco la scena si apre sotto il suo nome.
            <div class="gdr-schema-elenco">
              {s.colonne.flat().flatMap((id) => [nodo(per.get(id)!), id === scelta?.id && dettaglio])}
            </div>
          ) : (
            disegno
          )}
          {!stretto && (
            <p class="gdr-legenda">
              <i /> un indizio <i class="gdr-via" /> un collegamento tra due luoghi
            </p>
          )}
          {!stretto && dettaglio}
          {s.sospesi.length > 0 && (
            <div class="gdr-schema-sospesi">
              <h4>Indizi senza un posto dove trovarli</h4>
              <ul>
                {s.sospesi.flatMap((id) => {
                  const n = p.indice.nota(id);
                  return n ? (
                    <li key={id}>
                      <LinkNota p={p} nota={n} da={nota.file.path} />{" "}
                      <button class="gdr-lieve gdr-piccolo" onClick={() => dove(p, n, scene)}>
                        <Icona nome="map-pin" /> Scegli la scena
                      </button>
                    </li>
                  ) : (
                    []
                  );
                })}
              </ul>
            </div>
          )}
        </>
      ) : (
        <p class="gdr-piano">
          Inserire almeno due scene, una per riga, ciascuna con un luogo o un personaggio tra doppie parentesi quadre.
          Lo schema viene generato automaticamente, con gli indizi che le collegano.
        </p>
      )}
      <Aggiungi
        p={p}
        id={`${nota.file.path}#schema`}
        etichetta="Nuova scena, con un [[luogo]] o un [[personaggio]]"
        fatto={(t) =>
          void p.note.cambiaFm(nota.file, (fm) => {
            fm.scene = [...leggiRighe(fm.scene).map(scriviRiga), t];
          })
        }
      />
    </section>
  );
}

const nomeScena = (x: Scena) => senzaLink(senzaIndizi(x.testo));
const dove = (p: Nucleo, indizio: Nota, scene: Scena[]) =>
  new Scegli(
    p.app,
    scene,
    nomeScena,
    (x) => void p.annulla.insieme(() => p.avventure.siTrova(indizio, x)),
    `In quale scena si trova «${indizio.nome}»?`,
  ).open();

type Freccia = { a: string; b: string; fili: Nota[] };
/** Una scena scelta: come ci si arriva, dove porta, e come aggiungere una strada. */
function Dettaglio(props: { p: Nucleo; nota: Nota; scena: Scena; scene: Scena[]; frecce: Freccia[] }) {
  const { p, nota, scena, scene, frecce } = props,
    per = new Map(scene.map((x) => [x.id, x])),
    entra = frecce.filter((x) => x.b === scena.id),
    esce = frecce.filter((x) => x.a === scena.id),
    inizio = scene[0]?.id === scena.id,
    eMissione = scena.id === scena.di.file.path;
  const indizio = () =>
    new ScegliNota(p, new Set(["indizio"]), "", (v) => {
      void (async () => {
        const file = typeof v === "string" ? await p.note.crea("indizio", v) : "file" in v ? v.file : null;
        if (!file) return;
        const n: Nota = { file, nome: file.basename, tipo: "indizio", fm: {} };
        await p.avventure.portaA(n, scena);
        dove(
          p,
          n,
          scene.filter((x) => x.id !== scena.id),
        );
      })();
    }).open();
  const luogo = () =>
    new ScegliNota(p, new Set(TAPPE), "", (v) => {
      void (async () => {
        const file = typeof v === "string" ? await p.note.crea("luogo", v) : "file" in v ? v.file : null;
        if (file)
          await p.avventure.cambiaScena(scena, (t) =>
            conNota(`${senzaNota(t)} ${p.note.link(file, scena.di.file.path)}`, eLibera(t)),
          );
      })();
    }).open();
  // I nomi scritti fra parentesi quadre che non hanno ancora una nota: si crea da qui, senza perdere lo schema.
  const mancano = daCreare(scena.testo, (l) => !!p.note.risolvi(l, scena.di.file.path)),
    crea = (nome: string) =>
      new Scegli(
        p.app,
        p.config.modello.tipi.filter((t) => TAPPE.includes(t.id)),
        (t) => t.nome,
        (t) => void p.note.crea(t.id, nome),
        `Che cos'è «${nome}»?`,
      ).open();
  const strade = (ff: Freccia[], verso: "a" | "b") => (
    <ul>
      {ff.flatMap((f) => {
        const altra = per.get(f[verso]);
        if (!altra) return [];
        const nome = nomeScena(altra);
        return f.fili.length
          ? f.fili.map((n) => (
              <li key={f.a + f.b + n.file.path}>
                <LinkNota p={p} nota={n} da={nota.file.path} />{" "}
                <small>
                  {verso === "a" ? `si trova in «${nome}»` : `porta a «${nome}»`}
                  {n.fm.svelato === true && ", trovato"}
                </small>
              </li>
            ))
          : [
              <li key={f.a + f.b}>
                <small>{verso === "a" ? `Collegamento da «${nome}»` : `Collegamento verso «${nome}»`}</small>
              </li>,
            ];
      })}
    </ul>
  );
  const scritti = useBlocco(p, scena.di.file.path, "scene");
  // Sotto un disegno lungo non si vedrebbe che è comparso.
  const r = useRef<HTMLDivElement>(null);
  useEffect(() => r.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }), [scena.id]);
  return (
    <div ref={r} class="gdr-schema-dettaglio">
      <p>
        <strong>
          <ConLink p={p} testo={senzaIndizi(scena.testo)} da={scena.di.file.path} />
        </strong>
        {scena.di.file !== nota.file && !eMissione && <small> · {scena.di.nome}</small>}
      </p>
      {entra.length > 0 && (
        <>
          <h4>Accessi</h4>
          {strade(entra, "a")}
        </>
      )}
      {esce.length > 0 && (
        <>
          <h4>Da qui</h4>
          {strade(esce, "b")}
        </>
      )}
      {mancano.length > 0 && (
        <div class="gdr-riga">
          {mancano.map((x) => (
            <button key={x} class="gdr-piccolo" onClick={() => crea(x)}>
              <Icona nome="plus" /> Crea la nota «{x}»
            </button>
          ))}
        </div>
      )}
      {!eMissione && <DettagliScena p={p} nota={scena.di} scena={scena.testo} dati={scritti ?? {}} />}
      {!inizio && (
        <div class="gdr-riga">
          {scena.note.length ? (
            <button class="gdr-piccolo" onClick={indizio}>
              <Icona nome="plus" /> Indizio che conduce qui
            </button>
          ) : mancano.length ? (
            <small class="gdr-piano">Gli indizi si aggiungono in seguito da questa sezione.</small>
          ) : (
            <>
              <button class="gdr-piccolo" onClick={luogo}>
                <Icona nome="map-pin" /> Collega un luogo o una persona
              </button>
              <small class="gdr-piano">Necessario per collegare gli indizi.</small>
            </>
          )}
          {!eMissione && (
            <label>
              <input
                type="checkbox"
                checked={scena.libera}
                onChange={(e) => void p.avventure.succedeComunque(scena, e.currentTarget.checked)}
              />{" "}
              Succede comunque
            </label>
          )}
        </div>
      )}
    </div>
  );
}
