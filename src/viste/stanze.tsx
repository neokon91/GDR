/** @file Elenco delle stanze di un luogo. */
import type { Document } from "yaml";
import { aggiungi } from "../cuore/blocchi";
import { conDadi } from "../cuore/catalogo";
import { citati } from "../cuore/meccaniche";
import { rendi } from "../cuore/modelli";
import { destinazione, senzaLink } from "../cuore/modello";
import { stanze, type Stanza } from "../cuore/stanze";
import { pieno, testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import { useEffect, useRef, useState } from "preact/hooks";
import { Aggiungi, BloccoRotto, Icona, LinkNota, Md, prontoDentro, useMondo, useNome, ridaiFuoco } from "./comuni";
import { Spartisci } from "./bottino";
import { useLink } from "./link";

type Cambia = (fn: (d: Document) => void) => void;

/** Le stanze di un luogo: che cosa si vede, che cosa nascondono, quali hanno già visto. */
export function Stanze({ p, path, dati, errore }: { p: Nucleo; path: string; dati: Dati; errore: string }) {
  useMondo(p);
  if (errore) return <BloccoRotto errore={errore} />;
  const tutte = stanze(dati);
  const cambia: Cambia = (fn) =>
    void p.note.cambiaBlocco(path, "stanze", fn).then(() => {
      if (tutte.some((s) => s.numero)) return p.stanze.sullaMappa(path);
    });
  const nota = p.indice.nota(path),
    mappa = nota && p.note.risolvi(nota.fm.mappa, path);
  const [daPrendere, setDaPrendere] = useState(0);
  useEffect(() => void p.stanze.daPrendere(path).then(setDaPrendere), [mappa?.path, tutte.length]);
  // Le stanze della mappa di cui non si è ancora scritto niente: una già scritta può prenderne il posto.
  const vuote = tutte.filter((s) => s.numero && !scritta(s));
  return (
    <div class="gdr gdr-stanze">
      <div class="gdr-testa">
        <h2 class="gdr-titolo">Stanze</h2>
        {tutte.length > 0 && (
          <span class="gdr-piano">
            viste {tutte.filter((s) => s.visitata).length} di {tutte.length}
          </span>
        )}
        {nota && !mappa && p.atlas.generatore && (
          <button class="gdr-lieve gdr-piccolo" onClick={() => p.atlas.genera(nota)}>
            <Icona nome="wand-sparkles" /> Genera la mappa in Atlas
          </button>
        )}
        {daPrendere > 0 && (
          <button
            class="gdr-lieve gdr-piccolo"
            onClick={() => void p.stanze.prendi(path).then(() => p.stanze.sullaMappa(path))}
          >
            <Icona nome="map" /> {daPrendere === 1 ? "Importa una stanza" : `Importa ${daPrendere} stanze`} dalla mappa
          </button>
        )}
      </div>
      {tutte.map((s) => (
        <UnaStanza key={s.i} p={p} path={path} s={s} vuote={vuote} cambia={cambia} />
      ))}
      <Aggiungi
        p={p}
        id={path + "stanze"}
        etichetta="Nome della stanza"
        fatto={(nome) => cambia((d) => aggiungi(d, "stanze", { nome }))}
      />
    </div>
  );
}

const scritta = (s: Stanza) => !!(s.vista || s.nasconde || s.bottino || s.visitata) || s.nome !== `Stanza ${s.numero}`;

function UnaStanza(props: { p: Nucleo; path: string; s: Stanza; vuote: Stanza[]; cambia: Cambia }) {
  const { p, path, s, vuote, cambia } = props,
    // Venti stanze appena disegnate stanno in una riga ciascuna, finché non si comincia a riempirle.
    chiusa = !!s.pianta && !s.vista && !s.nasconde && !s.bottino,
    chiave = `${path}|${s.numero || s.i}|aperta`,
    [apri, setApri] = useState(p.schermo.aperte.has(chiave));
  const metti = (chiave: string, v: unknown) =>
    cambia((d) => {
      const dove = ["stanze", s.i];
      // Una stanza scritta solo col nome diventa una voce intera appena le si aggiunge qualcosa.
      if (typeof d.getIn(dove) === "string") d.setIn(dove, d.createNode({ nome: s.nome }));
      if (v) d.setIn([...dove, chiave], v);
      else d.deleteIn([...dove, chiave]);
    });
  const file = destinazione(s.nome) && /^\[\[/.test(s.nome) ? p.note.risolvi(s.nome, path) : null;
  const nota = file && p.indice.nota(file.path),
    qui = p.indice.nota(path);
  const campo = (chiave: "vista" | "nasconde" | "bottino", etichetta: string, aiuto: string) => (
    <Riga
      p={p}
      id={`${path}|${s.i}|${chiave}`}
      nome={`${s.nome}: ${etichetta}`}
      aiuto={aiuto}
      valore={s[chiave]}
      scrivi={(t) => metti(chiave, t)}
    />
  );
  return (
    <div class={`gdr-stanza ${s.visitata ? "gdr-vista" : ""}`}>
      <div class="gdr-voce">
        <input
          type="checkbox"
          aria-label={`${s.nome}: visitata`}
          checked={s.visitata}
          onChange={(e) => metti("visitata", e.currentTarget.checked)}
        />
        {s.numero && <b class="gdr-numero">{s.numero}</b>}
        <div class="gdr-nome-stanza">
          {nota ? (
            <LinkNota p={p} nota={nota} da={path} />
          ) : (
            <Riga
              p={p}
              id={`${path}|${s.i}|nome`}
              nome="Nome della stanza"
              aiuto="Nome della stanza"
              valore={s.nome}
              scrivi={(t) => t && metti("nome", t)}
            />
          )}
        </div>
        {!s.numero && vuote.length > 0 && (
          <select
            aria-label={`${s.nome}: numero sulla mappa`}
            value=""
            onChange={(e) => {
              const v = vuote.find((x) => x.numero === e.currentTarget.value);
              if (v) void p.stanze.numera(path, s, v);
            }}
          >
            <option value="">sulla mappa…</option>
            {vuote.map((x) => (
              <option key={x.numero} value={x.numero}>
                {x.numero}
              </option>
            ))}
          </select>
        )}
        {!nota && chiusa && !apri && (
          <button
            class="gdr-x clickable-icon"
            aria-label={`${s.nome}: descrivi il contenuto`}
            title="Descrivi il contenuto"
            onClick={() => {
              p.schermo.aperte.add(chiave);
              setApri(true);
            }}
          >
            <Icona nome="pencil" />
          </button>
        )}
        {!nota && (
          <button
            class="gdr-x clickable-icon"
            aria-label={`${s.nome}: crea una nota`}
            title="Crea la nota"
            onClick={() => void p.stanze.promuovi(path, s)}
          >
            <Icona nome="file-plus" />
          </button>
        )}
        <button
          class="gdr-x clickable-icon"
          aria-label={`Rimuovi ${s.nome}`}
          onClick={() => cambia((d) => void d.deleteIn(["stanze", s.i]))}
        >
          <Icona nome="x" />
        </button>
      </div>
      {s.pianta && <small class="gdr-piano">{s.pianta}</small>}
      {!nota && (!chiusa || apri) && (
        <div class="gdr-dentro" ref={chiusa && apri ? prontoDentro : null}>
          <Icona nome="eye" />
          {campo("vista", "descrizione", "Descrizione all'ingresso")}
          <Icona nome="eye-off" />
          {campo("nasconde", "contenuto nascosto", "Segreti, trappole")}
          <Icona nome="gem" />
          {campo("bottino", "tesoro", "Es. 40 mo, una pozione")}
        </div>
      )}
      {!nota && s.visitata && s.bottino && qui && (
        <div class="gdr-bottino">
          <Spartisci
            p={p}
            da={qui}
            scritto={s.bottino}
            motivo={`${senzaLink(s.nome)}, tesoro`}
            dove={senzaLink(s.nome)}
          />
        </div>
      )}
      <Insidie p={p} path={path} s={s} />
    </div>
  );
}

/** I pericoli citati in una stanza: da che cosa si notano, che cosa li fa scattare, che cosa fanno, coi numeri del gioco. */
function Insidie({ p, path, s }: { p: Nucleo; path: string; s: Stanza }) {
  const m = p.config.modulo;
  const chi = citati(`${s.vista} ${s.nasconde}`).flatMap((l) => {
    const f = p.note.risolvi(l, path),
      n = f && p.indice.nota(f.path);
    return n?.tipo === "pericolo" ? [n] : [];
  });
  return (
    <>
      {[...new Set(chi)].map((n) => {
        const g = p.qui.numeri(n),
          scheda = m?.schede.pericolo;
        return (
          <div key={n.file.path} class="gdr-insidia">
            <LinkNota p={p} nota={n} da={path} />
            <p>
              {(["segni", "innesco", "effetto"] as const)
                .map((k) => senzaLink(testo(n.fm[k])))
                .filter(Boolean)
                .join(" → ")}
            </p>
            {m && scheda && Object.values(g).some(pieno) && (
              <Md p={p} testo={conDadi(rendi(scheda, g), m.dado)} path={path} classe="gdr-piano" />
            )}
          </div>
        );
      })}
    </>
  );
}

/** Un testo dentro il blocco. Scrivere ricrea il blocco: il cursore va dove l'utente stava andando. */
export function Riga({
  p,
  id,
  nome,
  aiuto,
  valore,
  scrivi,
}: {
  p: Nucleo;
  id: string;
  nome: string;
  aiuto: string;
  valore: string;
  scrivi: (t: string) => void;
}) {
  const [t, setT] = useState(valore);
  const r = useRef<HTMLTextAreaElement>(null);
  const [etichetta, nascosta] = useNome(nome);
  const suggerisce = useLink(p, r);
  const ora = useRef(t);
  ora.current = t;
  useEffect(() => setT(valore), [valore]);
  useEffect(() => {
    ridaiFuoco(p, id, r.current);
    // Cambiare nota mentre si scrive non deve far perdere niente.
    return () => {
      if (r.current === null && ora.current.trim() !== valoreScritto.current) scriviOra.current(ora.current.trim());
    };
  }, []);
  const valoreScritto = useRef(valore);
  const scriviOra = useRef(scrivi);
  scriviOra.current = scrivi;
  return (
    <div class="gdr-cresce" data-testo={t || aiuto}>
      {nascosta}
      <textarea
        ref={r}
        rows={1}
        data-fuoco={id}
        {...etichetta}
        placeholder={aiuto}
        value={t}
        onInput={(e) => {
          ora.current = e.currentTarget.value;
          setT(e.currentTarget.value);
        }}
        onBlur={(e) => {
          // Quello che si legge nella casella: lo stato può essere ancora quello di prima dell'ultima lettera.
          const pulito = e.currentTarget.value.trim();
          if (pulito === valoreScritto.current) return;
          valoreScritto.current = pulito;
          p.schermo.fuoco = (e.relatedTarget as HTMLElement | null)?.dataset?.fuoco ?? "";
          scrivi(pulito);
        }}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || e.shiftKey || e.isComposing || suggerisce()) return;
          e.preventDefault();
          e.currentTarget.blur();
        }}
      />
    </div>
  );
}
