import { Notice, PluginSettingTab, requestUrl, Setting } from "obsidian";
import { FinestraCalendario } from "./finestre/calendario";
import { Conferma } from "./finestre/conferma";
import { FinestraFile } from "./finestre/file";
import { FinestraGioco } from "./finestre/nuovo-gioco";
import { FinestraTema } from "./finestre/tema";
import { FinestraSegnala } from "./finestre/segnala";
import { testo } from "./cuore/valori";
import { dopo } from "./cuore/versioni";
import { SOLO_MONDO } from "./cuore/gioco";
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
    if (r?.status === 404) return "Nessuna versione disponibile per il download.";
    if (r?.status !== 200) return "Impossibile raggiungere GitHub. Riprovare più tardi.";
    const nuova = testo((r.json as { tag_name?: unknown }).tag_name);
    if (!dopo(nuova, this.p.manifest.version)) return "È installata l'ultima versione.";
    return createFragment((f) => {
      f.appendText(`È disponibile la versione ${nuova}. `);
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
      .setDesc("Per usare regole modificate: contiene solo le differenze, il resto continua ad aggiornarsi.")
      .addButton((b) => b.setButtonText("Scrivi").onClick(async () => this.modifica(await config.regoleDellaCasa())));
    new Setting(el)
      .setName(`Riscrivere ${nome}`)
      .setDesc("Una copia completa, liberamente modificabile. Non riceve più gli aggiornamenti del plugin.")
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
                [
                  "Il file viene spostato nella cartella .trash del vault. I dati già scritti nelle note restano invariati.",
                ],
                "Cestina",
                () => void config.cestina(path).then(() => this.display()),
              ).open(),
            ),
        );
    }
    if (file.length)
      new Setting(el)
        .setName("Rileggi i file")
        .setDesc("Da usare dopo averli modificati fuori da Obsidian.")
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
      .setDesc(
        "Il cambio di gioco non modifica il mondo: i dati di ogni gioco restano nelle note, sotto la rispettiva chiave.",
      )
      .addDropdown((d) => {
        d.addOption("", "Nessuno");
        d.addOption(SOLO_MONDO, "Nessuno: solo worldbuilding");
        for (const m of p.config.moduli) d.addOption(m.id, m.nome);
        d.setValue(p.dati.soloMondo ? SOLO_MONDO : p.dati.gioco).onChange((v) => {
          p.scegliGioco(v);
          // Anche le regole qui sotto sono di quel gioco.
          void p.salva().then(() => this.display());
        });
      });
    new Setting(el)
      .setName("Calendario")
      .setDesc("Mesi, giorni della settimana e feste del mondo.")
      .addButton((b) => b.setButtonText("Modifica").onClick(() => new FinestraCalendario(p).open()));
    new Setting(el)
      .setName("Tag del profilo")
      .setDesc(
        "Le etichette ricavate dagli assi diventano tag, per esempio #profilo/potere-occulto. Il plugin modifica solo quel ramo.",
      )
      .addToggle((t) =>
        t.setValue(p.dati.tagProfilo).onChange((v) => {
          p.dati.tagProfilo = v;
          void p
            .salva()
            .then(() => p.profili.tutte())
            .then((n) => n && new Notice(n === 1 ? "Tag aggiornati in una nota." : `Tag aggiornati in ${n} note.`));
        }),
      );
    for (const k of p.config.pacchetti)
      new Setting(el)
        .setName(k.nome)
        .setDesc(k.descrizione + " La disattivazione non elimina le note.")
        .addToggle((t) => t.setValue(p.dati.pacchetti.includes(k.id)).onChange((v) => void p.accendi(k.id, v)));
    new Setting(el).setName("Aspetto").setHeading();
    new Setting(el)
      .setName("Tema")
      .setDesc("Colori e forme di tutto il vault, ciascuno in versione chiara e scura.")
      .addButton((b) => b.setButtonText("Scegli").onClick(() => new FinestraTema(p).open()));
    new Setting(el)
      .setName("Modalità app")
      .setDesc(
        "Il menu del mondo prende il posto dell'elenco dei file e gli strumenti di Obsidian non necessari sono nascosti. Nessuna funzione viene disattivata.",
      )
      .addToggle((t) => t.setValue(p.dati.app).onChange((v) => void p.interfaccia.cambia(v)));
    new Setting(el).setName("Apri la Home all'avvio").addToggle((t) =>
      t.setValue(p.dati.homeAllAvvio).onChange((v) => {
        p.dati.homeAllAvvio = v;
        void p.salva();
      }),
    );
    new Setting(el)
      .setName("Caratteri antichi")
      .setDesc("Titoli e frasi introduttive delle schede usano un carattere da stampa antica.")
      .addToggle((t) =>
        t.setValue(p.dati.antico).onChange((v) => {
          p.dati.antico = v;
          p.vesti();
          void p.salva();
        }),
      );
    new Setting(el)
      .setName("Sezioni richiuse")
      .setDesc("Home e sessione ricordano quali sezioni sono aperte.")
      .addButton((b) =>
        b.setButtonText("Ripristina").onClick(async () => {
          p.dati.ripiegate = {};
          await p.salva();
          p.avvisa();
          new Notice("Sezioni ripristinate.");
        }),
      );
    new Setting(el).setName("Contenuti").setHeading();
    new Setting(el)
      .setName("Contenuti")
      .setDesc(
        "Mostri, incantesimi e oggetti da consultare. Quelli di D&D 5.5e (SRD in italiano) sono già inclusi. " +
          "È possibile aggiungere altre raccolte nello stesso formato, un file .json ciascuna. " +
          `Contenuti personalizzati nella cartella «Catalogo»: ${p.contenuti.propri.length}.`,
      )
      .addButton((b) =>
        b
          .setButtonText("Condividi i tuoi")
          .setTooltip("Un file da condividere con un altro master. I contenuti tratti da un manuale sono esclusi")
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
            ? "Raccolta di una versione precedente. Per aggiornarla, estrarre nel vault il file «gdr-aggiornamento» della versione installata e riaprire Obsidian. Le note non vengono modificate. "
            : "") + `${r.voci.length} voci. ${r.attribuzione || r.licenza}`,
        )
        .addButton((b) =>
          b.setButtonText("Rimuovi").onClick(async () => {
            await p.contenuti.togli(r);
            this.display();
          }),
        );
    new Setting(el).setName("Giochi e regole").setHeading();
    new Setting(el)
      .setName("Un altro gioco")
      .setDesc("Definisce tiri e valori di un nuovo gioco, oppure importa il file di un gioco esistente.")
      .addButton((b) => b.setButtonText("Crea").onClick(() => new FinestraGioco(p, (id) => this.scegli(id)).open()))
      .addButton((b) => b.setButtonText("Apri un file…").onClick(() => this.apriGioco()));
    if (p.dati.gioco) this.regole(el);
    const miei = el.createDiv();
    void this.mieiFile(miei);
    new Setting(el).setName("Collegamenti e versione").setHeading();
    const daFuori = new Setting(el)
      .setName("Collegamenti per il telefono")
      .setClass("gdr-a-capo")
      .setDesc("Da associare a un'icona nella schermata Home, per esempio con l'app Comandi rapidi di iOS.");
    for (const [id, x] of Object.entries(p.daFuori).filter(([id, x]) => id !== "home" && x.nome))
      daFuori.addButton((b) =>
        b
          .setButtonText(x.nome)
          .setTooltip(`Copia il collegamento a «${x.nome}»`)
          .onClick(async () => {
            await navigator.clipboard.writeText(p.collegamento(id));
            new Notice(`Collegamento a «${x.nome}» copiato.`);
          }),
      );
    const raccolte = p.atlas.raccolte();
    if (raccolte.length > 1)
      new Setting(el)
        .setName("Raccolta di Atlas")
        .setDesc("Cartella di Atlas per i token e le mappe di questo mondo.")
        .addDropdown((d) => {
          d.addOption("", "Quella predefinita di Atlas");
          for (const r of raccolte) d.addOption(r.id, r.name);
          d.setValue(raccolte.some((r) => r.id === p.dati.raccolta) ? p.dati.raccolta : "").onChange((v) => {
            p.dati.raccolta = v;
            void p.salva();
          });
        });
    const versione = new Setting(el)
      .setName(`Versione ${p.manifest.version}`)
      .setDesc("Il controllo contatta GitHub solo alla pressione del pulsante.")
      .addButton((b) =>
        b.setButtonText("Cerca aggiornamenti").onClick(async () => {
          b.setDisabled(true);
          versione.setDesc(await this.cerca());
          b.setDisabled(false);
        }),
      );
    new Setting(el)
      .setName("Segnala un problema")
      .setDesc("Apre un modulo con versioni e dispositivo già compilati.")
      .addButton((b) => b.setButtonText("Segnala").onClick(() => new FinestraSegnala(p).open()));
    if (p.config.guai.length) {
      new Setting(el).setName("Da correggere").setHeading();
      const ul = el.createEl("ul");
      for (const g of p.config.guai) ul.createEl("li", { text: g });
    }
  }
}
