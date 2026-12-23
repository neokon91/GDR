import { useState } from "preact/hooks";
import type Nucleo from "../main";
import { destinazione } from "../cuore/modello";
import { numero, testo, type Dati } from "../cuore/valori";
import { combattenti, nuoviPunti, ordine, passa, type Combattente } from "../cuore/scontro";
import { Aggiungi, BloccoRotto, Icona, Md, useMondo } from "./comuni";

type Cambia = Parameters<Nucleo["note"]["cambiaBlocco"]>[2];

/** Uno scontro per qualunque gioco: turni, punti, condizioni. Il modulo dice solo quali campi leggere. */
export function Scontro({ p, path, dati, errore }: { p: Nucleo; path: string; dati: Dati; errore: string }) {
  useMondo(p);
  if (errore) return <BloccoRotto errore={errore} />;
  const cc = combattenti(dati),
    o = ordine(cc),
    turno = testo(dati.turno),
    round = numero(dati.round) ?? 0,
    iniziativa = p.config.modulo?.scontro.iniziativa ?? "";
  const cambia = (fn: Cambia) => void p.note.cambiaBlocco(path, "scontro", fn);
  const vai = (verso: 1 | -1) => {
    const r = passa(cc, turno, round, verso);
    if (r)
      cambia((d) => {
        d.set("round", r.round);
        d.set("turno", r.turno);
      });
  };
  return (
    <div class="gdr gdr-scontro">
      <div class="gdr-testa">
        <h2 class="gdr-titolo">{round ? `Round ${round}` : "Pronti a cominciare"}</h2>
        <div class="gdr-riga">
          {iniziativa && !round && cc.length > 0 && (
            <button onClick={() => void p.scontri.tiraIniziativa(path)}>
              <Icona nome="dices" /> Iniziativa
            </button>
          )}
          {round > 0 && (
            <button aria-label="Turno precedente" onClick={() => vai(-1)}>
              <Icona nome="chevron-left" />
            </button>
          )}
          {cc.length > 0 && (
            <button class="mod-cta" onClick={() => vai(1)}>
              {round ? "Turno dopo" : "Comincia"}
            </button>
          )}
        </div>
      </div>
      {o.map((c) => (
        <Riga key={c.id} p={p} path={path} c={c} attivo={round > 0 && c.id === turno} cambia={cambia} />
      ))}
      {!cc.length && (
        <p class="gdr-piano">
          Nessuno in campo. Scrivi un nome, o <code>Goblin x3</code> per averne tre.
        </p>
      )}
      <Aggiungi
        p={p}
        id={path + "combattenti"}
        etichetta="Chi entra? Per esempio Goblin x3"
        fatto={(t) => void p.scontri.schieraScritto(path, t)}
      />
      <div class="gdr-riga">
        <button onClick={() => p.scontri.scegliChi(path)}>
          <Icona nome="user-plus" /> Dal mondo
        </button>
        {p.contenuti.voci().length > 0 && (
          <button onClick={() => p.contenuti.consulta()}>
            <Icona nome="book-open" /> Consulta
          </button>
        )}
        {!cc.some((c) => c.gruppo) && p.scontri.gruppo().length > 0 && (
          <button onClick={() => void p.scontri.schieraGruppo(path)}>
            <Icona nome="users" /> Il gruppo
          </button>
        )}
        {p.atlas.api && cc.length > 0 && (
          <button onClick={() => void p.atlas.tokenScontro(path, dati)}>
            <Icona nome="circle-user" /> Token in Atlas
          </button>
        )}
        {round > 0 && (
          <button onClick={() => void p.scontri.fine(path)}>
            <Icona nome="flag" /> Fine scontro
          </button>
        )}
      </div>
    </div>
  );
}

function Riga({
  p,
  path,
  c,
  attivo,
  cambia,
}: {
  p: Nucleo;
  path: string;
  c: Combattente;
  attivo: boolean;
  cambia: (fn: Cambia) => void;
}) {
  const [punti, setPunti] = useState(""),
    [stato, setStato] = useState(""),
    nome = p.config.modulo?.scontro.nome ?? "Punti",
    qui = (k: string) => ["combattenti", c.i, k];
  const applica = (e: Event) => {
    e.preventDefault();
    const n = nuoviPunti(c.punti, c.massimo, punti);
    if (n === null) return;
    setPunti("");
    cambia((d) => {
      d.setIn(qui("punti"), n);
      if (c.massimo === undefined && c.punti === undefined) d.setIn(qui("massimo"), n);
    });
  };
  const aggiungiStato = (e: Event) => {
    e.preventDefault();
    const s = stato.trim();
    if (!s || c.stati.includes(s)) return;
    setStato("");
    cambia((d) => d.setIn(qui("stati"), d.createNode([...c.stati, s])));
  };
  return (
    <div
      class={`gdr-combattente ${attivo ? "gdr-attivo" : ""} ${c.fuori ? "gdr-fuori" : ""}`}
      aria-current={attivo ? "true" : undefined}
    >
      <input
        class="gdr-iniz"
        type="number"
        aria-label={`Iniziativa di ${c.nome}`}
        placeholder="—"
        value={c.iniziativa ?? ""}
        onChange={(e) => {
          const n = numero(e.currentTarget.value);
          cambia((d) => {
            if (n === undefined) d.deleteIn(qui("iniziativa"));
            else d.setIn(qui("iniziativa"), n);
          });
        }}
      />
      <div class="gdr-chi">
        {c.voce && p.contenuti.voce(c.voce) ? (
          <button class="gdr-lieve gdr-nome" onClick={() => p.contenuti.consulta(p.contenuti.voce(c.voce))}>
            {c.nome}
          </button>
        ) : (
          <Md
            p={p}
            testo={!c.nota ? c.nome : c.nota.includes(c.nome) ? c.nota : `[[${destinazione(c.nota)}|${c.nome}]]`}
            path={path}
          />
        )}
        <div class="gdr-riga">
          {c.stati.map((s) => (
            <button
              key={s}
              class="gdr-piccolo"
              aria-label={`Togli ${s}`}
              onClick={() =>
                cambia((d) => {
                  const resto = c.stati.filter((x) => x !== s);
                  if (resto.length) d.setIn(qui("stati"), d.createNode(resto));
                  else d.deleteIn(qui("stati"));
                })
              }
            >
              {s} ×
            </button>
          ))}
          <form onSubmit={aggiungiStato}>
            <input
              class="gdr-stato"
              type="text"
              aria-label={`Condizione di ${c.nome}`}
              placeholder="condizione"
              value={stato}
              onInput={(e) => setStato(e.currentTarget.value)}
            />
          </form>
        </div>
      </div>
      <form class="gdr-punti" onSubmit={applica}>
        <span>
          {c.punti ?? "—"}
          {c.massimo !== undefined && <small>/{c.massimo}</small>} <small>{nome}</small>
        </span>
        <input
          type="text"
          inputMode="text"
          aria-label={`${nome} di ${c.nome}: -5, +3 o il totale`}
          placeholder="-5"
          value={punti}
          onInput={(e) => setPunti(e.currentTarget.value)}
        />
      </form>
      <div class="gdr-azioni">
        <button
          class="gdr-x clickable-icon"
          aria-label={c.fuori ? `${c.nome} rientra` : `${c.nome} è fuori`}
          onClick={() =>
            cambia((d) => {
              if (c.fuori) d.deleteIn(qui("fuori"));
              else d.setIn(qui("fuori"), true);
            })
          }
        >
          <Icona nome={c.fuori ? "undo-2" : "skull"} />
        </button>
        <button
          class="gdr-x clickable-icon"
          aria-label={`Togli ${c.nome}`}
          onClick={() =>
            cambia((d) => {
              d.deleteIn(["combattenti", c.i]);
            })
          }
        >
          <Icona nome="x" />
        </button>
      </div>
    </div>
  );
}
