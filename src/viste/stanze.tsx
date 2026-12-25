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
import { Aggiungi, BloccoRotto, Icona, LinkNota, Md, useMondo, useNome, ridaiFuoco } from "./comuni";
import { Spartisci } from "./bottino";
import { useLink } from "./link";

type Cambia = (fn: (d: Document) => void) => void;

/** Le stanze di un luogo: che cosa si vede, che cosa nascondono, quali hanno già visto. */
export function Stanze({ p, path, dati, errore }: { p: Nucleo; path: string; dati: Dati; errore: string }) {
  useMondo(p);
  if (errore) return <BloccoRotto errore={errore} />;
  const tutte = stanze(dati);
  const cambia: Cambia = (fn) => void p.note.cambiaBlocco(path, "stanze", fn);
  return (
    <div class="gdr gdr-stanze">
      <div class="gdr-testa">
        <h2 class="gdr-titolo">Stanze</h2>
        {tutte.length > 0 && (
          <span class="gdr-piano">
            viste {tutte.filter((s) => s.visitata).length} di {tutte.length}
          </span>
        )}
      </div>
      {tutte.map((s) => (
        <UnaStanza key={s.i} p={p} path={path} s={s} cambia={cambia} />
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

function UnaStanza({ p, path, s, cambia }: { p: Nucleo; path: string; s: Stanza; cambia: Cambia }) {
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
  const campo = (chiave: "vista" | "nasconde" | "tesoro", etichetta: string, aiuto: string) => (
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
        {!nota && (
          <button
            class="gdr-x clickable-icon"
            aria-label={`${s.nome}: fanne una nota`}
            title="Fanne una nota"
            onClick={() => void p.stanze.promuovi(path, s)}
          >
            <Icona nome="file-plus" />
          </button>
        )}
        <button
          class="gdr-x clickable-icon"
          aria-label={`Togli ${s.nome}`}
          onClick={() => cambia((d) => void d.deleteIn(["stanze", s.i]))}
        >
          <Icona nome="x" />
        </button>
      </div>
      {!nota && (
        <div class="gdr-dentro">
          <Icona nome="eye" />
          {campo("vista", "che cosa si vede", "Che cosa si vede entrando")}
          <Icona nome="eye-off" />
          {campo("nasconde", "contenuto nascosto", "Segreti, trappole")}
          <Icona nome="gem" />
          {campo("tesoro", "tesoro", "Che cosa trovano: es. 40 mo, una pozione")}
        </div>
      )}
      {!nota && s.visitata && s.tesoro && qui && (
        <div class="gdr-bottino">
          <Spartisci
            p={p}
            da={qui}
            scritto={s.tesoro}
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
function Riga({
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
    <div class="gdr-cresce" data-testo={t}>
      {nascosta}
      <textarea
        ref={r}
        rows={1}
        data-fuoco={id}
        {...etichetta}
        placeholder={aiuto}
        value={t}
        onInput={(e) => setT(e.currentTarget.value)}
        onBlur={(e) => {
          const pulito = t.trim();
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
