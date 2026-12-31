/** @file Scheda delle impostazioni del plugin. */
import { Notice, PluginSettingTab, requestUrl, type Setting, type SettingDefinitionItem } from "obsidian";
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
    void this.p.salva().then(() => this.ridisegna());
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
    if (path) new FinestraFile(this.p, path, await this.p.app.vault.adapter.read(path), () => this.ridisegna()).open();
  }
  /** I file scritti da chi usa il vault. */
  private miei: string[] = [];
  /** Leggerli richiede un attimo: l'elenco si completa quando arrivano, e solo se è cambiato. */
  private async cercaMiei() {
    const ora = await this.p.config.mieiFile();
    if (ora.join() === this.miei.join()) return;
    this.miei = ora;
    this.update();
  }
  private ridisegna() {
    this.update();
  }
  /** Una riga fatta a mano: Obsidian ne conosce nome e descrizione, e così la trova anche la ricerca delle impostazioni. */
  private riga = (
    name: string,
    desc: string,
    render: (s: Setting) => unknown,
    piu: { visible?: boolean; id?: string } = {},
  ) => ({
    name,
    ...(desc && { desc }),
    ...piu,
    render: (s: Setting) => void render(s),
  });

  /** Obsidian lo chiama a ogni apertura, e una volta all'avvio per la ricerca. */
  getSettingDefinitions(): SettingDefinitionItem[] {
    void this.cercaMiei();
    const { p, riga } = this,
      { config, dati } = p,
      diSerie = config.diSerie(dati.gioco),
      gioco = config.modulo?.nome ?? dati.gioco,
      raccolte = p.atlas.raccolte();
    return [
      riga("Nome del mondo", "", (s) =>
        s.addText((t) =>
          // Alla fine, non a ogni lettera: anche la nota del mondo cambia nome.
          t.setValue(dati.mondo).inputEl.addEventListener("change", () => void p.rinominaMondo(t.getValue())),
        ),
      ),
      riga(
        "Gioco",
        "Il cambio di gioco non modifica il mondo: i dati di ogni gioco restano nelle note, sotto la rispettiva chiave.",
        (s) =>
          s.addDropdown((d) => {
            d.addOption("", "Nessuno: sessioni senza regole");
            d.addOption(SOLO_MONDO, "Nessuno: solo worldbuilding");
            for (const m of config.moduli) d.addOption(m.id, m.nome);
            d.setValue(dati.soloMondo ? SOLO_MONDO : dati.gioco).onChange((v) => {
              p.scegliGioco(v);
              // Anche le regole qui sotto sono di quel gioco.
              void p.salva().then(() => this.ridisegna());
            });
          }),
      ),
      riga("Calendario", "Mesi, giorni della settimana e feste del mondo.", (s) =>
        s.addButton((b) => b.setButtonText("Modifica").onClick(() => new FinestraCalendario(p).open())),
      ),
      riga(
        "Tag del profilo",
        "Le etichette ricavate dagli assi diventano tag, per esempio #profilo/potere-occulto. Il plugin modifica solo quel ramo.",
        (s) =>
          s.addToggle((t) =>
            t.setValue(dati.tagProfilo).onChange((v) => {
              dati.tagProfilo = v;
              void p
                .salva()
                .then(() => p.profili.tutte())
                .then((n) => n && new Notice(n === 1 ? "Tag aggiornati in una nota." : `Tag aggiornati in ${n} note.`));
            }),
          ),
      ),
      ...config.pacchetti.map((k) =>
        riga(k.nome, `${k.descrizione} La disattivazione non elimina le note.`, (s) =>
          s.addToggle((t) => t.setValue(dati.pacchetti.includes(k.id)).onChange((v) => void p.accendi(k.id, v))),
        ),
      ),
      {
        type: "group",
        heading: "Aspetto",
        items: [
          riga("Tema", "Colori e forme di tutto il vault, ciascuno in versione chiara e scura.", (s) =>
            s.addButton((b) => b.setButtonText("Scegli").onClick(() => new FinestraTema(p).open())),
          ),
          riga(
            "Modalità app",
            "Il menu del mondo prende il posto dell'elenco dei file e gli strumenti di Obsidian non necessari sono nascosti. Nessuna funzione viene disattivata.",
            (s) => s.addToggle((t) => t.setValue(dati.app).onChange((v) => void p.interfaccia.cambia(v))),
          ),
          riga("Apri la Home all'avvio", "", (s) =>
            s.addToggle((t) =>
              t.setValue(dati.homeAllAvvio).onChange((v) => {
                dati.homeAllAvvio = v;
                void p.salva();
              }),
            ),
          ),
          riga(
            "Caratteri antichi",
            "Titoli e frasi introduttive delle schede usano un carattere da stampa antica.",
            (s) =>
              s.addToggle((t) =>
                t.setValue(dati.antico).onChange((v) => {
                  dati.antico = v;
                  p.vesti();
                  void p.salva();
                }),
              ),
          ),
          riga("Sezioni richiuse", "Home e sessione ricordano quali sezioni sono aperte.", (s) =>
            s.addButton((b) =>
              b.setButtonText("Ripristina").onClick(async () => {
                dati.ripiegate = {};
                await p.salva();
                p.avvisa();
                new Notice("Sezioni ripristinate.");
              }),
            ),
          ),
        ],
      },
      {
        type: "group",
        heading: "Contenuti",
        items: [
          riga(
            "Raccolte e contenuti personalizzati",
            "Mostri, incantesimi e oggetti da consultare. Quelli di D&D 5.5e (SRD in italiano) sono già inclusi. " +
              "È possibile aggiungere altre raccolte nello stesso formato, un file .json ciascuna. " +
              `Contenuti personalizzati nella cartella «Catalogo»: ${p.contenuti.propri.length}.`,
            (s) =>
              s
                .addButton((b) =>
                  b
                    .setButtonText("Condividi i tuoi")
                    .setTooltip(
                      "Un file da condividere con un altro master. I contenuti tratti da un manuale sono esclusi",
                    )
                    .onClick(() => void p.contenuti.esportaPropri()),
                )
                .addButton((b) =>
                  b
                    .setButtonText("Aggiungi un file…")
                    .setTooltip("Una raccolta di contenuti, o un'avventura di un altro master")
                    .onClick(() => p.contenuti.aggiungi(() => this.ridisegna())),
                ),
          ),
          ...p.contenuti.raccolte.map((r) =>
            riga(
              r.nome,
              (p.contenuti.vecchia(r)
                ? "Raccolta di una versione precedente. Per aggiornarla, estrarre nel vault il file «gdr-aggiornamento» della versione installata e riaprire Obsidian. Le note non vengono modificate. "
                : "") + `${r.voci.length} voci. ${r.attribuzione || r.licenza}`,
              (s) =>
                s.addButton((b) =>
                  b.setButtonText("Rimuovi").onClick(async () => {
                    await p.contenuti.togli(r);
                    this.ridisegna();
                  }),
                ),
              { id: `raccolta-${r.id}` },
            ),
          ),
        ],
      },
      {
        type: "group",
        heading: "Giochi e regole",
        items: [
          riga(
            "Un altro gioco",
            "Definisce tiri e valori di un nuovo gioco, oppure importa il file di un gioco esistente.",
            (s) =>
              s
                .addButton((b) =>
                  b.setButtonText("Crea").onClick(() => new FinestraGioco(p, (id) => this.scegli(id)).open()),
                )
                .addButton((b) => b.setButtonText("Apri un file…").onClick(() => this.apriGioco())),
          ),
          // Quello che si può cambiare del gioco scelto, se è uno di serie.
          riga(
            `Regole della casa per ${gioco}`,
            "Per usare regole modificate: contiene solo le differenze, il resto continua ad aggiornarsi.",
            (s) =>
              s.addButton((b) =>
                b.setButtonText("Scrivi").onClick(async () => this.modifica(await config.regoleDellaCasa())),
              ),
            { visible: diSerie, id: "regole-della-casa" },
          ),
          riga(
            `Riscrivere ${gioco}`,
            "Una copia completa, liberamente modificabile. Non riceve più gli aggiornamenti del plugin.",
            (s) =>
              s.addButton((b) =>
                b.setButtonText("Copia").onClick(async () => this.modifica(await config.copiaModulo())),
              ),
            { visible: diSerie, id: "riscrivere" },
          ),
          ...this.miei.map((path) => this.mioFile(path)),
          riga(
            "Rileggi i file",
            "Da usare dopo averli modificati fuori da Obsidian.",
            (s) =>
              s.addButton((b) =>
                b.setButtonText("Rileggi").onClick(async () => {
                  await config.carica();
                  await p.manutenzione.aggiornaTabelle();
                  this.ridisegna();
                }),
              ),
            { visible: this.miei.length > 0 },
          ),
        ],
      },
      {
        type: "group",
        heading: "Collegamenti e versione",
        items: [
          riga(
            "Collegamenti per il telefono",
            "Da associare a un'icona nella schermata Home, per esempio con l'app Comandi rapidi di iOS.",
            (s) => {
              s.setClass("gdr-a-capo");
              for (const [id, x] of Object.entries(p.daFuori).filter(([id, x]) => id !== "home" && x.nome))
                s.addButton((b) =>
                  b
                    .setButtonText(x.nome)
                    .setTooltip(`Copia il collegamento a «${x.nome}»`)
                    .onClick(async () => {
                      await navigator.clipboard.writeText(p.collegamento(id));
                      new Notice(`Collegamento a «${x.nome}» copiato.`);
                    }),
                );
            },
          ),
          riga(
            "Raccolta di Atlas",
            "Cartella di Atlas per i token e le mappe di questo mondo.",
            (s) =>
              s.addDropdown((d) => {
                d.addOption("", "Quella predefinita di Atlas");
                for (const r of raccolte) d.addOption(r.id, r.name);
                d.setValue(raccolte.some((r) => r.id === dati.raccolta) ? dati.raccolta : "").onChange((v) => {
                  dati.raccolta = v;
                  void p.salva();
                });
              }),
            { visible: raccolte.length > 1 },
          ),
          riga(
            `Versione ${p.manifest.version}`,
            "Il controllo contatta GitHub solo alla pressione del pulsante.",
            (s) =>
              s.addButton((b) =>
                b.setButtonText("Cerca aggiornamenti").onClick(async () => {
                  b.setDisabled(true);
                  s.setDesc(await this.cerca());
                  b.setDisabled(false);
                }),
              ),
            { id: "versione" },
          ),
          riga("Segnala un problema", "Apre un modulo con versioni e dispositivo già compilati.", (s) =>
            s.addButton((b) => b.setButtonText("Segnala").onClick(() => new FinestraSegnala(p).open())),
          ),
        ],
      },
      {
        type: "group",
        heading: "Da correggere",
        visible: config.guai.length > 0,
        items: config.guai.map((g, i) => ({ name: g, id: `guaio-${i}`, searchable: false })),
      },
    ];
  }
  private mioFile(path: string) {
    const nome = path.split("/").pop()!;
    return this.riga(nome, path, (s) =>
      s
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
                () => void this.p.config.cestina(path).then(() => this.ridisegna()),
              ).open(),
            ),
        ),
    );
  }
}
