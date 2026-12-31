// GESTIONE DEL MONDO: a sinistra che cosa c'è e che cosa manca, al centro le note, a destra quella da compilare. Si crea,
// si completa e si passa alla prossima senza aprire una scheda per volta.
import { FinestraConflitto } from "../finestre/conflitto";
import type { Copia } from "../servizi/integrita";
import { ItemView, type WorkspaceLeaf } from "obsidian";
import { render } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { piano } from "../cuore/catalogo";
import { campiChiave, conTesto, LEGAMI, TESTO } from "../cuore/completezza";
import type { IdTipo } from "../cuore/entita";
import type { Filtro } from "../cuore/filtro";
import { nomeFile, type Tipo } from "../cuore/modello";
import { perNome, testo } from "../cuore/valori";
import { daCompletare, FinestraCompleta, FinestraGenera } from "../finestre/genera";
import { eVoce, ScegliNota } from "../finestre/scegli";
import type Nucleo from "../main";
import { VISTA_GESTIONE, type Scelta, type Stato } from "../servizi/gestione";
import type { Nota } from "../servizi/indice";
import { Assi } from "./assi";
import { CampoNota } from "./campo";
import { BottoneAnnulla, DateDubbie, Icona, LinkNota, Segreto, useMondo, Vista } from "./comuni";
import { ComponiFiltro, quanteNote, TabellaFiltro } from "./filtrate";
import { Citate, Nominate as NomiSenzaLink } from "./legami";
import { useLink } from "./link";
import { Riparo } from "./riparo";
import { RigheDi } from "./rivelazioni";
import { AggiungiQui, Idee } from "./voce";
import { TAVOLO } from "./frontespizio";
import { Volto } from "./volto";

export class VistaGestione extends ItemView {
  constructor(
    leaf: WorkspaceLeaf,
    private p: Nucleo,
  ) {
    super(leaf);
  }
  getViewType() {
    return VISTA_GESTIONE;
  }
  getDisplayText() {
    return "Gestione del mondo";
  }
  getIcon() {
    return "library-big";
  }
  async onOpen() {
    this.contentEl.empty();
    render(
      <Vista.Provider value={this.contentEl}>
        <Riparo>
          <Gestione p={this.p} />
        </Riparo>
      </Vista.Provider>,
      this.contentEl,
    );
  }
  async onClose() {
    render(null, this.contentEl);
  }
}

const Barra = ({ quanto, nome }: { quanto: number; nome: string }) => (
  <span
    class={`gdr-avanzamento ${quanto === 100 ? "gdr-piena" : ""}`}
    role="img"
    aria-label={`${nome}: ${quanto}%`}
    title={`${quanto}%`}
  >
    <i style={{ width: `${quanto}%` }} />
  </span>
);
const media = (ss: Stato[]) => (ss.length ? Math.round(ss.reduce((n, s) => n + s.quanto, 0) / ss.length) : 0);
const uguale = (a: Scelta, b: Scelta) => JSON.stringify(a) === JSON.stringify(b);

function Gestione({ p }: { p: Nucleo }) {
  useMondo(p);
  const { gestione, indice } = p;
  const [, ridisegna] = useState(0),
    griglia = useRef<HTMLDivElement>(null),
    ultima = useRef("");
  // Dove le colonne non stanno affiancate, quello che si è scelto è più in basso o al posto dell'elenco: ci si arriva.
  const porta = (dove: string) =>
    window.requestAnimationFrame(() => {
      const g = griglia.current;
      if (!g || getComputedStyle(g).getPropertyValue("--gdr-affiancate").trim() === "1") return;
      g.querySelector(dove)?.scrollIntoView({ block: "start" });
    });
  useEffect(() => {
    if (gestione.arrivi) porta(gestione.nota ? ".gdr-colonna-scheda" : ".gdr-colonna-note");
  }, [gestione.arrivi]);
  const tutte = gestione.tutte(),
    lacune = indice.daCompletare(
      (n) => p.qui.senzaNumeri(n),
      (n) => p.avventure.isolate(n),
    ),
    nominate = indice.daScrivere(),
    date = p.tempo.dubbi(),
    citate = tutte.filter((s) => s.citate),
    copie = p.integrita.copie(),
    { rotte } = p.integrita,
    { salvati } = p.elenchi;
  const scegli = (scelta: Scelta) => {
    gestione.scelta = scelta;
    gestione.nota = "";
    ridisegna((n) => n + 1);
    porta(".gdr-colonna-note");
  };
  const apri = (path: string) => {
    if (gestione.nota) ultima.current = gestione.nota;
    gestione.nota = path;
    ridisegna((n) => n + 1);
    porta(path ? ".gdr-colonna-scheda" : `[data-nota="${CSS.escape(ultima.current)}"]`);
  };
  // Un controllo risolto sparisce dall'elenco: si torna a tutte le note.
  const { scelta: chiesta } = gestione,
    scelta: Scelta =
      (chiesta.che === "controllo" && !lacune.some((l) => l.titolo === chiesta.titolo)) ||
      (chiesta.che === "tipo" && !p.config.tipo(chiesta.id)) ||
      (chiesta.che === "date" && !date.length) ||
      (chiesta.che === "nominate" && !nominate.length) ||
      (chiesta.che === "citate" && !citate.length) ||
      (chiesta.che === "copie" && !copie.length) ||
      (chiesta.che === "rotte" && !rotte.length) ||
      (chiesta.che === "filtro" && !!chiesta.nome && !salvati.some((x) => x.nome === chiesta.nome))
        ? { che: "tutte" }
        : chiesta;
  const nota = gestione.nota ? indice.nota(gestione.nota) : null;
  const quali =
    scelta.che === "tipo"
      ? tutte.filter((s) => s.nota.tipo === scelta.id)
      : scelta.che === "controllo"
        ? (lacune.find((l) => l.titolo === scelta.titolo)?.note ?? []).flatMap((n) => {
            const x = indice.nota(n.file.path);
            return x ? [gestione.di(x)] : [];
          })
        : tutte;
  const voce = (s: Scelta, icona: string, nome: string, quante: number, barra?: number, colore = "") => (
    <button
      class="gdr-lieve gdr-ramo-gestione"
      aria-pressed={uguale(s, scelta)}
      style={colore && { "--gdr-tinta": `var(--color-${colore})` }}
      onClick={() => scegli(s)}
    >
      <Icona nome={icona} /> <span>{nome}</span> <small>{quante}</small>
      {barra !== undefined && quante > 0 && <Barra quanto={barra} nome={nome} />}
    </button>
  );
  const finite = tutte.filter((s) => s.quanto === 100).length;
  const famiglie = [...new Set(gestione.tipi().map((t) => t.famiglia))].filter(
    (f) => !p.senzaTavolo || f !== TAVOLO || tutte.some((s) => p.config.tipo(s.nota.tipo)?.famiglia === f),
  );
  return (
    <div class="gdr">
      <div class={`gdr-gestione ${nota ? "gdr-con-nota" : ""}`} ref={griglia}>
        <header class="gdr-testa">
          <h1>{p.dati.mondo || "Il mondo"}</h1>
          <p class="gdr-piano">
            {tutte.length === 1 ? "Una nota" : `${tutte.length} note`}, {finite}{" "}
            {finite === 1 ? "completa" : "complete"}. Completezza media {media(tutte)}%.
          </p>
          <div class="gdr-riga">
            <button onClick={() => new FinestraGenera(p).open()}>
              <Icona nome="sparkles" /> Generatori
            </button>
            <button onClick={() => void p.apriHome()}>
              <Icona nome="house" /> Home
            </button>
          </div>
        </header>
        <nav class="gdr-colonna-tipi" aria-label="Tipi di nota e controlli">
          {voce({ che: "tutte" }, "layers", "Tutte le note", tutte.length, media(tutte))}
          <section>
            <h2>Filtri</h2>
            {salvati.map((x) => (
              <div key={x.nome}>
                {voce({ che: "filtro", nome: x.nome }, "list-filter", x.nome, p.elenchi.note(x.filtro).length)}
              </div>
            ))}
            <button
              class="gdr-lieve gdr-ramo-gestione"
              aria-pressed={scelta.che === "filtro" && !scelta.nome}
              onClick={() => scegli({ che: "filtro", nome: "" })}
            >
              <Icona nome="plus" /> <span>Nuovo filtro</span>
            </button>
          </section>
          {famiglie.map((f) => (
            <section key={f}>
              <h2>{f}</h2>
              {gestione
                .tipi()
                .filter((t) => t.famiglia === f)
                .map((t) => {
                  const sue = tutte.filter((s) => s.nota.tipo === t.id);
                  return (
                    <div key={t.id}>
                      {voce(
                        { che: "tipo", id: t.id },
                        t.icona,
                        t.cartella.split("/").pop()!,
                        sue.length,
                        media(sue),
                        t.scheda.colore,
                      )}
                    </div>
                  );
                })}
            </section>
          ))}
          {lacune.length + nominate.length + date.length + citate.length + copie.length + rotte.length > 0 && (
            <section>
              <h2>Controlli</h2>
              {rotte.length > 0 && voce({ che: "rotte" }, "file-warning", "Proprietà illeggibili", rotte.length)}
              {copie.length > 0 && voce({ che: "copie" }, "files", "Copie in conflitto", copie.length)}
              {nominate.length > 0 &&
                voce({ che: "nominate" }, "file-question", "Nominate, da creare", nominate.length)}
              {citate.length > 0 && voce({ che: "citate" }, "link", "Citate, da collegare", citate.length)}
              {date.length > 0 && voce({ che: "date" }, "calendar-x", "Date da verificare", date.length)}
              {lacune.map((l) => (
                <div key={l.titolo}>
                  {voce({ che: "controllo", titolo: l.titolo }, "circle-dashed", l.titolo, l.note.length)}
                </div>
              ))}
            </section>
          )}
        </nav>
        <main>
          {scelta.che === "nominate" ? (
            <Nominate p={p} nomi={nominate.map((d) => d.nome)} apri={apri} />
          ) : scelta.che === "citate" ? (
            <DaCollegare p={p} note={citate.map((s) => s.nota)} apri={apri} />
          ) : scelta.che === "rotte" ? (
            <Rotte p={p} />
          ) : scelta.che === "copie" ? (
            <Copie p={p} copie={copie} />
          ) : scelta.che === "filtro" ? (
            <Filtrate key={scelta.nome} p={p} nome={scelta.nome} vai={scegli} />
          ) : scelta.che === "date" ? (
            <DateDubbie p={p} dubbi={date} />
          ) : (
            <Elenco
              key={JSON.stringify(scelta)}
              p={p}
              stati={quali}
              tipo={scelta.che === "tipo" ? p.config.tipo(scelta.id) : undefined}
              titolo={
                scelta.che === "controllo"
                  ? scelta.titolo
                  : scelta.che === "tipo"
                    ? p.config.tipo(scelta.id)!.cartella.split("/").pop()!
                    : "Tutte le note"
              }
              controllo={scelta.che === "controllo"}
              aperta={nota}
              apri={apri}
              filtra={() => {
                gestione.bozze.set("", p.elenchi.nuovo(scelta.che === "tipo" ? scelta.id : ""));
                scegli({ che: "filtro", nome: "" });
              }}
            />
          )}
        </main>
      </div>
    </div>
  );
}

const FILTRI = {
  tutte: "Tutte",
  incomplete: "Da completare",
  complete: "Complete",
  sole: "Senza collegamenti",
} as const;
type Taglio = keyof typeof FILTRI;
const ORDINI = { meno: "Meno complete", recenti: "Più recenti", nome: "A–Z", legate: "Più collegate" } as const;
type Ordine = keyof typeof ORDINI;
const PRIME = 60;

function Elenco(props: {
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
  // Compilando, una nota può uscire dal filtro: la prossima è quella che ne ha preso il posto.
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

/** Cerca e crea nella stessa casella: quello che non c'è, con Invio, nasce. */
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
    // La prossima nota non è per forza dello stesso genere: ripeterlo da sé sarebbe un errore che non si vede.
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

/** Un filtro, le note che rispondono, e dove lo si può portare. */
function Filtrate({ p, nome, vai }: { p: Nucleo; nome: string; vai: (s: Scelta) => void }) {
  const { elenchi, gestione } = p,
    salvato = elenchi.salvati.find((x) => x.nome === nome)?.filtro;
  const [f, setF] = useState<Filtro>(() => gestione.bozze.get(nome) ?? salvato ?? elenchi.nuovo("personaggio")),
    [comeSiChiama, setNome] = useState(nome);
  const cambia = (x: Filtro) => {
    gestione.bozze.set(nome, x);
    setF(x);
  };
  const diverso = !salvato || JSON.stringify(salvato) !== JSON.stringify(f) || comeSiChiama.trim() !== nome;
  const salva = async () => {
    const nuovo = comeSiChiama.trim();
    if (!nuovo) return;
    if (nome && nuovo !== nome) await elenchi.togli(nome);
    await elenchi.salva(nuovo, f);
    gestione.bozze.delete(nome);
    vai({ che: "filtro", nome: nuovo });
  };
  return (
    <section class="gdr-colonna-note" aria-label={nome || "Nuovo filtro"}>
      <h2>{nome || "Nuovo filtro"}</h2>
      <ComponiFiltro p={p} filtro={f} cambia={cambia} />
      <form
        class="gdr-riga"
        onSubmit={(e) => {
          e.preventDefault();
          void salva();
        }}
      >
        <input
          type="text"
          aria-label="Nome del filtro"
          placeholder="Nome, per ritrovarlo"
          value={comeSiChiama}
          onInput={(e) => setNome(e.currentTarget.value)}
        />
        <button type="submit" class="gdr-piccolo" disabled={!diverso || !comeSiChiama.trim()}>
          Salva il filtro
        </button>
        <button
          type="button"
          class="gdr-piccolo"
          onClick={() =>
            new ScegliNota(p, new Set(p.config.modello.tipi.map((t) => t.id)), "", (n) => {
              if (typeof n !== "string" && !eVoce(n)) void elenchi.inserisci(n.file, f);
            }).open()
          }
        >
          <Icona nome="file-plus-2" /> Inserisci in una nota
        </button>
        {nome && (
          <button
            type="button"
            class="gdr-lieve gdr-piccolo"
            onClick={() => {
              gestione.bozze.delete(nome);
              void elenchi.togli(nome).then(() => vai({ che: "tutte" }));
            }}
          >
            Elimina
          </button>
        )}
      </form>
      <p class="gdr-piano" aria-live="polite">
        {quanteNote(p, f, elenchi.note(f).length)}
      </p>
      <TabellaFiltro p={p} filtro={f} cambia={cambia} />
    </section>
  );
}

/** Più note in una volta: lo stesso genere, lo stesso collegamento, un profilo per ognuna. */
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

/** Nomi scritti fra parentesi quadre in qualche nota, che non ne hanno ancora una loro. */
function Nominate({ p, nomi, apri }: { p: Nucleo; nomi: string[]; apri: (path: string) => void }) {
  return (
    <section class="gdr-colonna-note" aria-label="Nominate, da creare">
      <h2>Nominate, da creare</h2>
      <p class="gdr-piano">Collegamenti presenti nei testi, senza una nota corrispondente.</p>
      <ul class="gdr-righe-gestione">
        {nomi.map((n) => (
          <li key={n}>
            <b>{n}</b>
            <select
              class="dropdown"
              aria-label={`Crea ${n} come`}
              value=""
              onChange={(e) => {
                const id = e.currentTarget.value as IdTipo;
                void p.note.crea(id, n).then((f) => {
                  if (!f) return;
                  p.gestione.scelta = { che: "tipo", id };
                  apri(f.path);
                });
              }}
            >
              <option value="">crea come…</option>
              {p.gestione.tipi().map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nome}
                </option>
              ))}
            </select>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Le note che Obsidian non riesce a leggere: per il mondo, finché sono così, non ci sono. */
function Rotte({ p }: { p: Nucleo }) {
  return (
    <section class="gdr-colonna-note" aria-label="Proprietà illeggibili">
      <h2>Proprietà illeggibili</h2>
      <p class="gdr-piano">
        Le proprietà di queste note contengono un errore di scrittura. Finché non è corretto, le note non compaiono nel
        mondo; il loro testo è intatto.
      </p>
      {p.integrita.rotte.map((r) => (
        <div key={r.file.path} class="gdr-riga">
          <strong>{r.file.basename}</strong>
          <span>
            riga {r.riga}: {r.motivo}
          </span>
          {r.corretta && (
            <button class="mod-cta gdr-piccolo" onClick={() => void p.integrita.correggi(r.file)}>
              Correggi
            </button>
          )}
          {(["prima", "seconda"] as const).map(
            (v, i) =>
              r.versioni[i] !== undefined && (
                <button key={v} class="gdr-piccolo" onClick={() => void p.integrita.correggi(r.file, v)}>
                  Tieni «{r.versioni[i].slice(0, 40) || "niente"}»
                </button>
              ),
          )}
          <button class="gdr-piccolo" onClick={() => void p.integrita.apriTesto(r.file, r.riga)}>
            Apri il testo
          </button>
        </div>
      ))}
    </section>
  );
}
function Copie({ p, copie }: { p: Nucleo; copie: Copia[] }) {
  return (
    <section class="gdr-colonna-note" aria-label="Copie in conflitto">
      <h2>Copie in conflitto</h2>
      <p class="gdr-piano">
        La stessa nota è stata modificata su due dispositivi e la sincronizzazione ne ha conservate entrambe le
        versioni. Le copie non fanno parte del mondo finché non si sceglie quale tenere.
      </p>
      {copie.map((c) => (
        <div key={c.copia.path} class="gdr-riga">
          <strong>{c.originale.basename}</strong>
          <small>{c.copia.basename}</small>
          <button class="mod-cta gdr-piccolo" onClick={() => new FinestraConflitto(p, c).open()}>
            Confronta
          </button>
        </div>
      ))}
    </section>
  );
}

/** Chi cita chi, senza un legame: si scelgono uno dopo l'altro, senza aprire le note. */
function DaCollegare({ p, note, apri }: { p: Nucleo; note: Nota[]; apri: (path: string) => void }) {
  const [quante, setQuante] = useState(PRIME),
    [proposti, setProposti] = useState(0);
  const viste = note.slice(0, quante);
  useEffect(() => {
    let vivo = true;
    void Promise.all(viste.map((n) => p.legami.proposti(n))).then((x) => vivo && setProposti(x.flat().length));
    return () => {
      vivo = false;
    };
  }, [note, quante]);
  return (
    <section class="gdr-colonna-note" aria-label="Citate, da collegare">
      <h2>Citate, da collegare</h2>
      <p class="gdr-piano">
        Note che ne citano altre nel testo, senza una relazione. Il legame scelto vale anche nella direzione opposta. In
        evidenza quello suggerito dal testo.
      </p>
      {proposti > 0 && (
        <button class="gdr-inizio" onClick={() => void p.legami.accettaProposti(viste)}>
          <Icona nome="check-check" /> Applica i legami in evidenza <small>{proposti}</small>
        </button>
      )}
      {viste.map((n) => (
        <section key={n.file.path}>
          <h3>
            <button
              class="gdr-lieve"
              onClick={() => {
                p.gestione.scelta = { che: "tipo", id: n.tipo };
                apri(n.file.path);
              }}
            >
              <Icona nome={p.config.tipo(n.tipo)?.icona ?? "file"} /> {n.nome}
            </button>
          </h3>
          <Citate p={p} nota={n} titolo={false} />
        </section>
      ))}
      {note.length > quante && (
        <button class="gdr-lieve" onClick={() => setQuante(quante + PRIME)}>
          Mostra altre {Math.min(PRIME, note.length - quante)}
        </button>
      )}
    </section>
  );
}

/** Quello che la scheda chiede, tutto in fila: i campi vuoti prima, e restano dove sono mentre si riempiono. */
function Compila(props: { p: Nucleo; nota: Nota; apri: (path: string) => void; prima?: Nota; poi?: Nota }) {
  const { p, nota, apri, prima, poi } = props;
  const { fm, file } = nota,
    tipo = p.config.tipo(nota.tipo)!,
    stato = p.gestione.di(nota),
    genere = tipo.campi.find((c) => c.chiave === "genere");
  const [idee, setIdee] = useState(""),
    cima = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (cima.current?.parentElement) cima.current.parentElement.scrollTop = 0;
  }, []);
  const fatta = (id: string) => stato.tappe.find((t) => t.id === id)?.fatta ?? true;
  // L'ordine si decide aprendo la nota, e quando cambia che cos'è: non sotto le dita di chi scrive.
  const campi = useMemo(() => {
    const tutti = campiChiave(tipo, fm);
    return [...tutti.filter((c) => !fatta(c.chiave)), ...tutti.filter((c) => fatta(c.chiave))].map((c) => c.chiave);
  }, [file.path, testo(fm.genere), tipo]);
  const domanda = (k: string) => tipo.voce?.domande.find((d) => d.campo === k)?.domanda;
  const titolo = (id: string, nome: string) => (
    <h3 class={fatta(id) ? "gdr-tappa-fatta" : ""}>
      <Icona nome={fatta(id) ? "circle-check" : "circle"} /> {nome}
    </h3>
  );
  return (
    <div class="gdr-compila" ref={cima}>
      <div class="gdr-testa">
        <button class="gdr-lieve gdr-solo-stretto" onClick={() => apri("")}>
          <Icona nome="arrow-left" /> Elenco
        </button>
        <Volto p={p} nota={nota} />
        <h2>
          <LinkNota p={p} nota={nota} />
        </h2>
        <button class="gdr-lieve gdr-piccolo" onClick={() => void p.note.apri(file)}>
          <Icona nome="external-link" /> Apri la scheda
        </button>
        <BottoneAnnulla p={p} path={file.path} />
      </div>
      <div class="gdr-riga">
        <Barra quanto={stato.quanto} nome={nota.nome} />
        <small>{stato.quanto}%</small>
        <button class="gdr-piccolo" disabled={!prima} onClick={() => prima && apri(prima.file.path)}>
          <Icona nome="chevron-left" /> Precedente
        </button>
        <button class="gdr-piccolo" disabled={!poi} onClick={() => poi && apri(poi.file.path)}>
          Successiva <Icona nome="chevron-right" />
        </button>
        {daCompletare(p, nota, tipo).length > 0 && (
          <button class="gdr-piccolo" onClick={() => new FinestraCompleta(p, nota, tipo).open()}>
            <Icona nome="sparkles" /> Suggerimenti per tutti i campi
          </button>
        )}
      </div>
      {genere && (
        <section>
          {titolo("genere", genere.etichetta)}
          <CampoNota p={p} campo={genere} valore={fm.genere} scrivi={(v) => void p.note.scriviCampo(nota, genere, v)} />
        </section>
      )}
      {campi.map((k) => {
        const c = tipo.campi.find((c) => c.chiave === k);
        if (!c) return null;
        return (
          <section key={k}>
            {titolo(k, domanda(k) ?? c.etichetta)}
            <div class="gdr-valore-gestione">
              {c.tipo === "righe" ? (
                <RigheDi p={p} nota={nota} campo={c} />
              ) : (
                <CampoNota p={p} campo={c} valore={fm[k]} scrivi={(v) => void p.note.scriviCampo(nota, c, v)} />
              )}
              {c.segreto && <Segreto />}
              {p.carattere.ha(tipo.id, k) && (
                <button
                  class="gdr-x clickable-icon"
                  aria-expanded={idee === k}
                  aria-label={`Suggerimenti: ${c.etichetta}`}
                  onClick={() => setIdee(idee === k ? "" : k)}
                >
                  <Icona nome="lightbulb" />
                </button>
              )}
            </div>
            {idee === k && <Idee p={p} nota={nota} tipo={tipo} c={c} fatto={() => setIdee("")} />}
          </section>
        );
      })}
      {tipo.voce && (
        <section>
          {titolo(TESTO, "Testo della nota")}
          <Testo p={p} nota={nota} vuoto={!fatta(TESTO)} />
        </section>
      )}
      <section>
        {titolo(LEGAMI, "Collegamenti")}
        <div class="gdr-riga">
          {p.indice
            .legami(nota)
            .filter((l) => l.altra)
            .slice(0, PRIMI)
            .map((l, i) => (
              <span key={i}>
                <small class="gdr-piano">{l.etichetta}</small> <LinkNota p={p} nota={l.altra!} da={file.path} />
              </span>
            ))}
        </div>
        <Citate p={p} nota={nota} />
        <NomiSenzaLink p={p} nota={nota} />
        <AggiungiQui
          p={p}
          nota={nota}
          tipo={tipo}
          altro={[
            {
              icona: "link",
              titolo: "Collega a una nota",
              sotto: "Sceglierla, poi indicare la relazione",
              fai: () => p.legami.collega(nota),
              spicca: !tipo.aggiungi.length,
            },
          ]}
        />
      </section>
      <Assi p={p} nota={nota} tipo={tipo} tutti />
    </div>
  );
}
const PRIMI = 12;

/** Le prime righe si scrivono qui; per il resto c'è la nota, con tutto quello che Obsidian sa fare. */
function Testo({ p, nota, vuoto }: { p: Nucleo; nota: Nota; vuoto: boolean }) {
  const [t, setT] = useState(""),
    casella = useRef<HTMLTextAreaElement>(null);
  useLink(p, casella);
  const apri = (
    <button
      class="gdr-lieve gdr-piccolo"
      onClick={() => void p.note.apri(nota.file).then(() => p.note.cursoreNelTesto())}
    >
      <Icona nome="pen-line" /> {vuoto ? "Scrivi nella nota" : "Continua nella nota"}
    </button>
  );
  if (!vuoto) return apri;
  return (
    <>
      <textarea
        ref={casella}
        rows={3}
        aria-label="Testo della nota"
        placeholder="Le prime righe. Con [[ si cita un'altra nota"
        value={t}
        onInput={(e) => setT(e.currentTarget.value)}
      />
      <div class="gdr-riga">
        <button
          class="gdr-piccolo"
          disabled={!t.trim()}
          onClick={() => void p.note.cambiaTesto(nota.file.path, (x) => conTesto(x, t))}
        >
          Salva il testo
        </button>
        {apri}
      </div>
    </>
  );
}
