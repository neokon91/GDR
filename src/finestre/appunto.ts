import { Modal, Notice } from "obsidian";
import type Nucleo from "../main";

/** Un appunto da qualunque punto dell'app, o da un collegamento del telefono: va nella sessione in corso, che non si apre. */
export class FinestraAppunto extends Modal {
  constructor(
    private p: Nucleo,
    /** Il testo dettato o passato dal collegamento: si legge prima di salvarlo. */
    private testo = "",
  ) {
    super(p.app);
  }
  onOpen() {
    const { p, contentEl: el } = this,
      s = p.indice.ultimaSessione();
    this.setTitle("Appunto rapido");
    if (!s) {
      el.createEl("p", {
        text: "Gli appunti sono salvati nella sessione in corso. Non è ancora presente una sessione.",
      });
      const b = el.createEl("button", { text: "Crea la prima sessione", cls: "mod-cta" });
      b.onclick = () => {
        this.close();
        void p.sessioni.nuova();
      };
      return;
    }
    const form = el.createEl("form", { cls: "gdr gdr-appunto" }),
      campo = form.createEl("textarea", {
        attr: { "aria-label": "Appunto", placeholder: "Es. Livia mente sulla chiave", rows: "4" },
      });
    campo.value = this.testo;
    form.createEl("small", { text: `Salvato in «${s.nome}». I nomi delle note diventano collegamenti.` });
    const righe = form.createDiv({ cls: "gdr-riga" }),
      salva = righe.createEl("button", { text: "Salva", cls: "mod-cta", type: "submit" }),
      altro = righe.createEl("button", { text: "Salva e scrivi un altro", type: "button" });
    const scrivi = async (chiudi: boolean) => {
      const t = campo.value.trim();
      if (!t) return void campo.focus();
      salva.disabled = altro.disabled = true;
      try {
        await p.sessioni.annota(s, t);
        // Si svuota solo a cosa fatta: se la scrittura non riesce, il testo è ancora lì.
        campo.value = "";
        new Notice(`Appunto aggiunto a «${s.nome}».`);
        if (chiudi) this.close();
      } finally {
        salva.disabled = altro.disabled = false;
        campo.focus();
      }
    };
    form.onsubmit = (e) => {
      e.preventDefault();
      void scrivi(true);
    };
    altro.onclick = () => void scrivi(false);
    campo.onkeydown = (e) => {
      if (e.key !== "Enter" || e.shiftKey || e.isComposing) return;
      e.preventDefault();
      void scrivi(true);
    };
    campo.focus();
    campo.setSelectionRange(campo.value.length, campo.value.length);
  }
  onClose() {
    this.contentEl.empty();
  }
}
