// IL FRONTESPIZIO: che mondo è, che cosa c'è dentro, e da dove riprendere a scriverlo.
import { useEffect, useState } from "preact/hooks";
import { senzaLink } from "../cuore/modello";
import type Nucleo from "../main";
import type { Nota, Trovata } from "../servizi/indice";
import { Icona, LinkNota, Sezione } from "./comuni";
import { Volto } from "./volto";
import { prossimaDomanda } from "./voce";

/** Le famiglie del mondo, coi tipi che hanno già qualche nota. */
export const TAVOLO = "Al tavolo";
export function Famiglie({ p, genere, scegli }: { p: Nucleo; genere: string; scegli: (id: string) => void }) {
  return (
    <div class="gdr-famiglie">
      {p.config.famiglie().map(({ nome, tipi }) => {
        const pieni = tipi.map((t) => ({ t, n: p.indice.diTipo(t.id).length })).filter((x) => x.n);
        if (p.senzaTavolo && nome === TAVOLO && !pieni.length) return null;
        return (
          <section key={nome}>
            <h2>{nome}</h2>
            {pieni.length > 0 && (
              <div>
                {pieni.map(({ t, n }) => (
                  <button
                    key={t.id}
                    class="gdr-lieve gdr-casella"
                    style={t.scheda.colore && { "--gdr-tinta": `var(--color-${t.scheda.colore})` }}
                    aria-pressed={genere === t.id}
                    onClick={() => scegli(genere === t.id ? "" : t.id)}
                  >
                    <Icona nome={t.icona} /> {t.cartella.split("/").pop()} <small>{n}</small>
                  </button>
                ))}
              </div>
            )}
            {!pieni.length && <p class="gdr-piano">{tipi.map((t) => t.nome.toLowerCase()).join(", ")}</p>}
          </section>
        );
      })}
    </div>
  );
}

/** Una nota in un elenco: la faccia, il nome, e una riga che dice di più. */
export const VoceConVolto = ({ p, nota, sotto }: { p: Nucleo; nota: Nota; sotto?: string | undefined }) => (
  <li class="gdr-con-volto">
    <Volto p={p} nota={nota} />
    <span class="gdr-riga-voce">
      <LinkNota p={p} nota={nota} /> {sotto && <small>{sotto}</small>}
    </span>
  </li>
);
export const INVITI = 5;
/** Le voci appena abbozzate, a partire da quelle che le altre nominano di più, con la prossima domanda. */
export function DaContinuare({ p }: { p: Nucleo }) {
  const voci = p.indice.abbozzi().slice(0, INVITI);
  if (!voci.length) return null;
  return (
    <Sezione p={p} titolo="Da continuare">
      <ul class="gdr-voci">
        {voci.map((n) => {
          const tipo = p.config.tipo(n.tipo)!;
          const domanda = prossimaDomanda(tipo, n.fm);
          return <VoceConVolto key={n.file.path} p={p} nota={n} sotto={domanda} />;
        })}
      </ul>
    </Sezione>
  );
}

const PAUSA = 200;
/** Le note che hanno le parole cercate nel testo, con la riga in cui stanno. */
export function NelTesto({ p, q, tranne }: { p: Nucleo; q: string; tranne: Set<string> }) {
  const [trovate, setTrovate] = useState<Trovata[]>([]);
  useEffect(() => {
    let vivo = true;
    const t = window.setTimeout(() => void p.indice.cercaNelTesto(q).then((x) => vivo && setTrovate(x)), PAUSA);
    return () => {
      vivo = false;
      window.clearTimeout(t);
    };
  }, [q]);
  const altre = trovate.filter((x) => !tranne.has(x.nota.file.path));
  if (!altre.length) return null;
  return (
    <Sezione titolo="Nel testo">
      <ul class="gdr-voci">
        {altre.map(({ nota, riga }) => (
          <li key={nota.file.path}>
            <span class="gdr-riga-voce">
              <LinkNota p={p} nota={nota} /> <small>{senzaLink(riga)}</small>
            </span>
          </li>
        ))}
      </ul>
    </Sezione>
  );
}
