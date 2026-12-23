import { Modal, type App } from "obsidian";

/** Una domanda con una risposta di testo; vuota, non succede niente. */
export class Domanda extends Modal {
  constructor(
    app: App,
    private titolo: string,
    private aiuto: string,
    private si: string,
    private fatto: (t: string) => void,
  ) {
    super(app);
  }
  onOpen() {
    this.setTitle(this.titolo);
    const form = this.contentEl.createEl("form", { cls: "gdr-riga" });
    const campo = form.createEl("input", {
      type: "text",
      placeholder: this.aiuto,
      attr: { "aria-label": this.titolo },
    });
    form.createEl("button", { text: this.si, cls: "mod-cta", type: "submit" });
    form.onsubmit = (e) => {
      e.preventDefault();
      if (!campo.value.trim()) return;
      this.close();
      this.fatto(campo.value.trim());
    };
    campo.focus();
  }
}
