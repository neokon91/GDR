// CHE COSA NE SEGUE: quando qualcosa finisce o un segreto viene fuori, a chi importa. Si propone, non si scrive da sé.
import { useState } from "preact/hooks";
import { finitoDavvero, frase, peso } from "../cuore/conseguenze";
import { INDIZI } from "../cuore/meccaniche";
import { testo, perNome } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Icona, LinkNota } from "./comuni";

const POCHI = 6;
type Colpita = { nota: Nota; perche: string; peso: number };

function colpite(p: Nucleo, nota: Nota): Colpita[] {
  const out = new Map<string, Colpita>();
  for (const l of p.indice.legami(nota)) {
    const x = l.altra;
    if (
      !x ||
      l.finito ||
      x.altrui ||
      finitoDavvero(x.fm.stato) ||
      ["sessione", "campagna", "avventura", "scontro"].includes(x.tipo)
    )
      continue;
    const perche = frase(l.relazione.id, l.inversa, l.relazione.etichetta === l.relazione.inversa),
      quanto = peso(l.relazione.id, l.inversa),
      gia = out.get(x.file.path);
    if (perche && (!gia || quanto < gia.peso)) out.set(x.file.path, { nota: x, perche, peso: quanto });
  }
  return [...out.values()].sort((a, b) => a.peso - b.peso || perNome(a.nota, b.nota));
}

export function Conseguenze({ p, nota }: { p: Nucleo; nota: Nota }) {
  if (nota.tipo === "segreto") return <Scoperta p={p} nota={nota} />;
  if (!finitoDavvero(nota.fm.stato)) return null;
  const chi = colpite(p, nota);
  if (!chi.length) return null;
  return <Elenco p={p} nota={nota} chi={chi} titolo="Che cosa ne segue" />;
}

function Elenco({ p, nota, chi, titolo }: { p: Nucleo; nota: Nota; chi: Colpita[]; titolo: string }) {
  const [tutte, setTutte] = useState(false);
  const eventi = p.qui.verso(nota, "causa");
  return (
    <section class="gdr-meccanica">
      <h3>{titolo}</h3>
      <ul>
        {(tutte ? chi : chi.slice(0, POCHI)).map((x) => (
          <li key={x.nota.file.path}>
            <LinkNota p={p} nota={x.nota} da={nota.file.path} /> <small>{x.perche}</small>
          </li>
        ))}
      </ul>
      <div class="gdr-riga">
        {chi.length > POCHI && !tutte && (
          <button class="gdr-lieve gdr-piccolo" onClick={() => setTutte(true)}>
            E altri {chi.length - POCHI}
          </button>
        )}
        {p.config.modello.relazioni.find((r) => r.id === "causa")?.da.includes(nota.tipo) && (
          <button class="gdr-piccolo" onClick={() => p.tempo.chiediConseguenza(nota)}>
            <Icona nome="git-branch" /> Crea l'evento che ne segue
          </button>
        )}
      </div>
      {eventi.length > 0 && (
        <p class="gdr-riga">
          <span class="gdr-piano">Ne è già nato:</span>
          {eventi.map((n) => (
            <LinkNota key={n.file.path} p={p} nota={n} da={nota.file.path} />
          ))}
        </p>
      )}
    </section>
  );
}

/** Un segreto: quanti indizi ci portano, e che cosa si muove quando il gruppo ci arriva. */
function Scoperta({ p, nota }: { p: Nucleo; nota: Nota }) {
  const indizi = p.qui.verso(nota, "porta_a", true),
    trovati = indizi.filter((n) => n.fm.svelato === true).length,
    sanno = p.qui.verso(nota, "conosce", true).filter((n) => !finitoDavvero(n.fm.stato)),
    si = nota.fm.svelato === true;
  const di = p.qui.verso(nota, "riguarda");
  return (
    <section class="gdr-meccanica">
      <h3>{si ? "Il gruppo lo sa" : "Il gruppo non lo sa"}</h3>
      <div class="gdr-riga">
        {!si && (
          <span class="gdr-piano">
            {indizi.length
              ? `Indizi trovati: ${trovati} di ${indizi.length}.`
              : "Nessun indizio porta fin qui, per ora."}
            {indizi.length < INDIZI && ` Con ${INDIZI} è difficile che lo manchino tutti.`}
          </span>
        )}
        <button class="gdr-piccolo" onClick={() => void p.campagne.segna(nota, "svelato", !si)}>
          <Icona nome={si ? "eye-off" : "eye"} /> {si ? "Segna come non scoperto" : "Segna come scoperto"}
        </button>
      </div>
      {si && testo(nota.fm.conseguenza) && <p>{testo(nota.fm.conseguenza)}</p>}
      {si && (sanno.length > 0 || di.length > 0) && (
        <ul>
          {sanno.map((n) => (
            <li key={n.file.path}>
              <LinkNota p={p} nota={n} da={nota.file.path} /> <small>non è più solo a saperlo</small>{" "}
              {["personaggio", "fazione"].includes(n.tipo) && n.fm.genere !== "giocante" && (
                <button
                  class="gdr-piccolo"
                  onClick={() => void p.reputazione.muovi(n, -1, `avete scoperto ${nota.nome}`)}
                >
                  Diventa ostile al gruppo
                </button>
              )}
            </li>
          ))}
          {di
            .filter((n) => !sanno.some((x) => x.file === n.file))
            .map((n) => (
              <li key={n.file.path}>
                <LinkNota p={p} nota={n} da={nota.file.path} /> <small>è la persona o la cosa di cui si parla</small>
              </li>
            ))}
        </ul>
      )}
    </section>
  );
}
