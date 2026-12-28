import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { salienti } from "../cuore/assi";
import { leggibile, type Campo } from "../cuore/modello";
import { lista, testo } from "../cuore/valori";
import type Nucleo from "../main";
import { Anni, ConLink, Icona, Prova, Segreto, useMondo } from "./comuni";

const PROVE = 60;
/** La scheda intera nella sua nota; quella breve quando la nota è incorporata in un'altra, o nell'anteprima di un link. */
export function Contesto({ intera, breve }: { intera: ComponentChildren; breve: ComponentChildren }) {
  const r = useRef<HTMLDivElement>(null);
  const [dentro, setDentro] = useState(false);
  useEffect(() => {
    let id = 0,
      n = 0;
    // Obsidian disegna il blocco prima di metterlo nella pagina: finché non c'è, non si sa dove finirà.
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

/** Quello che serve per ricordarsi chi è, da leggere e basta. */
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
        {c.chiave === "sapere" && <Prova p={p} nota={nota} />}
      </dt>
      <dd>
        <ConLink p={p} testo={leggibile(c, fm[c.chiave])} da={path} /> <Anni p={p} nota={nota} campo={c.chiave} />
      </dd>
    </div>
  );
  const legami = p.indice
    .legami(nota)
    .filter((l) => l.altra && !l.finito && !l.inversa && scheda.legami.includes(l.relazione.id));
  const tratti = salienti(tipo.campi, fm);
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
        {tratti.length > 0 && <p class="gdr-tratti">{tratti.join(", ")}</p>}
        <dl class="gdr-letti">
          {scritti([...scheda.riga, ...scheda.forte, "progetti", "sapere"]).map(riga)}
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
