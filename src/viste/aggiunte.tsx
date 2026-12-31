/** @file Regole aggiuntive nella campagna, in sessione e nella scheda del personaggio. */
import { useState } from "preact/hooks";
import { stato, type Traccia } from "../cuore/aggiunte";
import { aggiungi } from "../cuore/blocchi";
import { numero, testo, lista, oggetto } from "../cuore/valori";
import { FinestraRegola } from "../finestre/regola";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Icona, LinkNota, Sezione } from "./comuni";

/** Converte in frase: «li seguono» diventa «Li seguono.» */
const frase = (t: string) => t.replace(/^\p{Ll}/u, (x) => x.toUpperCase()) + (/[.!?…]$/.test(t) ? "" : ".");
/** Numero massimo di valori rappresentati come caselle. */
const CASELLE = 12;

/** Selezione delle regole attive; quando chiusa mostra solo quelle in uso. */
export function RegoleAlTavolo({ p }: { p: Nucleo }) {
  const [aperte, setAperte] = useState(false);
  const accese = p.aggiunte.accese();
  return (
    <section class="gdr-regole">
      <button class="gdr-lieve gdr-piccolo gdr-inizio" aria-expanded={aperte} onClick={() => setAperte(!aperte)}>
        <Icona nome="sliders-horizontal" /> Regole aggiuntive
        {accese.length > 0 && <b>: {accese.map((a) => a.nome).join(", ")}</b>}
      </button>
      {aperte && (
        <>
          <p class="gdr-piano">
            Si applicano a qualsiasi gioco, solo per questo gruppo. La disattivazione non elimina i dati.
          </p>
          {p.config.aggiunte.map((a) => (
            <label key={a.id} class="gdr-spunta">
              <input
                type="checkbox"
                checked={accese.includes(a)}
                onChange={(e) => void p.aggiunte.accendi(a.id, e.currentTarget.checked)}
              />
              <span>
                <b>{a.nome}</b>
                {a.descrizione && <small class="gdr-piano">{a.descrizione}</small>}
              </span>
            </label>
          ))}
          <button
            class="gdr-piccolo"
            onClick={() => new FinestraRegola(p, (id) => void p.aggiunte.accendi(id, true)).open()}
          >
            <Icona nome="plus" /> Crea una regola
          </button>
        </>
      )}
    </section>
  );
}

function UnaTraccia({ p, nota, t }: { p: Nucleo; nota: Nota; t: Traccia }) {
  const { ora, massimo, pesa } = stato(t, nota.fm);
  const metti = (n: number) => void p.aggiunte.segna(nota, t.id, Math.max(0, Math.min(massimo, n)));
  return (
    <div class="gdr-traccia">
      <div class="gdr-riga">
        <span class="gdr-traccia-nome">
          {t.nome}
          {!t.suo && (
            <small class="gdr-piano">
              {" "}
              {ora}/{massimo}
            </small>
          )}
        </span>
        <button
          class="gdr-x clickable-icon"
          aria-label={`${nota.nome}, ${t.nome}: meno`}
          disabled={ora <= 0}
          onClick={() => metti(ora - 1)}
        >
          <Icona nome="minus" />
        </button>
        {massimo <= CASELLE ? (
          <span class="gdr-tacche" role="img" aria-label={`${ora} su ${massimo}`}>
            {Array.from({ length: massimo }, (_, i) => (
              <i key={i} class={i < ora ? "gdr-piena" : ""} />
            ))}
          </span>
        ) : (
          <Numero nome={`${nota.nome}, ${t.nome}`} valore={ora} metti={metti} />
        )}
        <button
          class="gdr-x clickable-icon"
          aria-label={`${nota.nome}, ${t.nome}: più`}
          disabled={ora >= massimo}
          onClick={() => metti(ora + 1)}
        >
          <Icona nome="plus" />
        </button>
        {t.suo && (
          <span class="gdr-piano">
            su{" "}
            <Numero
              nome={`${nota.nome}, ${t.nome}, massimo`}
              valore={massimo}
              metti={(n) => void p.aggiunte.segna(nota, `${t.id}_max`, n > 0 ? n : null)}
            />
          </span>
        )}
      </div>
      {pesa && <p class="gdr-pesa">{frase(pesa)}</p>}
    </div>
  );
}
function Numero({ nome, valore, metti }: { nome: string; valore: number; metti: (n: number) => void }) {
  return (
    <input
      class="gdr-numerino"
      type="number"
      inputMode="numeric"
      min={0}
      aria-label={nome}
      value={valore}
      onChange={(e) => {
        const n = numero(e.currentTarget.value);
        if (n !== undefined) metti(Math.floor(n));
        else e.currentTarget.value = String(valore);
      }}
    />
  );
}

/** Tracce di una nota: individuali per i personaggi, comuni per la campagna. */
export function Tracce({ p, nota }: { p: Nucleo; nota: Nota }) {
  const sue =
    nota.fm.genere === "giocante"
      ? p.aggiunte.tracce("giocante")
      : p.cassa.dove()?.file === nota.file
        ? p.aggiunte.tracce("gruppo")
        : [];
  if (!sue.length) return null;
  return (
    <div class="gdr-tracce">
      {sue.map((t) => (
        <UnaTraccia key={t.id} p={p} nota={nota} t={t} />
      ))}
    </div>
  );
}

/** Tracce di tutto il gruppo. */
export function TracceDelGruppo({ p }: { p: Nucleo }) {
  const gruppo = p.aggiunte.tracce("giocante").length ? p.indice.gruppo() : [],
    dove = p.aggiunte.tracce("gruppo").length ? p.cassa.dove() : null;
  if (!gruppo.length && !dove) return null;
  return (
    <Sezione p={p} titolo="Stato del gruppo">
      {dove && <Tracce p={p} nota={dove} />}
      {gruppo.map((n) => (
        <div key={n.file.path} class="gdr-suo-stato">
          <LinkNota p={p} nota={n} da="" />
          <Tracce p={p} nota={n} />
        </div>
      ))}
    </Sezione>
  );
}

/** Domande di fine sessione. Le risposte affermative sono registrate nella sessione. */
export function Bilancio({ p, path, dati }: { p: Nucleo; path: string; dati: Record<string, unknown> }) {
  const con = p.aggiunte.accese().filter((a) => a.domande.length),
    si = lista(dati.si).map(testo);
  if (!con.length) return null;
  const cambia = (d: string, acceso: boolean) =>
    void p.note.cambiaBlocco(path, "sessione", (doc) => {
      if (acceso) return aggiungi(doc, "si", d);
      const i = lista(oggetto(doc.toJS()).si).map(testo).indexOf(d);
      if (i >= 0) doc.deleteIn(["si", i]);
    });
  return (
    <Sezione p={p} titolo="Domande di fine sessione">
      {con.map((a) => {
        const quanti = a.domande.filter((d) => si.includes(d)).length;
        return (
          <div key={a.id}>
            {a.domande.map((d) => (
              <label key={d} class="gdr-spunta">
                <input type="checkbox" checked={si.includes(d)} onChange={(e) => cambia(d, e.currentTarget.checked)} />
                <span>{d}</span>
              </label>
            ))}
            {quanti > 0 && a.premio && (
              <p class="gdr-piano">
                {quanti === 1 ? "Un sì" : `${quanti} sì`}: per ognuno, {a.premio}.
              </p>
            )}
          </div>
        );
      })}
    </Sezione>
  );
}
