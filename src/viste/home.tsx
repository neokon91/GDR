/** @file Vista Home. */
import { FinestraGenera } from "../finestre/genera";
import { FinestraLibro } from "../finestre/libro";
import { FinestraGiocatori } from "../finestre/giocatori";
import { ItemView, Platform, type WorkspaceLeaf } from "obsidian";
import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import type Nucleo from "../main";
import { bloccoSano } from "../cuore/blocchi";
import { nomeVista } from "../cuore/basi";
import { nomeFile, senzaLink } from "../cuore/modello";
import { voci } from "../cuore/sessione";
import { testo } from "../cuore/valori";
import { ConLink, Icona, Sezione, useMondo, Vista, AltreAzioni, type AltraAzione } from "./comuni";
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
import { VISTA_HOME } from "../servizi/interfaccia";
import { PrimoAvvio } from "./primo-avvio";
import { Rete } from "./rete";
import { TabelleRapide } from "./tabelle-rapide";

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

const POCHE = 6;
const TROVATE = 12;
function Home({ p }: { p: Nucleo }) {
  const n = useMondo(p),
    [cerca, setCerca] = useState(""),
    [genere, setGenere] = useState(""),
    [vista, setVista] = useState<"" | "tempo" | "rete">(""),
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
  const q = cerca.trim(),
    solo = p.senzaTavolo;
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
      icona: "sparkles",
      titolo: "Generatori",
      sotto: "Persone, luoghi, fazioni, trame, credenze e nomi",
      fai: () => new FinestraGenera(p).open(),
    },
    {
      icona: "table",
      titolo: "Archivio",
      sotto: "Tutte le note in tabella",
      fai: () => void p.apriTabelle(daSfogliare ? nomeVista(daSfogliare) : ""),
    },
    {
      icona: "book-marked",
      titolo: "Libro del mondo",
      sotto: "Tutte le note impaginate, da stampare o salvare in PDF",
      fai: () => new FinestraLibro(p).open(),
    },
    {
      icona: "users-round",
      titolo: "Per i giocatori",
      sotto: "Sito, bacheca, schermo, pagine personali, carte",
      fai: () => new FinestraGiocatori(p).open(),
    },
  ];
  // Una nota che non si legge, o doppia, è un problema da vedere subito: le altre mancanze possono aspettare.
  const rotte = p.integrita.rotte.length,
    copie = p.integrita.copie().length;
  return (
    <div class="gdr gdr-home">
      {rotte + copie > 0 && (
        <div class="gdr-riga gdr-avviso" role="status">
          <Icona nome="triangle-alert" />
          <span>
            {rotte > 0 && `Note con proprietà illeggibili: ${rotte}. `}
            {copie > 0 && `Copie in conflitto: ${copie}.`}
          </span>
          <button class="gdr-piccolo" onClick={() => void p.gestione.apri({ che: rotte ? "rotte" : "copie" })}>
            Risolvi
          </button>
        </div>
      )}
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
          {!solo && (
            <button
              class={p.dati.primiPassi ? "" : "mod-cta"}
              onClick={() => void (ultima ? p.note.apri(ultima.file) : p.sessioni.nuova())}
            >
              <Icona nome="dices" /> {ultima ? ultima.nome : "Prepara la prima sessione"}
            </button>
          )}
          <button class={solo && !p.dati.primiPassi ? "mod-cta" : ""} onClick={() => p.finestraCrea()}>
            <Icona nome="plus" /> Crea
          </button>
          <button onClick={() => void p.gestione.apri()}>
            <Icona nome="library-big" /> Gestisci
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
      {/* In modalità app i tipi sono già nel menu accanto; per genere si filtra nella gestione. */}
      {!q && !(p.interfaccia.accesa && !Platform.isMobile) && (
        <Famiglie p={p} genere={genere} scegli={(id) => (setGenere(id), setVista(""))} />
      )}
      {quante > 1 && (
        <div class="gdr-riga gdr-filtri">
          <button class="gdr-piccolo" aria-pressed={!q && vista === "tempo"} onClick={() => mostra("tempo")}>
            <Icona nome="calendar-range" /> Cronologia
          </button>
          <button class="gdr-piccolo" aria-pressed={!q && vista === "rete"} onClick={() => mostra("rete")}>
            <Icona nome="waypoints" /> Rapporti
          </button>
          {quanteLacune > 0 && (
            <button
              class="gdr-piccolo"
              title="Nella gestione del mondo"
              onClick={() => {
                const prima = lacune[0];
                void p.gestione.apri(prima ? { che: "controllo", titolo: prima.titolo } : { che: "date" });
              }}
            >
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
          {(!solo || minacce.length > 0) && (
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
          )}
          <InArrivo p={p} />
          {!solo && <Gruppo p={p} />}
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
          {!solo && <Dadi p={p} />}
          <TabelleRapide p={p} />
        </div>
      )}
    </div>
  );
}
