/** @file Gestione del mondo: elenco delle note con filtri, creazione e operazioni multiple. */
import { useRef, useState } from "preact/hooks";
import { piano } from "../cuore/catalogo";
import type { IdTipo } from "../cuore/entita";
import { nomeFile, type Tipo } from "../cuore/modello";
import { perNome, testo } from "../cuore/valori";
import type Nucleo from "../main";
import { type Stato } from "../servizi/gestione";
import type { Nota } from "../servizi/indice";
import { Icona } from "./comuni";
import { Volto } from "./volto";
import { Barra, Compila } from "./gestione-scheda";

const FILTRI = {
  tutte: "Tutte",
  incomplete: "Da completare",
  complete: "Complete",
  sole: "Senza collegamenti",
} as const;
type Taglio = keyof typeof FILTRI;
const ORDINI = { meno: "Meno complete", recenti: "Più recenti", nome: "A–Z", legate: "Più collegate" } as const;
type Ordine = keyof typeof ORDINI;
/** Note mostrate prima di «Mostra altre». */
export const PRIME = 60;

export function Elenco(props: {
  p: Nucleo;
  stati: Stato[];
  tipo: Tipo | undefined;
  titolo: string;
  controllo: boolean;
  aperta: Nota | null;
  apri: (path: string) => void;
  filtra: () => void;
}) {
  const { p, stati, tipo, titolo, controllo, aperta, apri, filtra } = props;
  const [q, setQ] = useState(""),
    [filtro, setFiltro] = useState<Taglio>("tutte"),
    [genere, setGenere] = useState(""),
    [ordine, setOrdine] = useState<Ordine>(controllo ? "nome" : "recenti"),
    [quante, setQuante] = useState(PRIME),
    [scelte, setScelte] = useState<Set<string> | null>(null);
  const legate = (s: Stato) => p.indice.legami(s.nota).length;
  const passa: Record<Taglio, (s: Stato) => boolean> = {
    tutte: () => true,
    incomplete: p.gestione.daFinire,
    complete: (s) => s.quanto === 100,
    sole: (s) => !legate(s),
  };
  const confronta: Record<Ordine, (a: Stato, b: Stato) => number> = {
    meno: (a, b) => a.quanto - b.quanto,
    recenti: (a, b) => b.nota.file.stat.mtime - a.nota.file.stat.mtime,
    nome: (a, b) => perNome(a.nota, b.nota),
    legate: (a, b) => legate(b) - legate(a),
  };
  const viste = stati
    .filter(passa[filtro])
    .filter((s) => (!genere || testo(s.nota.fm.genere) === genere) && piano(s.nota.nome).includes(piano(q)))
    .sort((a, b) => confronta[ordine](a, b) || perNome(a.nota, b.nota));
  // Se la nota compilata esce dal filtro, seleziona quella che ne occupa la posizione.
  const posto = useRef(0),
    qui = aperta ? viste.findIndex((s) => s.nota.file.path === aperta.file.path) : -1;
  if (qui >= 0) posto.current = qui;
  const vicina = (verso: 1 | -1) => viste[qui >= 0 ? qui + verso : verso > 0 ? posto.current : posto.current - 1];
  const prese = scelte ? viste.filter((s) => scelte.has(s.nota.file.path)).map((s) => s.nota) : [];
  return (
    <>
      <section class="gdr-colonna-note" aria-label={titolo}>
        <h2>{titolo}</h2>
        <Crea p={p} tipo={tipo} nome={q} fatto={(path) => (setQ(""), setFiltro("tutte"), apri(path))} scrive={setQ} />
        <div class="gdr-riga gdr-filtri">
          {Object.entries(FILTRI).map(([id, nome]) => {
            const n = stati.filter(passa[id as Taglio]).length;
            return n || id === filtro || id === "tutte" ? (
              <button key={id} class="gdr-piccolo" aria-pressed={id === filtro} onClick={() => setFiltro(id as Taglio)}>
                {nome} <small>{n}</small>
              </button>
            ) : null;
          })}
        </div>
        <div class="gdr-riga">
          {tipo && tipo.generi.length > 0 && (
            <select
              class="dropdown"
              aria-label="Mostra solo un genere"
              value={genere}
              onChange={(e) => setGenere(e.currentTarget.value)}
            >
              <option value="">Ogni genere</option>
              {tipo.generi.map((g) => (
                <option key={g.nome}>{g.nome}</option>
              ))}
            </select>
          )}
          <select
            class="dropdown"
            aria-label="Ordina"
            value={ordine}
            onChange={(e) => setOrdine(e.currentTarget.value as Ordine)}
          >
            {Object.entries(ORDINI).map(([id, nome]) => (
              <option key={id} value={id}>
                {nome}
              </option>
            ))}
          </select>
          <button class="gdr-lieve gdr-piccolo" onClick={filtra}>
            <Icona nome="list-filter" /> Filtra per campo
          </button>
          {tipo && viste.length > 1 && (
            <button
              class="gdr-lieve gdr-piccolo"
              aria-pressed={!!scelte}
              onClick={() => setScelte(scelte ? null : new Set())}
            >
              <Icona nome="list-checks" /> Seleziona
            </button>
          )}
        </div>
        {scelte && tipo && (
          <Insieme
            p={p}
            tipo={tipo}
            note={prese}
            tutte={() => setScelte(new Set(viste.map((s) => s.nota.file.path)))}
          />
        )}
        <ul class="gdr-righe-gestione">
          {viste.slice(0, quante).map((s) => (
            <Riga
              key={s.nota.file.path}
              p={p}
              s={s}
              conTipo={!tipo}
              aperta={s.nota.file.path === aperta?.file.path}
              apri={() => apri(s.nota.file.path)}
              scelta={scelte ? scelte.has(s.nota.file.path) : null}
              scegli={() => {
                const x = new Set(scelte);
                if (!x.delete(s.nota.file.path)) x.add(s.nota.file.path);
                setScelte(x);
              }}
            />
          ))}
        </ul>
        {!viste.length && (
          <p class="gdr-piano">
            {q
              ? `Nessuna nota con «${q}» nel nome. Con Invio si crea.`
              : "Nessuna nota. La prima si crea scrivendone il nome qui sopra."}
          </p>
        )}
        {viste.length > quante && (
          <button class="gdr-lieve" onClick={() => setQuante(quante + PRIME)}>
            Mostra altre {Math.min(PRIME, viste.length - quante)}
          </button>
        )}
      </section>
      <section class="gdr-colonna-scheda" aria-label="Scheda da compilare">
        {aperta ? (
          <Compila
            key={aperta.file.path}
            p={p}
            nota={aperta}
            apri={apri}
            prima={vicina(-1)?.nota}
            poi={vicina(1)?.nota}
          />
        ) : (
          <p class="gdr-piano">Selezionare una nota per compilarla qui, oppure crearne una nuova.</p>
        )}
      </section>
    </>
  );
}

function Riga(props: {
  p: Nucleo;
  s: Stato;
  conTipo: boolean;
  aperta: boolean;
  apri: () => void;
  scelta: boolean | null;
  scegli: () => void;
}) {
  const { p, s, conTipo, aperta, apri, scelta, scegli } = props;
  const { nota } = s,
    fatte = s.tappe.filter((t) => t.fatta).length,
    manca = s.tappe.find((t) => !t.fatta),
    sotto = [
      conTipo && p.config.tipo(nota.tipo)?.nome,
      testo(nota.fm.genere),
      ...p.profili.di(nota).map((e) => e.nome),
    ];
  return (
    <li data-nota={nota.file.path}>
      {scelta !== null && (
        <input type="checkbox" aria-label={`Seleziona ${nota.nome}`} checked={scelta} onChange={scegli} />
      )}
      <button class="gdr-lieve" aria-pressed={aperta} onClick={apri}>
        <Volto p={p} nota={nota} />
        <span class="gdr-riga-voce">
          <b>{nota.nome}</b>
          <small>
            {sotto.filter(Boolean).join(" · ") || (p.config.tipo(nota.tipo)?.generi.length ? "tipo da scegliere" : "")}
          </small>
        </span>
        <span class="gdr-stato-nota">
          <Barra quanto={s.quanto} nome={nota.nome} />
          <small>{manca ? `${fatte}/${s.tappe.length} · manca ${manca.nome.toLowerCase()}` : "completa"}</small>
        </span>
      </button>
    </li>
  );
}

/** Campo unico di ricerca e creazione. Invio crea una nota se il nome non esiste. */
function Crea(props: {
  p: Nucleo;
  tipo: Tipo | undefined;
  nome: string;
  scrive: (t: string) => void;
  fatto: (path: string) => void;
}) {
  const { p, tipo, nome, scrive, fatto } = props;
  const [altro, setAltro] = useState<IdTipo>("luogo"),
    [genere, setGenere] = useState("");
  const t = tipo ?? p.config.tipo(altro);
  const crea = async () => {
    if (!t || !nomeFile(nome)) return;
    const f = await p.note.crea(t.id, nome.trim(), genere ? { genere } : {});
    if (!f) return;
    // Il genere non è mantenuto per la nota successiva, per evitare assegnazioni involontarie.
    setGenere("");
    fatto(f.path);
  };
  return (
    <form
      class="gdr-crea-qui"
      onSubmit={(e) => {
        e.preventDefault();
        void crea();
      }}
    >
      <input
        type="text"
        aria-label="Cerca o crea"
        placeholder={tipo ? `Cerca o crea: ${tipo.nome.toLowerCase()}` : "Cerca o crea una nota"}
        value={nome}
        onInput={(e) => scrive(e.currentTarget.value)}
      />
      {nome.trim() && (
        <>
          {!tipo && (
            <select
              class="dropdown"
              aria-label="Tipo della nota nuova"
              value={altro}
              onChange={(e) => (setAltro(e.currentTarget.value as IdTipo), setGenere(""))}
            >
              {p.gestione.tipi().map((x) => (
                <option key={x.id} value={x.id}>
                  {x.nome}
                </option>
              ))}
            </select>
          )}
          {t && t.generi.length > 0 && (
            <select
              class="dropdown"
              aria-label="Genere della nota nuova"
              value={genere}
              onChange={(e) => setGenere(e.currentTarget.value)}
            >
              <option value="">genere…</option>
              {t.generi.map((g) => (
                <option key={g.nome}>{g.nome}</option>
              ))}
            </select>
          )}
          <button type="submit" class="mod-cta" disabled={!nomeFile(nome)}>
            Crea
          </button>
        </>
      )}
    </form>
  );
}

/** Modifiche multiple: genere, collegamento, profilo. */
function Insieme({ p, tipo, note, tutte }: { p: Nucleo; tipo: Tipo; note: Nota[]; tutte: () => void }) {
  const n = note.length;
  return (
    <div class="gdr-riga gdr-insieme" role="group" aria-label="Operazioni sulle note selezionate">
      <span class="gdr-piano">{n === 1 ? "1 selezionata" : `${n} selezionate`}</span>
      <button class="gdr-piccolo" onClick={tutte}>
        Tutte
      </button>
      {tipo.generi.length > 0 && (
        <select
          class="dropdown"
          aria-label="Assegna un genere alle note selezionate"
          disabled={!n}
          value=""
          onChange={(e) => {
            const genere = e.currentTarget.value;
            void p.annulla.insieme(async () => {
              for (const x of note) await p.note.cambiaFm(x.file, (fm) => void (fm.genere = genere));
            });
          }}
        >
          <option value="">Assegna il genere…</option>
          {tipo.generi.map((g) => (
            <option key={g.nome}>{g.nome}</option>
          ))}
        </select>
      )}
      <button class="gdr-piccolo" disabled={!n} onClick={() => p.legami.collegaTutte(note)}>
        <Icona nome="link" /> Collega a…
      </button>
      {tipo.campi.some((c) => c.asse) && (
        <button class="gdr-piccolo" disabled={!n} onClick={() => void p.profili.genera(note)}>
          <Icona nome="dices" /> Genera il profilo
        </button>
      )}
    </div>
  );
}
