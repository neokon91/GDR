/** @file Finestra «Per i giocatori»: sito, pagine personali, secondo schermo, bacheca e carte. */
import { Modal } from "obsidian";
import { render, type ComponentChildren } from "preact";
import { ASPETTI } from "../cuore/sito";
import type Nucleo from "../main";
import { Icona, LinkNota, Sezione, useMondo } from "../viste/comuni";
import { FinestraMazzo } from "./mazzo";

/** Tutto quello che esce verso i giocatori, in un posto solo: il sito, le pagine personali, lo schermo, la chat, la carta. */
export class FinestraGiocatori extends Modal {
  constructor(private p: Nucleo) {
    super(p.app);
  }
  onOpen() {
    this.modalEl.addClass("gdr-consulta");
    this.setTitle("Per i giocatori");
    render(<PerLoro p={this.p} chiudi={() => this.close()} />, this.contentEl);
  }
  onClose() {
    render(null, this.contentEl);
  }
}

const Uscita = ({ titolo, che, children }: { titolo: string; che: string; children: ComponentChildren }) => (
  <Sezione titolo={titolo}>
    <p class="gdr-piano">{che}</p>
    <div class="gdr-riga">{children}</div>
  </Sezione>
);

function PerLoro({ p, chiudi }: { p: Nucleo; chiudi: () => void }) {
  useMondo(p);
  const { sito, pagine, platea, mazzo, bacheca, invia } = p,
    svelate = sito.svelate(),
    giocanti = pagine.giocanti(),
    missioni = bacheca.missioni(),
    avvisi = bacheca.avvisi().length,
    carte = mazzo.tutte.length;
  return (
    <div class="gdr gdr-crea" onClick={(e) => (e.target as HTMLElement).closest("a.internal-link") && chiudi()}>
      <Uscita
        titolo="Sito della campagna"
        che="Un file da inviare a tutti: note pubblicate, resoconti delle sessioni, personaggi incontrati e bacheca."
      >
        <button class="mod-cta" disabled={!svelate.length} onClick={() => void sito.genera()}>
          <Icona nome="globe" /> Aggiorna il sito
        </button>
        <select
          class="dropdown"
          aria-label="Aspetto del sito"
          value={p.dati.aspettoSito}
          onChange={(e) => {
            p.dati.aspettoSito = e.currentTarget.value;
            void p.salva();
          }}
        >
          {Object.entries(ASPETTI).map(([id, a]) => (
            <option key={id} value={id}>
              {a.nome}
            </option>
          ))}
        </select>
        {svelate.length ? (
          <details>
            <summary>{svelate.length === 1 ? "Una nota pubblicata" : `${svelate.length} note pubblicate`}</summary>
            <div class="gdr-elenco">
              {svelate.map((n) => (
                <LinkNota key={n.file.path} p={p} nota={n} />
              ))}
            </div>
          </details>
        ) : (
          <small class="gdr-piano">Nessuna nota pubblicata: si sceglie in ogni scheda, in fondo.</small>
        )}
      </Uscita>
      <Sezione titolo="Bacheca delle missioni">
        <p class="gdr-piano">
          {missioni.length
            ? "Missioni disponibili o attive. Quelle selezionate compaiono nel sito e nella bacheca, senza i campi riservati."
            : "Elenca le missioni con stato «disponibile» o «attiva». Al momento non ce ne sono."}
        </p>
        {missioni.map((n) => (
          <div key={n.file.path} class="gdr-riga">
            <input
              type="checkbox"
              aria-label={`Pubblica ${n.nome}`}
              checked={n.fm.svelata === true}
              onChange={(e) => void p.campagne.segna(n, "svelata", e.currentTarget.checked)}
            />
            <LinkNota p={p} nota={n} /> {n.fm.status === "active" && <small>in corso</small>}
          </div>
        ))}
        {avvisi > 0 && (
          <div class="gdr-riga">
            <button onClick={() => (chiudi(), void platea.mostraBacheca())}>
              <Icona nome="monitor" /> Mostra sullo schermo
            </button>
            <button onClick={() => void invia.testo(bacheca.inTesto())}>
              <Icona nome={invia.condivide ? "share-2" : "copy"} />{" "}
              {invia.condivide ? "Condividi con il gruppo" : "Copia per la chat"}
            </button>
          </div>
        )}
      </Sezione>
      <Uscita
        titolo="Schermo dei giocatori"
        che="Una finestra per il secondo monitor o il televisore, con immagini, mappe, orologi e bacheca."
      >
        <button onClick={() => (chiudi(), platea.aperta ? platea.chiudi() : void platea.apri())}>
          <Icona nome="monitor" /> {platea.aperta ? "Chiudi lo schermo" : "Apri lo schermo"}
        </button>
      </Uscita>
      <Uscita
        titolo="Pagine personali"
        che={
          giocanti.length
            ? "Un file per giocatore: la scheda, ciò che sa solo il suo personaggio e le note pubblicate."
            : "Disponibili quando il gruppo ha almeno un personaggio."
        }
      >
        {giocanti.map((n) => (
          <button key={n.file.path} class="gdr-piccolo" onClick={() => pagine.chiedi([n])}>
            {n.nome}
          </button>
        ))}
        {giocanti.length > 1 && (
          <button onClick={() => pagine.chiedi(giocanti)}>
            <Icona nome="contact" /> Crea tutte
          </button>
        )}
      </Uscita>
      <Uscita
        titolo="Carte da stampare"
        che={
          carte
            ? "Oggetti, luoghi e personaggi in formato carta da gioco, nove per foglio."
            : "Si aggiungono da una scheda o dal catalogo, con «Aggiungi alle carte»."
        }
      >
        {carte > 0 && (
          <button onClick={() => (chiudi(), new FinestraMazzo(p).open())}>
            <Icona nome="wallet-cards" /> {carte === 1 ? "Una carta" : `${carte} carte`}
          </button>
        )}
      </Uscita>
    </div>
  );
}
