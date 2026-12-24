import { PluginSettingTab, Setting } from "obsidian";
import { FinestraCalendario } from "./finestre/calendario";
import type Nucleo from "./main";

export class Impostazioni extends PluginSettingTab {
  constructor(private p: Nucleo) {
    super(p.app, p);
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
        .setDesc(`${r.voci.length} voci. ${r.attribuzione || r.licenza}`)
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
    new Setting(el).setName("Per chi modifica i file").setHeading();
    new Setting(el)
      .setName("Modifica o aggiungi un gioco")
      .setDesc(
        "Copia il modulo del gioco scelto nella cartella _gdr/moduli. Si apre con un editor di testo, fuori da Obsidian.",
      )
      .addButton((b) => b.setButtonText("Copia").onClick(() => void p.config.copiaModulo()));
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
