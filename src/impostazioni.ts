import { PluginSettingTab, requestUrl, Setting } from "obsidian";
import { ASPETTI } from "./cuore/sito";
import { FinestraCalendario } from "./finestre/calendario";
import { Conferma } from "./finestre/conferma";
import { FinestraFile } from "./finestre/file";
import { FinestraGioco } from "./finestre/nuovo-gioco";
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
  private scegli(id: string) {
    this.p.dati.gioco = id;
    void this.p.salva().then(() => this.display());
  }
  private apriGioco() {
    const i = createEl("input", { type: "file", attr: { accept: ".yaml,.yml" } });
    i.onchange = async () => {
      const f = i.files?.[0],
        m = f && (await this.p.config.installa(f.name, await f.text()));
      if (m) this.scegli(m.id);
    };
    i.click();
  }
  private async modifica(path: string | null) {
    if (path) new FinestraFile(this.p, path, await this.p.app.vault.adapter.read(path), () => this.display()).open();
  }
  /** Quello che si può cambiare del gioco scelto, se è uno di serie. */
  private regole(el: HTMLElement) {
    const { config, dati } = this.p;
    if (!config.diSerie(dati.gioco)) return;
    const nome = config.modulo?.nome ?? dati.gioco;
    new Setting(el)
      .setName(`Regole della casa per ${nome}`)
      .setDesc("Se giocate con regole modificate: scrivi solo quello che cambia, il resto continua ad aggiornarsi.")
      .addButton((b) => b.setButtonText("Scrivi").onClick(async () => this.modifica(await config.regoleDellaCasa())));
    new Setting(el)
      .setName(`Riscrivere ${nome}`)
      .setDesc("Una copia intera da cambiare come vuoi. Da lì in poi non si aggiorna più col plugin.")
      .addButton((b) => b.setButtonText("Copia").onClick(async () => this.modifica(await config.copiaModulo())));
  }
  private async mieiFile(el: HTMLElement) {
    const { config } = this.p,
      file = await config.mieiFile();
    for (const path of file) {
      const nome = path.split("/").pop()!;
      new Setting(el)
        .setName(nome)
        .setDesc(path)
        .addButton((b) => b.setButtonText("Modifica").onClick(() => void this.modifica(path)))
        .addExtraButton((b) =>
          b
            .setIcon("trash-2")
            .setTooltip(`Cestina ${nome}`)
            .onClick(() =>
              new Conferma(
                this.app,
                `Cestinare ${nome}?`,
                ["Finisce nella cartella .trash del vault. Quello che hai scritto nelle note resta."],
                "Cestina",
                () => void config.cestina(path).then(() => this.display()),
              ).open(),
            ),
        );
    }
    if (file.length)
      new Setting(el)
        .setName("Rileggi i file")
        .setDesc("Se li hai cambiati fuori da Obsidian.")
        .addButton((b) =>
          b.setButtonText("Rileggi").onClick(async () => {
            await config.carica();
            await this.p.manutenzione.aggiornaTabelle();
            this.display();
          }),
        );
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
          // Anche le regole qui sotto sono di quel gioco.
          void p.salva().then(() => this.display());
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
        .addToggle((t) => t.setValue(p.dati.pacchetti.includes(k.id)).onChange((v) => void p.accendi(k.id, v)));
    new Setting(el)
      .setName("Aspetto del sito dei giocatori")
      .setDesc("Vale dalla prossima volta che lo aggiorni.")
      .addDropdown((d) => {
        for (const [id, a] of Object.entries(ASPETTI)) d.addOption(id, a.nome);
        d.setValue(p.dati.aspettoSito).onChange((v) => {
          p.dati.aspettoSito = v;
          void p.salva();
        });
      });
    const raccolte = p.atlas.raccolte();
    if (raccolte.length > 1)
      new Setting(el)
        .setName("Caratteri antichi")
        .setDesc("I nomi grandi e le frasi in cima alle schede sembrano stampati su un vecchio libro.")
        .addToggle((t) =>
          t.setValue(p.dati.antico).onChange((v) => {
            p.dati.antico = v;
            p.vesti();
            void p.salva();
          }),
        );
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
          "Qui puoi aggiungere altre raccolte nello stesso formato, un file .json ciascuna. " +
          `Quelli scritti da te stanno nella cartella «Catalogo»: ${p.contenuti.propri.length}.`,
      )
      .addButton((b) =>
        b
          .setButtonText("Condividi i tuoi")
          .setTooltip("Un file da dare a un altro master. Quello che viene da un manuale resta fuori")
          .onClick(() => void p.contenuti.esportaPropri()),
      )
      .addButton((b) =>
        b
          .setButtonText("Aggiungi un file…")
          .setTooltip("Una raccolta di contenuti, o un'avventura di un altro master")
          .onClick(() => p.contenuti.aggiungi(() => this.display())),
      );
    for (const r of p.contenuti.raccolte)
      new Setting(el)
        .setName(r.nome)
        .setDesc(
          (p.contenuti.vecchia(r)
            ? "È di una versione precedente. Per aggiornarla, scompatta sopra il vault il file «gdr-aggiornamento» della tua versione, poi riapri Obsidian. Le tue note non cambiano. "
            : "") + `${r.voci.length} voci. ${r.attribuzione || r.licenza}`,
        )
        .addButton((b) =>
          b.setButtonText("Rimuovi").onClick(async () => {
            await p.contenuti.togli(r);
            this.display();
          }),
        );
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
    new Setting(el).setName("Giochi e regole").setHeading();
    new Setting(el)
      .setName("Un altro gioco")
      .setDesc("Dici come si tira e quali valori ha, oppure apri il file di un gioco scritto da qualcun altro.")
      .addButton((b) => b.setButtonText("Crea").onClick(() => new FinestraGioco(p, (id) => this.scegli(id)).open()))
      .addButton((b) => b.setButtonText("Apri un file…").onClick(() => this.apriGioco()));
    if (p.dati.gioco) this.regole(el);
    const miei = el.createDiv();
    void this.mieiFile(miei);
    if (p.config.guai.length) {
      new Setting(el).setName("Da correggere").setHeading();
      const ul = el.createEl("ul");
      for (const g of p.config.guai) ul.createEl("li", { text: g });
    }
  }
}
