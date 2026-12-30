// TEMA: l'aspetto di tutto il vault, e se è chiaro o scuro. Si vede subito, dietro la finestra.
import { Modal } from "obsidian";
import { render } from "preact";
import { useState } from "preact/hooks";
import { classeTema, TEMI } from "../cuore/temi";
import type Nucleo from "../main";
import { LUCI } from "../servizi/interfaccia";

export class FinestraTema extends Modal {
  constructor(private p: Nucleo) {
    super(p.app);
  }
  onOpen() {
    this.setTitle("Tema");
    render(<Temi p={this.p} />, this.contentEl);
  }
  onClose() {
    render(null, this.contentEl);
  }
}
function Temi({ p }: { p: Nucleo }) {
  const [, ridisegna] = useState(0),
    fatto = () => ridisegna((n) => n + 1);
  const luce = p.interfaccia.luce;
  return (
    <div class="gdr gdr-crea">
      {luce && (
        <div class="gdr-riga" role="group" aria-label="Luminosità">
          {LUCI.map((l) => (
            <button
              key={l.id}
              class={l.id === luce ? "mod-cta" : ""}
              aria-pressed={l.id === luce}
              onClick={() => (p.interfaccia.illumina(l.id), fatto())}
            >
              {l.nome}
            </button>
          ))}
        </div>
      )}
      <div class="gdr-temi" role="group" aria-label="Tema">
        {TEMI.map((t) => (
          <button
            key={t.id}
            aria-pressed={p.dati.tema === t.id}
            onClick={() => void p.interfaccia.cambiaTema(t.id).then(fatto)}
          >
            <span class="gdr-anteprima-tema" aria-hidden="true">
              {["theme-light", "theme-dark"].map((m) => (
                <span key={m} class={`${classeTema(t.id)} ${m}`}>
                  <i />
                  <i />
                  <i />
                </span>
              ))}
            </span>
            <strong>{t.nome}</strong>
            <small>{t.descrizione}</small>
          </button>
        ))}
      </div>
    </div>
  );
}
