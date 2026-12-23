import { Modal } from "obsidian";
import { render } from "preact";
import { useState } from "preact/hooks";
import { nomeFile } from "../cuore/modello";
import type Nucleo from "../main";
import { Icona } from "../viste/comuni";

/** «Crea»: un nome e un tipo, nient'altro. */
export class FinestraCrea extends Modal {
  constructor(
    private p: Nucleo,
    private nome = "",
  ) {
    super(p.app);
  }
  onOpen() {
    this.setTitle("Crea una nota");
    render(<Crea p={this.p} nome={this.nome} chiudi={() => this.close()} />, this.contentEl);
  }
  onClose() {
    render(null, this.contentEl);
  }
}
function Crea({ p, nome, chiudi }: { p: Nucleo; nome: string; chiudi: () => void }) {
  const [n, setN] = useState(nome),
    valido = nomeFile(n) !== "";
  return (
    <div class="gdr gdr-crea">
      <input
        type="text"
        aria-label="Nome"
        placeholder="Come si chiama?"
        value={n}
        autoFocus
        onInput={(e) => setN(e.currentTarget.value)}
      />
      <div class="gdr-griglia">
        {p.config.modello.tipi
          .filter((t) => t.id !== "sessione")
          .map((t) => (
            <button
              key={t.id}
              class="gdr-tipo"
              disabled={!valido}
              onClick={() => {
                chiudi();
                void p.note.creaEApri(t.id, n);
              }}
            >
              <Icona nome={t.icona} /> {t.nome}
            </button>
          ))}
      </div>
    </div>
  );
}
