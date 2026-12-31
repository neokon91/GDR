/** @file Finestra per aggiungere un appunto alla sessione in corso da qualsiasi punto dell'app. */
import { Modal, Notice } from "obsidian";
import type Nucleo from "../main";

/** Appunto rapido, aggiunto alla sessione in corso senza aprirla. */
export class FinestraAppunto extends Modal {
  constructor(
    private p: Nucleo,
    /** Testo dettato o ricevuto dal collegamento, da verificare prima del salvataggio. */
    private testo = "",
  ) {
    super(p.app);
  }
  onOpen() {
    const { p, contentEl: el } = this;
    let s = p.indice.ultimaSessione();
    this.setTitle("Appunto rapido");
    const form = el.createEl("form", { cls: "gdr gdr-appunto" }),
      campo = form.createEl("textarea", {
        attr: { "aria-label": "Appunto", placeholder: "Es. Livia mente sulla chiave", rows: "4" },
      });
    campo.value = this.testo;
    form.createEl("small", {
      text: `${s ? `Salvato in «${s.nome}».` : "Salvando si crea la prima sessione."} I nomi delle note diventano collegamenti.`,
    });
    const righe = form.createDiv({ cls: "gdr-riga" }),
      salva = righe.createEl("button", { text: "Salva", cls: "mod-cta", type: "submit" }),
      altro = righe.createEl("button", { text: "Salva e scrivi un altro", type: "button" });
    const scrivi = async (chiudi: boolean) => {
      const t = campo.value.trim();
      if (!t) return void campo.focus();
      salva.disabled = altro.disabled = true;
      try {
        // Se manca una sessione viene creata senza cambiare la vista corrente.
        s ??= await p.sessioni.improvvisa();
        if (!s) return;
        await p.sessioni.annota(s, t);
        // Il campo è svuotato solo dopo il salvataggio.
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
