/** @file Successione di chi ha guidato una fazione o controllato un luogo. */
import { eVoce, ScegliNota } from "../finestre/scegli";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Icona, LinkNota } from "./comuni";

/** Relazione che definisce la carica per ogni tipo, con la relativa etichetta. */
const POSTI = {
  fazione: { relazione: "guida", titolo: "Guide nel tempo", cambia: "Cambia guida", chi: ["personaggio", "creatura"] },
  luogo: {
    relazione: "controlla",
    titolo: "Controllo nel tempo",
    cambia: "Cambia controllo",
    chi: ["fazione", "personaggio"],
  },
} as const;

/** Successione dei titolari. Il periodo è indicato nel dettaglio della relazione: «dal 790 all'805». */
export function Cariche({ p, nota }: { p: Nucleo; nota: Nota }) {
  const posto = POSTI[nota.tipo as keyof typeof POSTI];
  if (!posto) return null;
  const tutti = p.tempo.cariche(nota, posto.relazione);
  if (!tutti.length) return null;
  const scegli = () =>
    new ScegliNota(p, new Set(posto.chi), nota.file.path, (v) => {
      if (typeof v !== "string") {
        if (!eVoce(v)) void p.tempo.subentra(nota, posto.relazione, v);
        return;
      }
      void p.note.crea(posto.chi[0], v).then((f) => {
        if (f) void p.tempo.subentra(nota, posto.relazione, { file: f, nome: f.basename, tipo: posto.chi[0], fm: {} });
      });
    }).open();
  return (
    <section class="gdr-meccanica">
      <h3>{posto.titolo}</h3>
      <ol class="gdr-cronologia gdr-cariche">
        {tutti.map(({ nota: n, periodo: { dal, al, ruolo, ex }, legame: l }) => (
          <li key={n.file.path} class={l.finito ? "" : "gdr-ora"}>
            <span class="gdr-quando">
              {dal || al ? `${dal || "?"} – ${al || (l.finito ? "?" : "oggi")}` : ex ? "in passato" : "in carica"}
            </span>
            <LinkNota p={p} nota={n} />
            {ruolo && <small>{ruolo}</small>}
            <button
              class="gdr-x clickable-icon"
              aria-label={`${n.nome}: modifica ruolo e periodo`}
              onClick={() => p.legami.chiediMotivo(l)}
            >
              <Icona nome="pencil" />
            </button>
          </li>
        ))}
      </ol>
      <div class="gdr-riga">
        <button
          class="gdr-piccolo"
          title={p.dati.oggi ? `Dal ${p.dati.oggi}: chi è in carica ora risulterà fino a questa data` : ""}
          onClick={scegli}
        >
          <Icona nome="arrow-right-left" /> {posto.cambia}
        </button>
      </div>
    </section>
  );
}
