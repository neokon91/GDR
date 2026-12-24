import { Modal, type TFile } from "obsidian";
import { render } from "preact";
import { useState } from "preact/hooks";
import { nomeFile } from "../cuore/modello";
import type Nucleo from "../main";
import { FinestraCampagna } from "./campagna";
import { Icona } from "../viste/comuni";

/** «Crea»: un nome, una frase se c'è, e che cos'è. I tipi stanno divisi per famiglia. */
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
    [frase, setFrase] = useState(""),
    valido = nomeFile(n) !== "",
    gia = valido && !file ? p.indice.cerca(n).slice(0, 4) : [];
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
      {!file && (
        <input
          type="text"
          aria-label="Una frase"
          placeholder="Una frase per presentarla, se vuoi"
          value={frase}
          onInput={(e) => setFrase(e.currentTarget.value)}
        />
      )}
      {gia.length > 0 && (
        <p class="gdr-riga">
          <span class="gdr-piano">C'è già:</span>
          {gia.map((x) => (
            <button
              key={x.file.path}
              class="gdr-lieve gdr-piccolo"
              onClick={() => {
                chiudi();
                void p.note.apri(x.file);
              }}
            >
              {x.nome}
            </button>
          ))}
        </p>
      )}
      {file && <p class="gdr-piano">Quello che hai già scritto resta. Per lasciarla una nota qualsiasi, chiudi.</p>}
      {p.config.famiglie().map(({ nome: famiglia, tipi }) => (
        <section key={famiglia}>
          <h3>{famiglia}</h3>
          <div class="gdr-griglia">
            {tipi
              .filter((t) => t.id !== "sessione")
              .map((t) => (
                <button
                  key={t.id}
                  class="gdr-tipo"
                  disabled={!valido}
                  onClick={() => {
                    chiudi();
                    if (t.id === "campagna" && !file) return new FinestraCampagna(p, n, frase.trim()).open();
                    void (file ? p.note.daiTipo(file, t.id, n) : p.note.creaEApri(t.id, n, frase.trim()));
                  }}
                >
                  <Icona nome={t.icona} /> {t.nome}
                </button>
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}
