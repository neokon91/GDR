import { PluginSettingTab, Setting } from "obsidian";
import type Nucleo from "./main";

export class Impostazioni extends PluginSettingTab {
  constructor(private p: Nucleo) { super(p.app, p); }
  display() {
    const { containerEl: el, p } = this; el.empty();
    new Setting(el).setName("Nome del mondo").addText((t) => t.setValue(p.dati.mondo).onChange((v) => { if (v.trim()) { p.dati.mondo = v.trim(); void p.salva(); } }));
    new Setting(el).setName("Gioco").setDesc("Cambiare gioco non tocca il mondo: i dati di ogni gioco restano nelle note, sotto la sua chiave.")
      .addDropdown((d) => { d.addOption("", "Nessuno"); for (const m of p.moduli) d.addOption(m.id, m.nome); d.setValue(p.dati.gioco).onChange((v) => { p.dati.gioco = v; void p.salva(); }); });
    new Setting(el).setName("Apri la Home all'avvio").addToggle((t) => t.setValue(p.dati.homeAllAvvio).onChange((v) => { p.dati.homeAllAvvio = v; void p.salva(); }));
    new Setting(el).setName("Rileggi tipi e moduli").setDesc("Dopo aver cambiato a mano un file nella cartella _gdr.").addButton((b) => b.setButtonText("Rileggi").onClick(async () => { await p.caricaModello(); this.display(); }));
    if (p.guai.length) { new Setting(el).setName("Da correggere").setHeading(); const ul = el.createEl("ul"); for (const g of p.guai) ul.createEl("li", { text: g }); }
  }
}
