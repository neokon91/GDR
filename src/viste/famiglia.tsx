/** @file Albero genealogico. */
import { useEffect, useRef } from "preact/hooks";
import { albero, stendi } from "../cuore/famiglia";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Volto } from "./volto";

const MISURA = { larga: 104, alta: 116, aria: 16, salto: 44 };

/** L'albero di famiglia, disegnato dai legami: i figli sotto i genitori, le coppie unite. Un clic apre un parente. */
export function Famiglia({ p, nota }: { p: Nucleo; nota: Nota }) {
  const el = useRef<HTMLDivElement>(null);
  const per = (id: string, inversa: boolean | null) => (n: Nota) =>
    p.indice
      .legami(n)
      .flatMap((l) =>
        l.relazione.id === id && (inversa === null || l.inversa === inversa) && l.altra ? [l.altra] : [],
      );
  const genitori = per("genitore_di", true),
    a = albero(nota, { genitori, figli: per("genitore_di", false), amati: per("ama", null) }),
    s = a && stendi(nota, a, genitori, MISURA),
    lui = s?.carte.find((c) => c.chi === nota)?.x ?? 0;
  // Se non ci sta tutto, si comincia da chi si sta guardando.
  useEffect(() => {
    if (el.current) el.current.scrollLeft = lui + MISURA.larga / 2 - el.current.clientWidth / 2;
  }, [lui]);
  if (!a || !s) return null;
  /** «980–1021»: gli anni, senza giorno né mese. */
  const anno = (v: unknown) => (p.tempo.riconosce(testo(v)) ? (/-?\d+$/.exec(testo(v))?.[0] ?? "") : ""),
    anniDi = (n: Nota) => {
      const [da, a] = [anno(n.fm.nascita), anno(n.fm.morte)];
      return da || a ? `${da || "?"}–${a || (testo(n.fm.stato).startsWith("mort") ? "?" : "")}` : "";
    };
  const chiE = (n: Nota) =>
    a.nonni.includes(n)
      ? "nonni"
      : a.genitori.includes(n)
        ? "genitori"
        : a.compagni.includes(n)
          ? "in coppia"
          : a.fratelli.includes(n)
            ? "fratelli e sorelle"
            : a.figli.includes(n)
              ? "figli"
              : a.nipoti.includes(n)
                ? "nipoti"
                : "";
  return (
    <section class="gdr-famiglia">
      <h3>Albero di famiglia</h3>
      <div ref={el} class="gdr-albero">
        <div style={{ width: `${s.w}px`, height: `${s.h}px` }}>
          <svg width={s.w} height={s.h} aria-hidden="true">
            {s.fili.map((f) => (
              <path key={f.d} class={`gdr-${f.che}`} d={f.d} />
            ))}
          </svg>
          {s.carte.map(({ chi: n, x, y }) => {
            const morto = testo(n.fm.stato).startsWith("mort");
            return (
              <button
                key={n.file.path}
                class={`gdr-parente ${morto ? "gdr-finito" : ""}`}
                aria-current={n === nota}
                aria-label={[n.nome, chiE(n), morto && "non più in vita"].filter(Boolean).join(", ")}
                title={testo(n.fm.in_breve) || n.nome}
                style={{ left: `${x}px`, top: `${y}px`, width: `${MISURA.larga}px`, height: `${MISURA.alta}px` }}
                onClick={(e) => n !== nota && void p.note.apri(n.file, e.ctrlKey || e.metaKey)}
              >
                <Volto p={p} nota={n} />
                <span>
                  {n.nome}
                  {morto && "\u00a0†"}
                </span>
                {anniDi(n) && <small>{anniDi(n)}</small>}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
