/** @file Versione ridotta delle schede per incorporamenti e anteprime. */
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { leggibile, type Campo } from "../cuore/modello";
import { lista, testo } from "../cuore/valori";
import type Nucleo from "../main";
import { Anni, ConLink, Icona, Prova, Segreto, useMondo } from "./comuni";
import { Tratti } from "./profilo";

const PROVE = 60;
/** Scheda completa nella nota, ridotta negli incorporamenti e nelle anteprime. */
export function Contesto({ intera, breve }: { intera: ComponentChildren; breve: ComponentChildren }) {
  const r = useRef<HTMLDivElement>(null);
  const [dentro, setDentro] = useState(false);
  useEffect(() => {
    let id = 0,
      n = 0;
    // Il contesto è noto solo dopo l'inserimento nella pagina, successivo al primo rendering.
    const guarda = () => {
      const el = r.current;
      if (!el?.isConnected) {
        if (n++ < PROVE) id = window.requestAnimationFrame(guarda);
        return;
      }
      setDentro(!!el.closest(".markdown-embed, .hover-popover"));
    };
    guarda();
    return () => window.cancelAnimationFrame(id);
  }, []);
  return <div ref={r}>{dentro ? breve : intera}</div>;
}

/** Riepilogo in sola lettura. */
export function Breve({ p, path }: { p: Nucleo; path: string }) {
  useMondo(p);
  const nota = p.indice.nota(path),
    tipo = nota && p.config.tipo(nota.tipo);
  if (!nota || !tipo) return null;
  const { fm } = nota,
    { scheda } = tipo;
  const img = p.note.risolvi(fm.immagine ?? fm.image, path);
  const scritti = (chiavi: string[]) =>
    chiavi.flatMap((k) => {
      const c = tipo.campi.find((c) => c.chiave === k);
      return c && leggibile(c, fm[k]) ? [c] : [];
    });
  const riga = (c: Campo) => (
    <div key={c.chiave}>
      <dt>
        {c.etichetta} {c.segreto && <Segreto />}
        {c.chiave === "conoscenze" && <Prova p={p} nota={nota} />}
      </dt>
      <dd>
        <ConLink p={p} testo={leggibile(c, fm[c.chiave])} da={path} /> <Anni p={p} nota={nota} campo={c.chiave} />
      </dd>
    </div>
  );
  const legami = p.indice
    .legami(nota)
    .filter((l) => l.altra && !l.finito && !l.inversa && scheda.legami.includes(l.relazione.id));
  return (
    <div class="gdr gdr-breve" style={scheda.colore && { "--gdr-tinta": `var(--color-${scheda.colore})` }}>
      {img && <img src={p.app.vault.getResourcePath(img)} alt="" />}
      <div>
        <span class="gdr-tipo-nota">
          <Icona nome={tipo.icona} /> {tipo.nome}
          {testo(fm.genere) && ` · ${testo(fm.genere)}`}
        </span>
        {testo(fm.in_breve) && (
          <p>
            <ConLink p={p} testo={testo(fm.in_breve)} da={path} />
          </p>
        )}
        <Tratti p={p} tipo={tipo} fm={fm} />
        <dl class="gdr-letti">
          {scritti([...scheda.riga, ...scheda.forte, "progetti", "conoscenze"]).map(riga)}
          {[...new Set(legami.map((l) => l.etichetta))].map((e) => (
            <div key={e}>
              <dt>{e}</dt>
              <dd>
                <ConLink
                  p={p}
                  da={path}
                  testo={legami
                    .filter((l) => l.etichetta === e)
                    .flatMap((l) =>
                      lista(fm[l.relazione.id])
                        .map(testo)
                        .filter((x) => x.includes(l.link)),
                    )
                    .join(", ")}
                />
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
