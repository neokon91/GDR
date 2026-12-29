// PROFILO: le etichette ricavate dagli assi, e il confronto fra due note.
import { useState } from "preact/hooks";
import { confronta } from "../cuore/assi";
import { perGenere, type Tipo } from "../cuore/modello";
import { etichette, restanti, tagDi, type Etichetta } from "../cuore/profilo";
import { numero, perNome, testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";

const daDove = (e: Etichetta) =>
  e.assi
    .map(({ campo, valore }) => campo.opzioni.find((o) => o.valore === String(valore))?.nome)
    .filter(Boolean)
    .join(", ");

/** Un'etichetta: dice da quali valori viene, e porta alle altre note che ce l'hanno. */
function Pastiglia({ p, e }: { p: Nucleo; e: Etichetta }) {
  return p.dati.tagProfilo ? (
    <button
      class="gdr-lieve gdr-etichetta"
      title={`${daDove(e)}. Mostra le altre note`}
      onClick={() => p.cercaTag(tagDi(e.nome))}
    >
      {e.nome}
    </button>
  ) : (
    <span class="gdr-etichetta" title={daDove(e)}>
      {e.nome}
    </span>
  );
}

/** Il profilo in una riga: le etichette, poi i valori estremi che nessuna ha già detto. */
export function Tratti({ p, tipo, fm }: { p: Nucleo; tipo: Tipo; fm: Dati }) {
  const dette = etichette(tipo, fm),
    resto = restanti(tipo, fm, dette);
  if (!dette.length && !resto.length) return null;
  return (
    <p class="gdr-tratti">
      {dette.map((e) => (
        <Pastiglia key={e.nome} p={p} e={e} />
      ))}
      {resto.length > 0 && <span>{resto.join(", ")}</span>}
    </p>
  );
}

/** Le etichette per esteso, sopra gli assi da cui nascono. */
export function Etichette({ p, tipo, fm }: { p: Nucleo; tipo: Tipo; fm: Dati }) {
  const dette = etichette(tipo, fm);
  if (!dette.length) return null;
  return (
    <ul class="gdr-etichette" aria-live="polite">
      {dette.map((e) => (
        <li key={e.nome}>
          <Pastiglia p={p} e={e} /> <small>{daDove(e)}</small>
          {e.chiede && <p>{e.chiede}</p>}
        </li>
      ))}
    </ul>
  );
}

/** Con chi ha senso confrontarla: prima le note collegate, poi le altre del suo tipo, se hanno almeno due assi in comune. */
function confrontabili(p: Nucleo, nota: Nota, chiavi: string[]): Nota[] {
  const comuni = (n: Nota) => chiavi.filter((k) => numero(n.fm[k]) !== undefined).length >= 2;
  const vicine = p.indice.legami(nota).flatMap((l) => (l.altra && !l.finito ? [l.altra] : []));
  return [...new Set([...vicine.sort(perNome), ...p.indice.diTipo(nota.tipo).sort(perNome)])].filter(
    (n) => n.file !== nota.file && comuni(n),
  );
}
export function Confronto(props: {
  p: Nucleo;
  nota: Nota;
  tipo: Tipo;
  fm: Dati;
  con: Nota | null;
  scegli: (n: Nota | null) => void;
}) {
  const { p, nota, tipo, fm, con, scegli } = props;
  const [aperto, setAperto] = useState(false);
  const chiavi = tipo.campi.filter((c) => c.asse && numero(fm[c.chiave]) !== undefined).map((c) => c.chiave);
  if (chiavi.length < 2) return null;
  const altre = aperto || con ? confrontabili(p, nota, chiavi) : [];
  if (!aperto && !con)
    return (
      <button class="gdr-lieve gdr-piccolo gdr-inizio" onClick={() => setAperto(true)}>
        Confronta con un'altra nota
      </button>
    );
  const suo = con && p.config.tipo(con.tipo);
  const { attriti, affinita } = con ? confronta(tipo.campi, fm, con.fm) : { attriti: [], affinita: [] };
  const dice = (chi: Tipo | null | undefined, x: Dati, k: string) => {
    const c = chi?.campi.find((c) => c.chiave === k);
    return c ? (perGenere(c, testo(x.genere)).opzioni.find((o) => o.valore === testo(x[k]))?.nome ?? "") : "";
  };
  return (
    <div class="gdr-fra-due">
      <label class="gdr-riga">
        <span class="gdr-piano">Confronta con</span>
        <select
          class="dropdown"
          value={con?.file.path ?? ""}
          onChange={(e) => scegli(p.indice.nota(e.currentTarget.value) ?? null)}
        >
          <option value="">{altre.length ? "nessuna nota" : "nessun'altra nota con un profilo"}</option>
          {altre.map((n) => (
            <option key={n.file.path} value={n.file.path}>
              {n.nome}
            </option>
          ))}
        </select>
      </label>
      {con && (
        <dl class="gdr-letti">
          <div>
            <dt>Attriti</dt>
            <dd>
              {attriti.length
                ? attriti.map((c) => `${dice(tipo, fm, c.chiave)} contro ${dice(suo, con.fm, c.chiave)}`).join("; ")
                : "nessuno evidente"}
            </dd>
          </div>
          <div>
            <dt>Affinità</dt>
            <dd>{affinita.length ? affinita.map((c) => dice(tipo, fm, c.chiave)).join("; ") : "nessuna evidente"}</dd>
          </div>
        </dl>
      )}
    </div>
  );
}
