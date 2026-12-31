/** @file Elenco spuntabile di una sessione. */
import { Fragment, type ComponentChildren } from "preact";
import { aggiungi } from "../cuore/blocchi";
import type { VoceSessione } from "../cuore/sessione";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Aggiungi, Icona, LinkNota, Md, Sezione } from "./comuni";

type PropsElenco = {
  p: Nucleo;
  path: string;
  titolo: string;
  /** Posizione delle voci nel blocco e chiave dello stato. */
  chiave: string;
  spunta: string;
  tutte: VoceSessione[];
  /** Se presente, consente di aggiungere e rimuovere voci. */
  nuova?: string;
  children?: ComponentChildren;
  /** Contenuto aggiuntivo di una voce. */
  sotto?: (v: VoceSessione) => ComponentChildren;
};
/** Elenchi con stato di una sessione. */
export function Elenco({ p, path, titolo, chiave, spunta, tutte, nuova, children, sotto }: PropsElenco) {
  const cambia = (fn: Parameters<Nucleo["note"]["cambiaBlocco"]>[2]) => void p.note.cambiaBlocco(path, "sessione", fn);
  const segna = (v: VoceSessione, si: boolean) =>
    void p.annulla.insieme(async () => {
      await p.note.cambiaBlocco(path, "sessione", (d) => {
        if (v.semplice) d.setIn([chiave, v.i], d.createNode({ testo: v.testo, [spunta]: si }));
        else d.setIn([chiave, v.i, spunta], si);
      });
      if (chiave === "scene") await p.sessioni.giocata(v.testo, si);
    });
  return (
    <Sezione titolo={titolo}>
      {tutte.map((v) => (
        <Fragment key={v.i}>
          <div class={`gdr-voce ${v.si ? "gdr-fatta" : ""}`}>
            <input
              type="checkbox"
              checked={v.si}
              aria-label={v.testo}
              onChange={(e) => segna(v, e.currentTarget.checked)}
            />
            <Md p={p} testo={v.testo} path={path} />
            {nuova && (
              <button
                class="gdr-x clickable-icon"
                aria-label={`Rimuovi: ${v.testo}`}
                onClick={() =>
                  cambia((d) => {
                    d.deleteIn([chiave, v.i]);
                  })
                }
              >
                <Icona nome="x" />
              </button>
            )}
          </div>
          {sotto?.(v)}
        </Fragment>
      ))}
      {children || (!tutte.length && !nuova && <p class="gdr-piano">Nessuna voce.</p>)}
      {nuova && (
        <Aggiungi
          p={p}
          id={path + chiave}
          etichetta={nuova}
          fatto={(t) => cambia((d) => aggiungi(d, chiave, { testo: t, [spunta]: false }))}
        />
      )}
    </Sezione>
  );
}

/** Lo stato di un indizio è memorizzato nella sua nota, comune a tutte le sessioni. */
export function Indizio(props: {
  p: Nucleo;
  path: string;
  nota: Nota;
  perche?: string;
  /** Un indizio trovato è aggiunto alle note della sessione, che ne documenta la scoperta. */
  sessione?: Nota;
}) {
  const { p, path, nota, perche, sessione } = props;
  const svelato = nota.fm.svelato === true;
  const segna = (si: boolean) =>
    void p.annulla.insieme(async () => {
      const relazione = p.config.modello.relazioni.find((r) => r.id === "in_gioco");
      if (si && sessione && relazione) await p.legami.lega(sessione, nota, { relazione, inversa: false });
      await p.campagne.segna(nota, "svelato", si);
    });
  return (
    <div class={`gdr-voce ${svelato ? "gdr-fatta" : ""}`}>
      <input
        type="checkbox"
        checked={svelato}
        aria-label={nota.nome}
        onChange={(e) => segna(e.currentTarget.checked)}
      />
      <div>
        <LinkNota p={p} nota={nota} da={path} /> {perche && <small>{perche}</small>}
      </div>
    </div>
  );
}
