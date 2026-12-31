/** @file Finestra di conferma. */
import { Modal, type App } from "obsidian";

/** Una domanda con una sola conferma. */
export class Conferma extends Modal {
  constructor(
    app: App,
    private titolo: string,
    private righe: string[],
    private si: string,
    private fatto: () => void,
    /** Un'altra strada, al posto di «Annulla». */
    private oppure: [string, () => void] | null = null,
  ) {
    super(app);
  }
  onOpen() {
    this.setTitle(this.titolo);
    for (const r of this.righe) this.contentEl.createEl("p", { text: r });
    const riga = this.contentEl.createDiv({ cls: "modal-button-container" });
    riga.createEl("button", { text: this.si, cls: "mod-cta" }).onclick = () => {
      this.close();
      this.fatto();
    };
    riga.createEl("button", { text: this.oppure?.[0] ?? "Annulla" }).onclick = () => {
      this.close();
      this.oppure?.[1]();
    };
  }
}
