/** @file Finestra di richiesta di un testo. */
import { Modal, type App } from "obsidian";

/**
 * Richiesta di un testo. Una risposta vuota è ignorata, salvo che sostituisca un `valore` esistente, che viene rimosso.
 */
export class Domanda extends Modal {
  constructor(
    app: App,
    private titolo: string,
    private aiuto: string,
    private si: string,
    private fatto: (t: string) => void,
    private valore = "",
  ) {
    super(app);
  }
  onOpen() {
    this.setTitle(this.titolo);
    const form = this.contentEl.createEl("form", { cls: "gdr-riga" });
    const campo = form.createEl("input", {
      type: "text",
      placeholder: this.aiuto,
      value: this.valore,
      attr: { "aria-label": this.titolo },
    });
    form.createEl("button", { text: this.si, cls: "mod-cta", type: "submit" });
    form.onsubmit = (e) => {
      e.preventDefault();
      if (!campo.value.trim() && !this.valore) return;
      this.close();
      this.fatto(campo.value.trim());
    };
    campo.focus();
  }
}
