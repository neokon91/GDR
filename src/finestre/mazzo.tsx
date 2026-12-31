/** @file Finestra di gestione delle carte da stampare. */
import { Modal } from "obsidian";
import { render } from "preact";
import type Nucleo from "../main";
import { Icona, useMondo } from "../viste/comuni";

/** Le carte messe da parte: si controllano, si tolgono, si stampano. */
export class FinestraMazzo extends Modal {
  constructor(private p: Nucleo) {
    super(p.app);
  }
  onOpen() {
    this.setTitle("Carte da stampare");
    render(<Carte p={this.p} chiudi={() => this.close()} />, this.contentEl);
  }
  onClose() {
    render(null, this.contentEl);
  }
}

function Carte({ p, chiudi }: { p: Nucleo; chiudi: () => void }) {
  useMondo(p);
  const { mazzo } = p,
    carte = mazzo.tutte.flatMap((id) => (mazzo.nome(id) ? [{ id, nome: mazzo.nome(id) }] : []));
  if (!carte.length)
    return (
      <p class="gdr-piano">
        Nessuna carta. Si aggiungono dal catalogo o dalla scheda di un oggetto, un personaggio, una creatura, un luogo o
        una fazione, con «Aggiungi alle carte».
      </p>
    );
  return (
    <div class="gdr gdr-crea">
      <p class="gdr-piano">
        Nove per foglio A4, nel formato delle carte da gioco. I campi riservati sono esclusi. I testi lunghi continuano
        su una seconda carta.
      </p>
      <ul class="gdr-carte-scelte">
        {carte.map(({ id, nome }) => (
          <li key={id}>
            <Icona nome={id.startsWith("voce:") ? "book-open" : "file-text"} /> <b>{nome}</b>
            <button class="gdr-x clickable-icon" aria-label={`Rimuovi ${nome}`} onClick={() => void mazzo.cambia(id)}>
              <Icona nome="x" />
            </button>
          </li>
        ))}
      </ul>
      <div class="modal-button-container">
        <button class="mod-cta" onClick={() => (chiudi(), void mazzo.stampa())}>
          <Icona nome="printer" /> Stampa
        </button>
        <button onClick={() => void mazzo.svuota()}>Rimuovi tutte</button>
      </div>
    </div>
  );
}
