/** @file Risultati dei generatori e loro conversione in note. */
import type { IdTipo } from "../cuore/entita";
import { useState } from "preact/hooks";
import type { Generato, Generatore } from "../cuore/generatori";
import { nomeFile, senzaLink } from "../cuore/modello";
import { QUANTO, risponde } from "../cuore/oracolo";
import { testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { FinestraGenera } from "../finestre/genera";
import { Tratti } from "./profilo";
import { inRiga } from "../cuore/profilo";
import { ConLink, Icona, LinkNota, pronta, Sezione } from "./comuni";

/** Tipi di nota creabili dal risultato di una tabella. */
const NASCONO: IdTipo[] = ["personaggio", "luogo", "creatura", "oggetto", "pericolo", "evento", "missione", "indizio"];

/** Creazione di una nota da un risultato. */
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

/** Oracolo a risposta sì o no. La domanda è facoltativa. */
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

/** Risultato: rigenerazione parziale, conversione in nota o aggiunta agli appunti. */
function Esito({ p, g, cambia, prendi }: { p: Nucleo; g: Generato; cambia: (g: Generato) => void; prendi?: Prendi }) {
  const tipo = p.config.tipo(g.di.tipo);
  const righe = Object.entries(g.campi)
    .filter(([, v], i, tutte) => v && tutte.findIndex((x) => x[1] === v) === i)
    .map(([k, v]) => ({ k, nome: tipo?.campi.find((c) => c.chiave === k)?.etichetta ?? "", testo: v }));
  const ritira = (quale: string) => cambia(p.qui.ritira(g, quale));
  return (
    <div class="gdr-generato">
      <div class="gdr-riga">
        <b>{senzaLink(g.titolo)}</b>
        <Ritira che="il nome" fai={() => ritira("titolo")} />
      </div>
      {tipo && <Tratti p={p} tipo={tipo} fm={g.assi} />}
      <dl class="gdr-letti">
        {righe.map((r) => (
          <div key={r.k}>
            {r.nome && <dt>{r.nome}</dt>}
            <dd>
              {r.testo.split("\n").map((x, i) => (
                <span key={i} class={i ? "gdr-a-capo" : ""}>
                  <ConLink p={p} testo={x} da="" />{" "}
                </span>
              ))}
              <Ritira che={r.nome || r.testo} fai={() => ritira(r.k)} />
            </dd>
          </div>
        ))}
      </dl>
      <div class="gdr-riga">
        {g.di.tipo && (
          <Tieni
            p={p}
            tipo={g.di.tipo}
            genere={testo(g.assi.genere)}
            nome={senzaLink(g.titolo)}
            campi={{ ...g.campi, ...g.assi }}
            numeri={p.qui.somiglia(g)}
          />
        )}
        {prendi && (
          <button
            class="gdr-piccolo"
            onClick={() => prendi(`**${g.titolo}.** ${righe.map((r) => r.testo).join(". ")}`)}
          >
            Aggiungi agli appunti
          </button>
        )}
      </div>
    </div>
  );
}
/** Elenco di nomi convertibili in note. */
function Elenco({ p, nomi, tipo, fatto }: { p: Nucleo; nomi: string[]; tipo: IdTipo | ""; fatto?: () => void }) {
  return (
    <div class="gdr-generato">
      <div class="gdr-riga">
        {nomi.map((n) => (
          <button
            key={n}
            class="gdr-piccolo"
            title="Crea una nota con questo nome"
            onClick={() => {
              fatto?.();
              p.finestraCrea(n, null, tipo);
            }}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}
type Prendi = (t: string) => void;
type Uscito = { di: Generatore; uno: Generato | null; nomi: string[] };
const DIECI = 10;
/** Esegue il generatore fino a ottenere risultati distinti. */
function lancia(p: Nucleo, di: Generatore): Uscito {
  if (di.quanti < 2) return { di, uno: p.qui.genera(di), nomi: [] };
  const nomi = new Set<string>();
  for (let i = 0; i < di.quanti * DIECI && nomi.size < di.quanti; i++) nomi.add(senzaLink(p.qui.genera(di).titolo));
  return { di, uno: null, nomi: [...nomi] };
}

const AL_TAVOLO = "Al tavolo";
/** Generatori predefiniti, con riferimenti alle note del mondo se disponibili. */
export function TuttiGeneratori(props: { p: Nucleo; quali: Generatore[]; prendi?: Prendi; fatto?: () => void }) {
  const { p, quali, prendi, fatto } = props;
  const [x, setX] = useState<Uscito | null>(null),
    [volta, setVolta] = useState(0);
  const mostra = (nuovo: Uscito) => (setX(nuovo), setVolta(volta + 1));
  const gruppi = [...new Set(quali.map((g) => g.gruppo))];
  return (
    <>
      <Tono p={p} />
      {gruppi.map((nome) => (
        <div key={nome} class={gruppi.length > 1 ? "gdr-gruppo-generatori" : ""}>
          {gruppi.length > 1 && <h3>{nome}</h3>}
          <div class="gdr-riga">
            {quali
              .filter((g) => g.gruppo === nome)
              .map((g) => (
                <button
                  key={g.id}
                  type="button"
                  class="gdr-piccolo"
                  aria-pressed={x?.di.id === g.id}
                  onClick={() => mostra(lancia(p, g))}
                >
                  <Icona nome={g.icona} /> {g.nome}
                </button>
              ))}
          </div>
          {/* Il risultato è mostrato sotto il gruppo di appartenenza. */}
          {x?.di.gruppo === nome && (
            <div key={volta} aria-live="polite">
              {x.uno ? (
                <Esito p={p} g={x.uno} cambia={(uno) => mostra({ ...x, uno })} prendi={prendi} />
              ) : (
                <Elenco p={p} nomi={x.nomi} tipo={x.di.tipo} fatto={fatto} />
              )}
            </div>
          )}
        </div>
      ))}
    </>
  );
}
/** Tono che orienta i risultati, con il collegamento alla nota in cui è definito. */
function Tono({ p }: { p: Nucleo }) {
  const di = p.campagne.attiva() ?? p.indice.mondo(),
    tipo = di && p.config.tipo(di.tipo);
  if (!di || !tipo) return null;
  const detto = inRiga(tipo, p.qui.tono());
  return (
    <p class="gdr-piano">
      {detto ? `Tono: ${detto}.` : "Tono non indicato: si imposta con gli assi di"} <LinkNota p={p} nota={di} />
    </p>
  );
}
/** Strumenti rapidi durante la sessione; gli altri sono in una finestra dedicata. */
export function Generatori({ p, prendi }: { p: Nucleo; prendi?: Prendi }) {
  return (
    <Sezione p={p} titolo="Improvvisa" chiusa>
      <AlCaso prendi={prendi} />
      <TuttiGeneratori p={p} quali={p.qui.generatori.filter((g) => g.gruppo === AL_TAVOLO)} prendi={prendi} />
      <button class="gdr-lieve gdr-piccolo gdr-inizio" onClick={() => new FinestraGenera(p, prendi).open()}>
        <Icona nome="sparkles" /> Tutti i generatori
      </button>
    </Sezione>
  );
}
