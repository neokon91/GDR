import { FinestraMazzo } from "../finestre/mazzo";
import { ItemView, Platform, type WorkspaceLeaf } from "obsidian";
import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import type Nucleo from "../main";
import { bloccoSano } from "../cuore/blocchi";
import { nomeVista } from "../cuore/basi";
import { nomeFile, senzaLink } from "../cuore/modello";
import { voci } from "../cuore/sessione";
import { testo } from "../cuore/valori";
import {
  ConLink,
  DateDubbie,
  Icona,
  LinkNota,
  Sezione,
  useMondo,
  Vista,
  AltreAzioni,
  type AltraAzione,
} from "./comuni";
import { useCopertina } from "./volto";
import { VoceConVolto, DaContinuare, Famiglie, INVITI, NelTesto } from "./frontespizio";
import { Mappa } from "./mappa";
import { Riga, Sfoglia } from "./sfoglia";
import { Dadi } from "./dadi";
import { ScegliCampagna } from "./campagna";
import { Cronologia } from "./cronologia";
import { Gruppo } from "./gruppo";
import { InArrivo } from "./in-arrivo";
import { Oggi } from "./oggi";
import { Minaccia } from "./orologio";
import { Riparo } from "./riparo";
import { PrimiPassi } from "./primi-passi";
import { PrimoAvvio } from "./primo-avvio";
import { Rete } from "./rete";
import { TabelleRapide } from "./tabelle-rapide";

export const VISTA_HOME = "gdr-home";
export class VistaHome extends ItemView {
  constructor(
    leaf: WorkspaceLeaf,
    private p: Nucleo,
  ) {
    super(leaf);
  }
  getViewType() {
    return VISTA_HOME;
  }
  getDisplayText() {
    return "Home";
  }
  getIcon() {
    return "house";
  }
  async onOpen() {
    this.contentEl.empty();
    render(
      <Vista.Provider value={this.contentEl}>
        <Riparo>
          <Home p={this.p} />
        </Riparo>
      </Vista.Provider>,
      this.contentEl,
    );
  }
  async onClose() {
    render(null, this.contentEl);
  }
}

const PRIME = 12;
const POCHE = 6;
type Lacune = ReturnType<Nucleo["indice"]["daCompletare"]>;
type Dubbi = ReturnType<Nucleo["tempo"]["dubbi"]>;
/** Quello che manca per giocare, raggruppato per mancanza: un tocco porta alla nota. */
function DaCompletare({ p, lacune, dubbi }: { p: Nucleo; lacune: Lacune; dubbi: Dubbi }) {
  return (
    <div class="gdr-riquadri">
      {dubbi.length > 0 && (
        <Sezione titolo="Date da verificare">
          <DateDubbie p={p} dubbi={dubbi.slice(0, PRIME)} />
          {dubbi.length > PRIME && <p class="gdr-piano">e altre {dubbi.length - PRIME}</p>}
        </Sezione>
      )}
      {lacune.map(({ titolo, note }) => (
        <Sezione key={titolo} titolo={titolo}>
          <div class="gdr-elenco">
            {note.slice(0, PRIME).map((n) => (
              <LinkNota key={n.file.path} p={p} nota={n} />
            ))}
          </div>
          {note.length > PRIME && <p class="gdr-piano">e altre {note.length - PRIME}</p>}
        </Sezione>
      ))}
    </div>
  );
}

const TROVATE = 12;
function Home({ p }: { p: Nucleo }) {
  const n = useMondo(p),
    [cerca, setCerca] = useState(""),
    [genere, setGenere] = useState(""),
    [vista, setVista] = useState<"" | "tempo" | "manca" | "rete">(""),
    [tutte, setTutte] = useState(false),
    [aperto, setAperto] = useState<string[]>([]);
  const mostra = (v: typeof vista) => (
    setVista(vista === v && !cerca ? "" : v),
    setGenere(""),
    setCerca(""),
    setTutte(false)
  );
  const copertina = useCopertina(p, null, true);
  const ultima = p.dati.mondo ? p.indice.ultimaSessione() : null;
  // I fili lasciati aperti dall'ultima sessione stanno nel suo blocco: si leggono dal file.
  useEffect(() => {
    let vivo = true;
    void (async () => {
      let out: string[] = [];
      if (ultima) {
        const d = bloccoSano(await p.app.vault.cachedRead(ultima.file), "sessione");
        out = [...voci(d.scene, "fatta"), ...voci(d.segreti, "svelato")].filter((v) => !v.si).map((v) => v.testo);
      }
      if (vivo) setAperto(out);
    })();
    return () => {
      vivo = false;
    };
  }, [ultima?.file.path, n]);
  if (!p.dati.mondo) return <PrimoAvvio p={p} />;
  const svelate = p.sito.svelate().length,
    giocanti = p.pagine.giocanti();
  const q = cerca.trim();
  const trovate = q ? p.indice.cerca(q) : [];
  const daSfogliare = genere ? p.config.tipo(genere) : undefined;
  const visti = trovate.slice(0, tutte ? 200 : TROVATE);
  const premessa = testo(p.indice.mondo()?.fm.in_breve);
  const conMappa = p.indice.mondo();
  const quante = p.indice.tutte().filter((x) => x.tipo !== "mondo").length;
  // Un mondo appena nato è tutto da completare: dirlo non aiuta.
  const lacune =
      p.indice.tutte().length < POCHE
        ? []
        : p.indice.daCompletare(
            (n) => p.qui.senzaNumeri(n),
            (n) => p.avventure.isolate(n),
          ),
    dubbi = p.tempo.dubbi(),
    quanteLacune = lacune.reduce((n, x) => n + x.note.length, dubbi.length);
  const minacce = p.tempo.daSeguire(),
    daScrivere = p.indice.daScrivere().slice(0, 8),
    // Quelle da continuare sono già elencate prima.
    invitate = new Set(
      p.indice
        .abbozzi()
        .slice(0, INVITI)
        .map((n) => n.file.path),
    ),
    recenti = p.indice
      .recenti(8 + INVITI)
      .filter((n) => !invitate.has(n.file.path))
      .slice(0, 8);
  const strumenti: AltraAzione[] = [
    ...(p.contenuti.voci().length
      ? [
          {
            icona: "book-open",
            titolo: "Catalogo",
            sotto: "Mostri, incantesimi, oggetti e regole",
            fai: () => p.contenuti.consulta(),
          },
        ]
      : []),
    {
      icona: "table",
      titolo: "Archivio",
      sotto: "Tutte le note in tabella",
      fai: () => void p.apriTabelle(daSfogliare ? nomeVista(daSfogliare) : ""),
    },
    ...(svelate
      ? [
          {
            icona: "share-2",
            titolo: "Sito dei giocatori",
            sotto: svelate === 1 ? "Una nota pubblicata" : `${svelate} note pubblicate`,
            fai: () => void p.sito.genera(),
          },
        ]
      : []),
    ...(giocanti.length
      ? [
          {
            icona: "contact",
            titolo: "Pagine personali",
            sotto: "Un file per ogni giocatore",
            fai: () => p.pagine.chiedi(giocanti),
          },
        ]
      : []),
    ...(p.mazzo.tutte.length
      ? [
          {
            icona: "wallet-cards",
            titolo: "Carte da stampare",
            sotto: p.mazzo.tutte.length === 1 ? "Una carta" : `${p.mazzo.tutte.length} carte`,
            fai: () => new FinestraMazzo(p).open(),
          },
        ]
      : []),
  ];
  return (
    <div class="gdr gdr-home">
      <header class={copertina ? "gdr-con-copertina" : ""}>
        {copertina && (
          <div class="gdr-copertina" style={{ backgroundImage: `url("${copertina}")` }} aria-hidden="true" />
        )}
        <div class="gdr-mondo">
          <h1>{p.dati.mondo}</h1>
          {premessa && <p>{senzaLink(premessa)}</p>}
          <button class="gdr-lieve gdr-piccolo" onClick={() => void p.apriMondo()}>
            <Icona nome="globe" /> {premessa ? "Apri la nota del mondo" : "Descrivi il mondo"}
          </button>
        </div>
        <div class="gdr-riga">
          <button
            class={p.dati.primiPassi ? "" : "mod-cta"}
            onClick={() => void (ultima ? p.note.apri(ultima.file) : p.sessioni.nuova())}
          >
            <Icona nome="dices" /> {ultima ? ultima.nome : "Prepara la prima sessione"}
          </button>
          <button onClick={() => p.finestraCrea()}>
            <Icona nome="plus" /> Crea
          </button>
          <ScegliCampagna p={p} />
          <AltreAzioni voci={strumenti} />
        </div>
      </header>
      {!q && conMappa?.fm.mappa !== undefined && (
        <Riparo>
          <Mappa p={p} path={conMappa.file.path} />
        </Riparo>
      )}
      {!q && p.dati.primiPassi && <PrimiPassi p={p} />}
      <Oggi p={p} />
      <input
        type="search"
        aria-label="Cerca nel mondo"
        placeholder={Platform.isPhone ? "Cerca o crea una nota" : "Cerca per nome o testo, oppure crea una nota"}
        value={cerca}
        onInput={(e) => (setCerca(e.currentTarget.value), setTutte(false))}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || !q) return;
          const prima = trovate[0];
          if (prima) void p.note.apri(prima.file);
          else p.finestraCrea(cerca);
          setCerca("");
        }}
      />
      {!q && <Famiglie p={p} genere={genere} scegli={(id) => (setGenere(id), setVista(""))} />}
      {quante > 1 && (
        <div class="gdr-riga gdr-filtri">
          <button class="gdr-piccolo" aria-pressed={!q && vista === "tempo"} onClick={() => mostra("tempo")}>
            <Icona nome="calendar-range" /> Cronologia
          </button>
          <button class="gdr-piccolo" aria-pressed={!q && vista === "rete"} onClick={() => mostra("rete")}>
            <Icona nome="waypoints" /> Rapporti
          </button>
          {quanteLacune > 0 && (
            <button class="gdr-piccolo" aria-pressed={!q && vista === "manca"} onClick={() => mostra("manca")}>
              <Icona nome="circle-dashed" /> Da completare <small>{quanteLacune}</small>
            </button>
          )}
        </div>
      )}
      {q ? (
        <div class="gdr-elenco">
          {visti.map((x) => (
            <Riga key={x.file.path} p={p} nota={x} q={q} />
          ))}
          {trovate.length > visti.length && (
            <button class="gdr-lieve gdr-piccolo gdr-inizio" onClick={() => setTutte(true)}>
              {tutte
                ? `E altre ${trovate.length - visti.length}: affinare la ricerca`
                : `Mostra le altre ${trovate.length - visti.length}`}
            </button>
          )}
          <NelTesto p={p} q={q} tranne={new Set(trovate.map((x) => x.file.path))} />
          {nomeFile(cerca) && !trovate.some((x) => x.nome.toLowerCase() === q.toLowerCase()) && (
            <button
              class="gdr-lieve"
              onClick={() => {
                p.finestraCrea(cerca);
                setCerca("");
              }}
            >
              <Icona nome="plus" /> Crea «{cerca.trim()}»
            </button>
          )}
        </div>
      ) : daSfogliare ? (
        <Sfoglia key={daSfogliare.id} p={p} tipo={daSfogliare} />
      ) : vista === "tempo" ? (
        <Cronologia p={p} />
      ) : vista === "rete" ? (
        <Rete p={p} />
      ) : vista === "manca" && quanteLacune ? (
        <DaCompletare p={p} lacune={lacune} dubbi={dubbi} />
      ) : (
        <div class="gdr-riquadri">
          <DaContinuare p={p} />
          {(recenti.length > 0 || !invitate.size) && (
            <Sezione p={p} titolo="Ultime note">
              {recenti.length ? (
                <ul class="gdr-voci">
                  {recenti.map((x) => (
                    <VoceConVolto key={x.file.path} p={p} nota={x} sotto={senzaLink(testo(x.fm.in_breve))} />
                  ))}
                </ul>
              ) : (
                <p class="gdr-piano">Nessuna nota. Il primo passo consigliato è creare un luogo.</p>
              )}
            </Sezione>
          )}
          <Sezione p={p} titolo="Orologi e questioni aperte">
            {minacce.map(({ nota, orologio }) => (
              <Minaccia key={nota.file.path} p={p} nota={nota} o={orologio} />
            ))}
            {aperto.length > 0 && (
              <ul>
                {aperto.slice(0, 6).map((t, i) => (
                  <li key={i}>
                    <ConLink p={p} testo={t} da={ultima?.file.path ?? ""} />
                  </li>
                ))}
              </ul>
            )}
            {!minacce.length && !aperto.length && (
              <p class="gdr-piano">Mostra gli orologi in corso e le questioni aperte dell'ultima sessione.</p>
            )}
          </Sezione>
          <InArrivo p={p} />
          <Gruppo p={p} />
          {daScrivere.length > 0 && (
            <Sezione p={p} titolo="Note da creare" chiusa>
              <div class="gdr-riga">
                {daScrivere.map((d) => (
                  <button key={d.nome} onClick={() => p.finestraCrea(d.nome)}>
                    {d.nome}
                  </button>
                ))}
              </div>
            </Sezione>
          )}
          <Dadi p={p} />
          <TabelleRapide p={p} />
        </div>
      )}
    </div>
  );
}
