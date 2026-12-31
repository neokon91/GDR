/** @file Schema delle dipendenze tra missioni. */
import { useEffect, useRef, useState } from "preact/hooks";
import { righeDi, type Sorte } from "../cuore/diramazioni";
import { leggibile } from "../cuore/modello";
import { testo } from "../cuore/valori";
import { eVoce, ScegliNota } from "../finestre/scegli";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import type { Esito } from "../servizi/missioni";
import { Icona, LinkNota, Segreto, useMondo } from "./comuni";

const L = 172,
  A = 76,
  FRA_X = 24,
  FRA_Y = 62;
const ICONE: Record<string, string> = {
  hidden: "eye-off",
  open: "circle",
  active: "play",
  done: "check",
  failed: "x",
};
const DICE: Partial<Record<Sorte, string>> = { attende: "in attesa", persa: "non più raggiungibile" };
/** Quella scelta resta scelta anche quando Obsidian ridisegna la nota. */
const scelte = new Map<string, string>();

/** Le missioni e quelle che si aprono riuscendo o fallendo. In un'avventura sono le sue; in una missione, la sua catena. */
export function Diramazioni({ p, nota }: { p: Nucleo; nota: Nota }) {
  useMondo(p);
  const [, ridisegna] = useState(0),
    el = useRef<HTMLDivElement>(null);
  const da =
    nota.tipo === "missione"
      ? [nota]
      : nota.tipo === "avventura"
        ? p.avventure.missioni(nota)
        : p.qui.verso(nota, "campagna", true).flatMap((n) => (n.tipo === "missione" ? [n] : p.avventure.missioni(n)));
  const { note, rami, sorti } = p.missioni.quadro(da),
    ids = [...note.keys()],
    legati = new Set(rami.flatMap((r) => [r.a, r.b])),
    righe = righeDi(
      ids.filter((id) => legati.has(id)),
      rami,
    ),
    sole = ids.filter((id) => !legati.has(id));
  const campo = p.config.tipo("missione")?.campi.find((c) => c.chiave === "status"),
    scelta = note.get(scelte.get(nota.file.path) ?? (nota.tipo === "missione" ? nota.file.path : ""));
  const posto = new Map<string, { x: number; y: number }>(),
    larga = Math.max(1, ...righe.map((r) => r.length)) * (L + FRA_X) - FRA_X,
    alta = righe.length * (A + FRA_Y) - FRA_Y;
  righe.forEach((r, i) => {
    const primo = (larga - (r.length * (L + FRA_X) - FRA_X)) / 2;
    r.forEach((id, k) => posto.set(id, { x: primo + k * (L + FRA_X), y: i * (A + FRA_Y) }));
  });
  // Se non ci sta tutto, si comincia da quella che si sta guardando.
  const qui = scelta && posto.get(scelta.file.path)?.x;
  useEffect(() => {
    if (el.current && qui !== undefined) el.current.scrollLeft = qui + L / 2 - el.current.clientWidth / 2;
  }, [qui, larga]);
  // Una missione da sola non ha uno schema: le diramazioni si aggiungono dai suoi bottoni.
  if (!da.length || (nota.tipo !== "avventura" && !rami.length)) return null;
  const scegli = (id: string) => {
    scelte.set(nota.file.path, scelte.get(nota.file.path) === id ? "" : id);
    ridisegna((n) => n + 1);
  };
  const carta = (id: string, stile?: { left: string; top: string }) => {
    const n = note.get(id)!,
      stato = testo(n.fm.status) || "hidden",
      sorte = sorti.get(id)!;
    return (
      <button
        key={id}
        class={`gdr-missione gdr-${stato} gdr-sorte-${sorte}`}
        style={{ ...stile, width: `${L}px`, height: `${A}px` }}
        aria-pressed={scelta?.file.path === id}
        aria-current={nota.file.path === id}
        title={testo(n.fm.obiettivo) || n.nome}
        onClick={() => scegli(id)}
      >
        <span>{n.nome}</span>
        <small>
          <Icona nome={sorte === "persa" ? "ban" : (ICONE[stato] ?? "circle")} />{" "}
          {DICE[sorte] ?? (campo ? leggibile(campo, stato) : stato)}
        </small>
      </button>
    );
  };
  const aggiungi = (n: Nota, esito: Esito) =>
    new ScegliNota(p, new Set(["missione"]), n.file.path, (v) => {
      if (typeof v === "string" || !eVoce(v)) void p.missioni.dirama(n, esito, v);
    }).open();
  return (
    <section class="gdr-meccanica">
      <h3>
        Diramazioni delle missioni <Segreto />
      </h3>
      {righe.length > 0 ? (
        <>
          <div ref={el} class="gdr-diramazioni">
            <div style={{ width: `${larga}px`, height: `${alta}px` }}>
              <svg width={larga} height={alta} aria-hidden="true">
                {rami.map((r) => {
                  const a = posto.get(r.a)!,
                    b = posto.get(r.b)!,
                    // Le due uscite partono staccate: a sinistra chi riesce, a destra chi fallisce.
                    x1 = a.x + L / 2 + { riesce: -22, comunque: 0, fallisce: 22 }[r.esito],
                    y1 = a.y + A,
                    x2 = b.x + L / 2,
                    y2 = b.y - 7,
                    m = Math.max(26, Math.abs(y2 - y1) / 2),
                    s = testo(note.get(r.a)!.fm.status),
                    // La strada non presa si vede appena.
                    presa = s === "done" ? r.esito !== "fallisce" : s === "failed" ? r.esito !== "riesce" : null;
                  return (
                    <g
                      key={`${r.a}>${r.b}`}
                      class={`gdr-ramo gdr-${r.esito} ${presa === false || sorti.get(r.a) === "persa" ? "gdr-lontano" : presa ? "gdr-presa" : ""}`}
                    >
                      <path d={`M${x1} ${y1}C${x1} ${y1 + m} ${x2} ${y2 - m} ${x2} ${y2}`} />
                      <path class="gdr-punta" d={`M${x2 - 5} ${y2 - 1}l5 8l5 -8z`} />
                    </g>
                  );
                })}
              </svg>
              {[...posto].map(([id, q]) => carta(id, { left: `${q.x}px`, top: `${q.y}px` }))}
            </div>
          </div>
          <p class="gdr-legenda">
            <i class="gdr-amico" /> se riesce <i class="gdr-ostile" /> se fallisce{" "}
            {rami.some((r) => r.esito === "comunque") && (
              <>
                <i /> in ogni caso
              </>
            )}
          </p>
        </>
      ) : (
        <p class="gdr-piano">Seleziona una missione per indicare quali si aprono se riesce o se fallisce.</p>
      )}
      {sole.length > 0 && (
        <>
          {righe.length > 0 && <h4>Senza diramazioni</h4>}
          <div class="gdr-missioni-sole">{sole.map((id) => carta(id))}</div>
        </>
      )}
      {scelta && (
        <div class="gdr-riga">
          {scelta.file !== nota.file && <LinkNota p={p} nota={scelta} da={nota.file.path} />}
          <button class="gdr-piccolo" onClick={() => aggiungi(scelta, "riesce")}>
            <Icona nome="check" /> Se riesce…
          </button>
          <button class="gdr-piccolo" onClick={() => aggiungi(scelta, "fallisce")}>
            <Icona nome="x" /> Se fallisce…
          </button>
          {p.indice
            .legami(scelta)
            .filter((l) => !l.inversa && ["riesce", "fallisce"].includes(l.relazione.id) && l.altra)
            .map((l) => (
              <button
                key={l.relazione.id + l.link}
                class="gdr-lieve gdr-piccolo"
                onClick={() => void p.legami.scollega(l)}
              >
                <Icona nome="unlink" /> Scollega {l.altra!.nome}
              </button>
            ))}
        </div>
      )}
    </section>
  );
}
