import { Modal, type TFile } from "obsidian";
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
    private file: TFile | null = null,
  ) {
    super(p.app);
  }
  onOpen() {
    this.setTitle(this.file ? "Che cos'è questa nota?" : "Crea una nota");
    render(<Crea p={this.p} nome={this.nome} file={this.file} chiudi={() => this.close()} />, this.contentEl);
  }
  onClose() {
    render(null, this.contentEl);
  }
}
function Crea({ p, nome, file, chiudi }: { p: Nucleo; nome: string; file: TFile | null; chiudi: () => void }) {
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
      {file && <p class="gdr-piano">Quello che hai già scritto resta. Per lasciarla una nota qualsiasi, chiudi.</p>}
      <div class="gdr-griglia">
        {p.config.modello.tipi
          .filter((t) => t.id !== "sessione" && !t.uno)
          .map((t) => (
            <button
              key={t.id}
              class="gdr-tipo"
              disabled={!valido}
              onClick={() => {
                chiudi();
                void (file ? p.note.daiTipo(file, t.id, n) : p.note.creaEApri(t.id, n));
              }}
            >
              <Icona nome={t.icona} /> {t.nome}
            </button>
          ))}
      </div>
    </div>
  );
}
