/** @file Finestra di esportazione del libro del mondo. */
import { Modal } from "obsidian";
import { render } from "preact";
import { useState } from "preact/hooks";
import type Nucleo from "../main";
import { Icona } from "../viste/comuni";

/** Per chi è il libro, e quali parti del mondo ci entrano. */
export class FinestraLibro extends Modal {
  constructor(private p: Nucleo) {
    super(p.app);
  }
  onOpen() {
    this.setTitle("Libro del mondo");
    render(<Scelta p={this.p} chiudi={() => this.close()} />, this.contentEl);
  }
  onClose() {
    render(null, this.contentEl);
  }
}

function Scelta({ p, chiudi }: { p: Nucleo; chiudi: () => void }) {
  const [giocatori, setGiocatori] = useState(false),
    [scelte, setScelte] = useState<Record<string, boolean>>({}),
    [via, setVia] = useState(false),
    famiglie = p.libro.famiglie(giocatori),
    prese = famiglie.filter((f) => f.quante && (scelte[f.nome] ?? f.subito));
  return (
    <form
      class="gdr gdr-crea"
      onSubmit={(e) => {
        e.preventDefault();
        setVia(true);
        void p.libro
          .genera({ giocatori, famiglie: prese.map((f) => f.nome) })
          .then(chiudi)
          .finally(() => setVia(false));
      }}
    >
      <p class="gdr-piano">Un volume con copertina, indice, cronologia e un capitolo per ogni tipo di nota.</p>
      <div class="gdr-riga" role="radiogroup" aria-label="Destinatario">
        {[false, true].map((x) => (
          <label key={String(x)}>
            <input type="radio" name="gdr-libro" checked={giocatori === x} onChange={() => setGiocatori(x)} />{" "}
            {x ? "Per i giocatori" : "Per il master"}
          </label>
        ))}
      </div>
      <p class="gdr-piano">
        {giocatori
          ? "Solo le note pubblicate, senza i campi riservati."
          : "Tutte le note. Le informazioni riservate sono in riquadri separati."}
      </p>
      {famiglie.map((f) => (
        <label key={f.nome} class="gdr-riga">
          <input
            type="checkbox"
            disabled={!f.quante}
            checked={prese.includes(f)}
            onChange={(e) => setScelte({ ...scelte, [f.nome]: e.currentTarget.checked })}
          />
          {f.nome} <small class="gdr-piano">{f.quante === 1 ? "1 nota" : `${f.quante} note`}</small>
        </label>
      ))}
      <div class="modal-button-container">
        <button type="submit" class="mod-cta" disabled={via || !prese.length}>
          <Icona nome="book-marked" /> {via ? "Impaginazione…" : "Crea il libro"}
        </button>
      </div>
    </form>
  );
}
