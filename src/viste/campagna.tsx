/** @file Selettore della campagna attiva. */
import { lista, testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Icona } from "./comuni";

/** In cima alla Home, quando le campagne sono almeno due: quale si gioca. */
export function ScegliCampagna({ p }: { p: Nucleo }) {
  const tutte = p.campagne.tutte(),
    attiva = p.campagne.attiva();
  if (tutte.length < 2 || !attiva) return null;
  return (
    <label class="gdr-riga gdr-quale-campagna">
      <Icona nome="flag" /> Campagna
      <select class="dropdown" value={attiva.file.path} onChange={(e) => void p.campagne.scegli(e.currentTarget.value)}>
        {tutte.map((n) => (
          <option key={n.file.path} value={n.file.path}>
            {n.nome}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Nella nota di una campagna: se è quella che si gioca, a che giorno è, e quanto sanno i giocatori. */
export function PannelloCampagna({ p, nota }: { p: Nucleo; nota: Nota }) {
  const attiva = p.campagne.attiva()?.file === nota.file;
  const sanno = lista(nota.fm.svelate).length,
    indizi = lista(nota.fm.scoperti).length;
  const conta = [
    sanno && `${sanno} ${sanno === 1 ? "voce pubblicata" : "voci pubblicate"} per i giocatori`,
    indizi && `${indizi} ${indizi === 1 ? "indizio trovato" : "indizi trovati"}`,
  ].filter(Boolean);
  return (
    <section>
      {attiva ? (
        <p>
          <Icona nome="flag" /> Campagna attiva{testo(nota.fm.oggi) && `: è il ${testo(nota.fm.oggi)}`}.
        </p>
      ) : (
        <p class="gdr-riga">
          <button class="mod-cta" onClick={() => void p.campagne.scegli(nota.file.path)}>
            <Icona nome="flag" /> Gioca questa campagna
          </button>
          {testo(nota.fm.oggi) && <span class="gdr-piano">Ferma al {testo(nota.fm.oggi)}</span>}
        </p>
      )}
      {conta.length > 0 && <p class="gdr-piano">{conta.join(", ")}.</p>}
    </section>
  );
}

/** Uno stato che, per il giorno di questa campagna, deve ancora arrivare. */
export function NonAncora({ p, nota }: { p: Nucleo; nota: Nota }) {
  if (!nota.futuro) return null;
  const c = p.campagne.attiva();
  return (
    <p class="gdr-futuro">
      <Icona nome="hourglass" /> Dal {nota.futuro.dal}: <b>{nota.futuro.stato}</b>.{" "}
      {c ? `In «${c.nome}» non è ancora successo.` : "Non è ancora successo."}
    </p>
  );
}
