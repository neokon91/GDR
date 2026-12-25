import { PluginSettingTab, requestUrl, Setting } from "obsidian";
import { FinestraCalendario } from "./finestre/calendario";
import { testo } from "./cuore/valori";
import { dopo } from "./cuore/versioni";
import type Nucleo from "./main";

const REPO = "neokon91/GDR";

export class Impostazioni extends PluginSettingTab {
  constructor(private p: Nucleo) {
    super(p.app, p);
  }
  /** Dice se c'è una versione nuova e dove prenderla. Non scarica niente: un plugin non può aggiornarsi da solo. */
  private async cerca(): Promise<string | DocumentFragment> {
    const r = await requestUrl({ url: `https://api.github.com/repos/${REPO}/releases/latest`, throw: false }).catch(
      () => null,
    );
    if (r?.status === 404) return "Non è ancora uscita nessuna versione da scaricare.";
    if (r?.status !== 200) return "Non riesco a raggiungere GitHub. Riprova più tardi.";
    const nuova = testo((r.json as { tag_name?: unknown }).tag_name);
    if (!dopo(nuova, this.p.manifest.version)) return "Hai già l'ultima versione.";
    return createFragment((f) => {
      f.appendText(`È uscita la ${nuova}. `);
      f.createEl("a", {
        text: "Apri la pagina",
        href: `https://github.com/${REPO}/releases/tag/${encodeURIComponent(nuova)}`,
      });
      f.appendText(", scarica il file «gdr-aggiornamento» e scompattalo sopra il vault: le note non cambiano.");
    });
  }
  display() {
    const { containerEl: el, p } = this;
    el.empty();
    new Setting(el).setName("Nome del mondo").addText((t) =>
      // Alla fine, non a ogni lettera: anche la nota del mondo cambia nome.
      t.setValue(p.dati.mondo).inputEl.addEventListener("change", () => void p.rinominaMondo(t.getValue())),
    );
    new Setting(el)
      .setName("Gioco")
      .setDesc("Cambiare gioco non tocca il mondo: i dati di ogni gioco restano nelle note, sotto la sua chiave.")
      .addDropdown((d) => {
        d.addOption("", "Nessuno");
        for (const m of p.config.moduli) d.addOption(m.id, m.nome);
        d.setValue(p.dati.gioco).onChange((v) => {
          p.dati.gioco = v;
          void p.salva();
        });
      });
    new Setting(el).setName("Apri la Home all'avvio").addToggle((t) =>
      t.setValue(p.dati.homeAllAvvio).onChange((v) => {
        p.dati.homeAllAvvio = v;
        void p.salva();
      }),
    );
    new Setting(el)
      .setName("Calendario")
      .setDesc("Mesi, giorni della settimana e feste del tuo mondo.")
      .addButton((b) => b.setButtonText("Modifica").onClick(() => new FinestraCalendario(p).open()));
    for (const k of p.config.pacchetti)
      new Setting(el)
        .setName(k.nome)
        .setDesc(k.descrizione + " Spegnerlo non cancella le note.")
        .addToggle((t) =>
          t.setValue(p.dati.pacchetti.includes(k.id)).onChange(async (v) => {
            p.dati.pacchetti = v ? [...p.dati.pacchetti, k.id] : p.dati.pacchetti.filter((x) => x !== k.id);
            await p.salva();
            await p.config.carica();
            await p.manutenzione.aggiornaTabelle();
          }),
        );
    const raccolte = p.atlas.raccolte();
    if (raccolte.length > 1)
      new Setting(el)
        .setName("Raccolta di Atlas")
        .setDesc("Dove finiscono i token e le mappe di questo mondo.")
        .addDropdown((d) => {
          d.addOption("", "Quella predefinita di Atlas");
          for (const r of raccolte) d.addOption(r.id, r.name);
          d.setValue(raccolte.some((r) => r.id === p.dati.raccolta) ? p.dati.raccolta : "").onChange((v) => {
            p.dati.raccolta = v;
            void p.salva();
          });
        });
    new Setting(el)
      .setName("Contenuti")
      .setDesc(
        "Mostri, incantesimi e oggetti da consultare. Quelli di D&D 5.5e (SRD in italiano) sono già inclusi. " +
          "Qui puoi aggiungere altre raccolte nello stesso formato, un file .json ciascuna.",
      )
      .addButton((b) => b.setButtonText("Aggiungi un file…").onClick(() => p.contenuti.aggiungi(() => this.display())));
    for (const r of p.contenuti.raccolte)
      new Setting(el)
        .setName(r.nome)
        .setDesc(
          (p.contenuti.vecchia(r)
            ? "È di una versione precedente. Per aggiornarla, scompatta sopra il vault il file «gdr-aggiornamento» della tua versione, poi riapri Obsidian. Le tue note non cambiano. "
            : "") + `${r.voci.length} voci. ${r.attribuzione || r.licenza}`,
        )
        .addButton((b) =>
          b.setButtonText("Togli").onClick(async () => {
            await p.contenuti.togli(r);
            this.display();
          }),
        );
    new Setting(el)
      .setName("Importa dal vault GDR precedente")
      .setDesc("Copia prima la sua cartella Mondi dentro questo vault.")
      .addButton((b) => b.setButtonText("Importa…").onClick(() => void p.importazione.chiedi()));
    const versione = new Setting(el)
      .setName(`Versione ${p.manifest.version}`)
      .setDesc("Il controllo chiede a GitHub l'ultima versione, e solo quando premi il pulsante.")
      .addButton((b) =>
        b.setButtonText("Cerca aggiornamenti").onClick(async () => {
          b.setDisabled(true);
          versione.setDesc(await this.cerca());
          b.setDisabled(false);
        }),
      );
    new Setting(el).setName("Per chi modifica i file").setHeading();
    new Setting(el)
      .setName("Modifica o aggiungi un gioco")
      .setDesc(
        "Copia il modulo del gioco scelto nella cartella _gdr/moduli. Si apre con un editor di testo, fuori da Obsidian.",
      )
      .addButton((b) => b.setButtonText("Copia").onClick(() => void p.config.copiaModulo()));
    new Setting(el)
      .setName("Regole della casa")
      .setDesc(
        "Se giocate con regole modificate: un file dove scrivere solo quello che cambia, in _gdr/moduli. Il resto continua ad aggiornarsi col plugin.",
      )
      .addButton((b) => b.setButtonText("Prepara il file").onClick(() => void p.config.regoleDellaCasa()));
    new Setting(el)
      .setName("Rileggi tipi e moduli")
      .setDesc("Dopo aver cambiato a mano un file nella cartella _gdr.")
      .addButton((b) =>
        b.setButtonText("Rileggi").onClick(async () => {
          await p.config.carica();
          await p.manutenzione.aggiornaTabelle();
          this.display();
        }),
      );
    if (p.config.guai.length) {
      new Setting(el).setName("Da correggere").setHeading();
      const ul = el.createEl("ul");
      for (const g of p.config.guai) ul.createEl("li", { text: g });
    }
  }
}
