/** @file Finestra di anteprima dei dati tecnici inclusi in una segnalazione. */
import { apiVersion, Modal, Notice, Platform } from "obsidian";
import { errori, indirizzo, tecnici } from "../cuore/segnalazione";
import type Nucleo from "../main";

type Plugin = { manifests?: Record<string, { version?: string }>; enabledPlugins?: Set<string> };

/** Mostra i dati tecnici prima di aprire il modulo: chi segnala vede che cosa sta per inviare. */
export class FinestraSegnala extends Modal {
  constructor(private p: Nucleo) {
    super(p.app);
  }
  private dati(): string {
    const { p } = this,
      app = p.app as unknown as { plugins?: Plugin; customCss?: { theme?: string } },
      { manifests = {}, enabledPlugins = new Set<string>() } = app.plugins ?? {},
      gioco = p.dati.gioco;
    return tecnici({
      gdr: p.manifest.version,
      obsidian: apiVersion,
      dispositivo: Platform.isIosApp
        ? Platform.isTablet
          ? "iPad"
          : "iPhone"
        : Platform.isAndroidApp
          ? "Android"
          : Platform.isMacOS
            ? "macOS"
            : Platform.isWin
              ? "Windows"
              : "Linux",
      atlas: enabledPlugins.has("atlas-vtt") ? (manifests["atlas-vtt"]?.version ?? "") : "",
      gioco: gioco && !p.config.diSerie(gioco) ? "personalizzato" : gioco,
      note: p.indice.tutte().length,
      tema: app.customCss?.theme ?? "",
      plugin: [...enabledPlugins].filter((x) => x !== p.manifest.id && x !== "atlas-vtt").sort(),
      errori: errori(),
    });
  }
  onOpen() {
    const dati = this.dati(),
      { contentEl: el } = this;
    this.setTitle("Segnala un problema");
    el.createEl("p", {
      text: "Il modulo si apre su GitHub e richiede un account. Contiene già questi dati tecnici, senza nomi o testi delle note. Le segnalazioni sono pubbliche.",
    });
    el.createEl("pre", { text: dati, cls: "gdr-tecnici" });
    const riga = el.createDiv({ cls: "modal-button-container" });
    riga.createEl("button", { text: "Apri il modulo", cls: "mod-cta" }).onclick = () => {
      window.open(indirizzo(dati));
      this.close();
    };
    riga.createEl("button", { text: "Copia i dati" }).onclick = async () => {
      await navigator.clipboard.writeText(dati);
      new Notice("Dati tecnici copiati.");
    };
  }
}
