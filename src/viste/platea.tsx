/** @file Vista del secondo schermo. */
import { ItemView, type WorkspaceLeaf } from "obsidian";
import { render } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { muto } from "../cuore/esagoni";
import { STILE_CARTA } from "../cuore/carta";
import { quantoResta, scriviResta } from "../cuore/conto-alla-rovescia";
import { senzaLink } from "../cuore/modello";
import { html } from "../cuore/sito";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { VISTA_PLATEA, type Vetrina } from "../servizi/platea";
import { Icona, Sezione, useMondo, type AltraAzione } from "./comuni";
import { Foglio } from "./documento";
import { Spicchi } from "./orologio";
import { Riparo } from "./riparo";

export class VistaPlatea extends ItemView {
  constructor(
    leaf: WorkspaceLeaf,
    private p: Nucleo,
  ) {
    super(leaf);
  }
  getViewType() {
    return VISTA_PLATEA;
  }
  getDisplayText() {
    return this.p.dati.mondo || "Giocatori";
  }
  getIcon() {
    return "monitor";
  }
  async onOpen() {
    this.contentEl.empty();
    this.contentEl.addClass("gdr-platea");
    render(
      <Riparo>
        <Davanti p={this.p} />
      </Riparo>,
      this.contentEl,
    );
  }
  async onClose() {
    render(null, this.contentEl);
    // Chi conduce lo legge in «Gioca»: a finestra chiusa non c'è più niente da comandare.
    window.setTimeout(() => this.p.avvisa(), 0);
  }
}

/** I secondi, finché qualcosa corre. */
export function useSecondi(vanno: boolean): number {
  const [ora, setOra] = useState(Date.now());
  useEffect(() => {
    if (!vanno) return;
    setOra(Date.now());
    const t = window.setInterval(() => setOra(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [vanno]);
  return ora;
}

/** Quello che vedono i giocatori: niente da premere, e nessun link che porti alle note. */
function Davanti({ p }: { p: Nucleo }) {
  const giro = useMondo(p),
    el = useRef<HTMLDivElement>(null),
    [v, setV] = useState<Vetrina | null>(null);
  useEffect(() => {
    let vivo = true;
    void p.platea.vetrina().then((x) => vivo && setV(x));
    return () => void (vivo = false);
  }, [giro]);
  const orologi = p.platea.orologi(),
    conti = p.platea.conti(),
    ora = useSecondi(conti.some((r) => r.fino !== null));
  const parole = !!(v?.nome || v?.frase || v?.testo);
  return (
    <div class="gdr-scena" ref={el}>
      <style>{STILE_CARTA}</style>
      {v ? (
        <div
          key={v.immagine + v.nome + v.foglio.length + (v.immagine ? "" : v.carta.length > 0)}
          class={`gdr-davanti ${v.immagine && parole ? "gdr-e-parole" : ""} ${v.immagine || v.carta ? "" : "gdr-solo-parole"}`}
        >
          {v.foglio ? (
            <Foglio p={p} html={v.foglio} />
          ) : v.carta ? (
            <div class="gdr-carta" dangerouslySetInnerHTML={{ __html: muto(v.carta) }} />
          ) : (
            v.immagine && <img src={v.immagine} alt={v.nome} />
          )}
          {parole && (
            <div class="gdr-didascalia">
              {v.sotto && <p class="gdr-sotto">{v.sotto}</p>}
              <h1>{v.nome}</h1>
              {v.frase && <p class="gdr-frase-grande">{senzaLink(v.frase)}</p>}
              {/* Lo stesso testo del sito, già ripulito: i link restano parole. */}
              {v.testo && <div dangerouslySetInnerHTML={{ __html: html(v.testo, () => null) }} />}
            </div>
          )}
        </div>
      ) : (
        <p class="gdr-attesa">{p.dati.mondo}</p>
      )}
      {orologi.length + conti.length > 0 && (
        <div class="gdr-accanto">
          {orologi.map(({ nome, o }, i) => (
            <div key={i}>
              <Spicchi o={o} />
              {nome && <span>{nome}</span>}
            </div>
          ))}
          {conti.map((r) => {
            const resta = quantoResta(r, r.fino === null ? 0 : Math.min(ora, r.fino));
            return (
              <div key={r.id}>
                <b class={resta ? "" : "gdr-finito"}>{scriviResta(resta)}</b>
                <span>{r.nome}</span>
              </div>
            );
          })}
        </div>
      )}
      {activeDocument.fullscreenEnabled && (
        <button
          class="gdr-intero clickable-icon"
          aria-label="A tutto schermo"
          onClick={() => {
            const d = el.current!.ownerDocument;
            void (d.fullscreenElement ? d.exitFullscreen() : el.current!.requestFullscreen());
          }}
        >
          <Icona nome="maximize" />
        </button>
      )}
    </div>
  );
}

/** In «Gioca»: che cosa hanno davanti i giocatori, e che cosa si può mettere al suo posto. */
export function SchermoDeiGiocatori({ p, note }: { p: Nucleo; note: Nota[] }) {
  const { platea } = p;
  if (!platea.aperta)
    return (
      <button
        class="gdr-lieve gdr-piccolo gdr-inizio"
        title="Finestra per televisore o secondo monitor"
        onClick={() => void platea.apri()}
      >
        <Icona nome="monitor" /> Schermo dei giocatori: immagini, orologi, torce
      </button>
    );
  const mondo = p.indice.mondo(),
    // Dove siete, quello che lo contiene fino al mondo intero, e chi c'è.
    tutte = [...new Set([...p.qui.giro(), ...(mondo ? [mondo] : []), ...note])],
    ora = platea.nota;
  const pronte = tutte.flatMap((nota) => [
    ...(platea.puo(nota) && nota !== mondo ? [{ nota, cosa: "nota" as const }] : []),
    ...(p.documenti.e(nota) ? [{ nota, cosa: "documento" as const }] : []),
    ...(platea.puo(nota, "mappa") ? [{ nota, cosa: "mappa" as const }] : []),
    ...(platea.puo(nota, "esagoni") ? [{ nota, cosa: "esagoni" as const }] : []),
  ]);
  const orologi = p.tempo.daSeguire(),
    conti = p.tempoReale.tutti();
  return (
    <Sezione p={p} titolo="Schermo dei giocatori">
      <div class="gdr-riga">
        <span>
          {platea.bacheca ? (
            "Vedono la bacheca delle missioni."
          ) : ora ? (
            <>
              Vedono <b>{ora.nota.nome}</b>
              {ora.cosa === "mappa" && ", la mappa"}
              {ora.cosa === "esagoni" && ", gli esagoni esplorati"}
              {["nota", "mappa"].includes(ora.cosa) && platea.soloImmagine(ora.nota) && (
                <small> senza il nome: la nota non è pubblicata</small>
              )}
            </>
          ) : (
            "È visibile solo il nome del mondo."
          )}
        </span>
        {(ora || platea.bacheca) && (
          <button class="gdr-piccolo" onClick={() => platea.togli()}>
            Rimuovi
          </button>
        )}
        <button class="gdr-lieve gdr-piccolo" onClick={() => platea.chiudi()}>
          Chiudi lo schermo
        </button>
      </div>
      {pronte.length > 0 ? (
        <div class="gdr-riga">
          <span class="gdr-piano">Mostra</span>
          {pronte.map(({ nota, cosa }) => (
            <button
              key={nota.file.path + cosa}
              class="gdr-piccolo"
              aria-pressed={platea.mostrata(nota, cosa)}
              onClick={() => void platea.mostra(nota, cosa)}
            >
              <Icona
                nome={
                  { bacheca: "scroll-text", esagoni: "hexagon", mappa: "map", nota: "image", documento: "scroll-text" }[
                    cosa
                  ]
                }
              />{" "}
              {nota.nome}
              {cosa === "mappa" && ", mappa"}
              {cosa === "esagoni" && ", esagoni"}
            </button>
          ))}
        </div>
      ) : (
        <p class="gdr-piano">
          Elenca le note della sessione pubblicate o con un'immagine. Le altre si mostrano dalla rispettiva scheda, con
          «Mostra ai giocatori».
        </p>
      )}
      {!platea.bacheca && p.bacheca.avvisi().length > 0 && (
        <button class="gdr-lieve gdr-piccolo gdr-inizio" onClick={() => void platea.mostraBacheca()}>
          <Icona nome="scroll-text" /> Mostra la bacheca delle missioni
        </button>
      )}
      {orologi.length + conti.length > 0 && (
        <div class="gdr-riga">
          <span class="gdr-piano">Accanto</span>
          {[
            ...orologi.map(({ nota }) => ({ id: nota.file.path, nome: nota.nome, muto: platea.soloImmagine(nota) })),
            ...conti.map((r) => ({ id: r.id, nome: r.nome, muto: false })),
          ].map((x) => (
            <label key={x.id} title={x.muto ? "Visibile senza nome: la nota non è pubblicata" : ""}>
              <input type="checkbox" checked={platea.siVede(x.id)} onChange={() => platea.cambia(x.id)} /> {x.nome}
              {x.muto && <small> (senza nome)</small>}
            </label>
          ))}
        </div>
      )}
    </Sezione>
  );
}

/** Quello che di una nota va ai giocatori: sullo schermo, in chat, su carta. Un documento ha i suoi pulsanti sul foglio. */
export function perIGiocatori(p: Nucleo, nota: Nota): AltraAzione[] {
  const { platea } = p,
    puo = (["nota", "mappa"] as const).filter(
      (x) => platea.puo(nota, x) && !(x === "nota" && p.documenti.e(nota) && !nota.fm.immagine),
    );
  return [
    ...puo
      .filter((x) => !platea.mostrata(nota, x))
      .map((x) => ({
        icona: "monitor",
        titolo: x === "mappa" ? "Mostra la mappa ai giocatori" : "Mostra ai giocatori",
        sotto: platea.soloImmagine(nota)
          ? "Solo l'immagine: il nome compare quando la nota è pubblicata"
          : "Sullo schermo dei giocatori",
        fai: () => void platea.mostra(nota, x),
      })),
    ...(puo.includes("mappa")
      ? [
          {
            icona: p.invia.condivide ? "share-2" : "copy",
            titolo: p.invia.condivide ? "Condividi la mappa" : "Copia la mappa come immagine",
            sotto: "Con i soli luoghi pubblicati, per la chat del gruppo",
            fai: () => void p.invia.mappa(nota),
          },
        ]
      : []),
    ...(p.schede.puo(nota)
      ? [
          {
            icona: "printer",
            titolo: "Stampa la scheda",
            sotto: "Foglio A4 per il giocatore, senza i campi riservati",
            fai: () => p.schede.chiedi(nota),
          },
          {
            icona: "contact",
            titolo: "Pagina del giocatore",
            sotto: "File con scheda, testi riservati a lui e note pubblicate",
            fai: () => p.pagine.chiedi([nota]),
          },
        ]
      : []),
    ...(p.mazzo.puo(nota)
      ? [
          {
            icona: "wallet-cards",
            titolo: "Aggiungi alle carte",
            sotto: "Fra le carte da stampare",
            attiva: p.mazzo.ha(nota.file.path),
            fai: () => void p.mazzo.cambia(nota.file.path),
          },
        ]
      : []),
  ];
}
/** Finché i giocatori la vedono, lo si dice e si può togliere: non sta in un menu. */
export function Mostrata({ p, nota }: { p: Nucleo; nota: Nota }) {
  if (!(["nota", "mappa"] as const).some((x) => p.platea.mostrata(nota, x))) return null;
  return (
    <button class="gdr-piccolo gdr-inizio" aria-pressed="true" onClick={() => p.platea.togli()}>
      <Icona nome="monitor-off" /> Rimuovi dallo schermo
    </button>
  );
}
