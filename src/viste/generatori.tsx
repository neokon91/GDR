// GENERATORI E «TIENI»: quello che esce da un dado diventa una nota del mondo, già al suo posto.
import type { IdTipo } from "../cuore/entita";
import { useState } from "preact/hooks";
import type { Generato } from "../cuore/generatori";
import { nomeFile, senzaLink } from "../cuore/modello";
import { QUANTO, risponde } from "../cuore/oracolo";
import type { Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { ConLink, Icona, LinkNota, pronta, Sezione } from "./comuni";

/** I tipi che possono nascere da un risultato di tabella. */
const NASCONO: IdTipo[] = ["personaggio", "luogo", "creatura", "oggetto", "pericolo", "evento", "missione", "indizio"];

/** Dà un nome a quello che è uscito e ne fa una nota. */
export function Tieni(props: {
  p: Nucleo;
  tipo: IdTipo | "";
  genere?: string;
  nome: string;
  campi: Dati;
  numeri?: string;
}) {
  const { p, genere, campi, numeri } = props;
  const [aperto, setAperto] = useState(false),
    [tipo, setTipo] = useState<IdTipo>(props.tipo || "personaggio"),
    [nome, setNome] = useState(props.nome),
    [conNumeri, setConNumeri] = useState(true),
    [fatta, setFatta] = useState<Nota | null>(null);
  if (fatta)
    return (
      <span class="gdr-riga">
        <span class="gdr-piano">Nel mondo:</span> <LinkNota p={p} nota={fatta} />
      </span>
    );
  if (!aperto)
    return (
      <button class="gdr-piccolo gdr-inizio" onClick={() => setAperto(true)}>
        <Icona nome="bookmark-plus" /> Crea la nota
      </button>
    );
  const voce = numeri && p.contenuti.voci().some((v) => v.nome === numeri);
  const qui = p.qui.luogo();
  return (
    <form
      class="gdr-riga"
      onSubmit={(e) => {
        e.preventDefault();
        if (!nomeFile(nome)) return;
        void p.qui.tieni(tipo, nome, campi, conNumeri ? numeri : "", genere).then(setFatta);
      }}
    >
      {!props.tipo && (
        <select
          class="dropdown"
          aria-label="Che cos'è"
          value={tipo}
          onChange={(e) => setTipo(e.currentTarget.value as IdTipo)}
        >
          {NASCONO.map((t) => (
            <option key={t} value={t}>
              {p.config.tipo(t)?.nome}
            </option>
          ))}
        </select>
      )}
      <input
        ref={pronta}
        type="text"
        aria-label="Nome"
        placeholder="Nome della nota"
        value={nome}
        onInput={(e) => setNome(e.currentTarget.value)}
      />
      {voce && (
        <label class="gdr-piano">
          <input type="checkbox" checked={conNumeri} onChange={(e) => setConNumeri(e.currentTarget.checked)} /> coi
          numeri di {numeri}
        </label>
      )}
      <button type="submit" class="mod-cta" disabled={!nomeFile(nome)}>
        Crea{qui && ` a ${qui.nome}`}
      </button>
    </form>
  );
}

const Ritira = ({ che, fai }: { che: string; fai: () => void }) => (
  <button class="gdr-x clickable-icon" aria-label={`Ritira ${che}`} onClick={fai}>
    <Icona nome="dices" />
  </button>
);

/** Domanda con risposta sì o no a cui risponde il caso. Senza domanda risponde lo stesso: al tavolo l'hanno già sentita. */
function AlCaso({ prendi }: { prendi?: (t: string) => void }) {
  const [domanda, setDomanda] = useState(""),
    [esito, setEsito] = useState<{ di: string; risposta: string; volta: number } | null>(null);
  const chiedi = (quanto: number) =>
    setEsito((x) => ({
      di: domanda.trim(),
      risposta: risponde(1 + Math.floor(Math.random() * 100), quanto),
      volta: (x?.volta ?? 0) + 1,
    }));
  return (
    <div class="gdr-al-caso">
      <form
        class="gdr-riga"
        onSubmit={(e) => {
          e.preventDefault();
          chiedi(50);
        }}
      >
        <input
          type="text"
          aria-label="Domanda con risposta sì o no"
          placeholder="Domanda, es. la porta è chiusa?"
          value={domanda}
          onInput={(e) => setDomanda(e.currentTarget.value)}
        />
        {Object.entries(QUANTO).map(([nome, quanto]) => (
          <button key={nome} type="button" class="gdr-piccolo" onClick={() => chiedi(quanto)}>
            {nome}
          </button>
        ))}
      </form>
      <div aria-live="polite">
        {esito && (
          <div class="gdr-riga" key={esito.volta}>
            {esito.di && <span>{esito.di}</span>}
            <b>{esito.risposta}</b>
            {prendi && esito.di && (
              <button
                class="gdr-lieve gdr-piccolo"
                onClick={() => {
                  prendi(`${esito.di} ${esito.risposta}.`);
                  setDomanda("");
                  setEsito(null);
                }}
              >
                Aggiungi agli appunti
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** I generatori pronti: funzionano anche in un mondo vuoto, e più il mondo è pieno più ci pescano. */
export function Generatori({ p, prendi }: { p: Nucleo; prendi?: (t: string) => void }) {
  const [g, setG] = useState<Generato | null>(null),
    [volta, setVolta] = useState(0);
  const tipo = g && p.config.tipo(g.di.tipo);
  const righe = g
    ? Object.entries(g.campi)
        .filter(([, v], i, tutte) => v && tutte.findIndex((x) => x[1] === v) === i)
        .map(([k, v]) => ({ k, nome: tipo?.campi.find((c) => c.chiave === k)?.etichetta ?? "", testo: v }))
    : [];
  const cambia = (quale: string) => {
    if (!g) return;
    setG(p.qui.ritira(g, quale));
    setVolta(volta + 1);
  };
  const inRiga = g && `**${g.titolo}.** ${righe.map((r) => r.testo).join(". ")}`;
  return (
    <Sezione p={p} titolo="Improvvisa" chiusa>
      <AlCaso prendi={prendi} />
      <div class="gdr-riga">
        {p.qui.generatori.map((x) => (
          <button
            key={x.id}
            class="gdr-piccolo"
            aria-pressed={g?.di.id === x.id}
            onClick={() => {
              setG(p.qui.genera(x));
              setVolta(volta + 1);
            }}
          >
            <Icona nome={x.icona} /> {x.nome}
          </button>
        ))}
      </div>
      {g && (
        <div class="gdr-generato" key={volta}>
          <div class="gdr-riga">
            <b>{senzaLink(g.titolo)}</b>
            <Ritira che="il nome" fai={() => cambia("titolo")} />
          </div>
          <dl class="gdr-letti">
            {righe.map((r, i) => (
              <div key={i}>
                {r.nome && <dt>{r.nome}</dt>}
                <dd>
                  <ConLink p={p} testo={r.testo} da="" />
                  <Ritira che={r.nome || r.testo} fai={() => cambia(r.k)} />
                </dd>
              </div>
            ))}
          </dl>
          <div class="gdr-riga">
            {g.di.tipo && (
              <Tieni
                p={p}
                tipo={g.di.tipo}
                genere={g.di.genere}
                nome={senzaLink(g.titolo)}
                campi={g.campi}
                numeri={p.qui.somiglia(g)}
              />
            )}
            {prendi && (
              <button class="gdr-piccolo" onClick={() => prendi(inRiga!)}>
                Aggiungi agli appunti
              </button>
            )}
          </div>
        </div>
      )}
    </Sezione>
  );
}
