/**
 * @file Ripristino di impostazioni e note danneggiate o duplicate dalla sincronizzazione. Una copia di sicurezza è
 * salvata in `_gdr/copie` prima di ogni scrittura.
 */
import { Notice, type TFile } from "obsidian";
import { leggiGioco } from "../cuore/gioco";
import { correggi, guasto, originaleDi, scegliVersione, type Guasto } from "../cuore/integrita";
import { oggetto, pieno, testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";

export type Copia = { copia: TFile; originale: TFile };
export type Rotta = Guasto & { file: TFile; corretta: boolean; versioni: string[] };
const COPIE = "_gdr/copie";
const IMPOSTAZIONI = `${COPIE}/impostazioni.json.txt`;
const PAUSA = 700;
/** Le due versioni non unite nelle proprietà, com'è scritto il primo punto in cui si dividono. */
const versioni = (nota: string): string[] => {
  const m = /^<{7}[^\n]*\n([\s\S]*?)^={7}[^\n]*\n([\s\S]*?)^>{7}/m.exec(nota);
  return m ? [m[1]!.trim(), m[2]!.trim()] : [];
};

export class Integrita {
  /** Le note del mondo di cui Obsidian non riesce a leggere le proprietà. */
  rotte: Rotta[] = [];
  private attesa = 0;
  constructor(private p: Nucleo) {}
  ferma() {
    window.clearTimeout(this.attesa);
  }

  // --- Impostazioni ---
  /**
   * Le impostazioni salvate. Obsidian risponde «niente» anche quando il file c'è ma è rovinato: si legge da qui, per tornare
   * alle ultime buone invece di ripartire da zero.
   */
  async impostazioni(): Promise<Dati | null> {
    const { adapter } = this.p.app.vault,
      suo = `${this.p.manifest.dir}/data.json`;
    if (!(await adapter.exists(suo))) return null;
    const scritto = await adapter.read(suo);
    try {
      return oggetto(JSON.parse(scritto));
    } catch (e) {
      console.error("GDR", e);
      await this.metti(`${COPIE}/impostazioni-rovinate.json.txt`, scritto);
      const buone = await this.custodite();
      if (buone) await this.p.saveData(buone);
      new Notice(
        buone
          ? "Il file delle impostazioni di GDR era danneggiato: sono state ripristinate le ultime valide."
          : "Il file delle impostazioni di GDR era danneggiato: si riparte da quelle iniziali. Le note non sono state modificate.",
        0,
      );
      return buone;
    }
  }
  private custodite = (): Promise<Dati | null> =>
    this.p.app.vault.adapter
      .read(IMPOSTAZIONI)
      .then((t) => oggetto(JSON.parse(t)))
      .catch(() => null);
  /** Da tenere per la prossima volta: si scrive a mondo aperto, quando si sa che funzionano. */
  async custodisci() {
    if (!this.p.dati.mondo) return;
    const { adapter } = this.p.app.vault,
      ora = JSON.stringify(this.p.dati, null, 2);
    if ((await adapter.read(IMPOSTAZIONI).catch(() => "")) !== ora) await this.metti(IMPOSTAZIONI, ora);
  }
  /**
   * Un vault arrivato su un altro dispositivo senza le impostazioni del plugin: il mondo c'è già, non è da creare. Il nome è
   * quello della sua nota, il gioco quello con cui sono scritte le schede.
   */
  async riconosci() {
    const { dati, indice, config, app } = this.p;
    if (dati.mondo) return;
    const note = indice.tutte();
    if (!note.length) return;
    // Le ultime buone viaggiano col vault: se sono arrivate, dicono tutto.
    const buone = await this.custodite();
    if (buone?.mondo) {
      Object.assign(dati, buone);
      await this.p.salva();
      await this.p.onExternalSettingsChange();
      new Notice(`Impostazioni del mondo «${dati.mondo}» recuperate dalla copia nel vault.`, 8000);
      return;
    }
    // `tipo` è una parola comune: in un vault personale può averla anche una ricetta. Le note di GDR hanno i suoi blocchi.
    let nostre = !!indice.mondo();
    for (const n of note) {
      if (nostre) break;
      nostre = (await app.vault.cachedRead(n.file)).includes("```gdr-");
    }
    if (!nostre) return;
    dati.mondo = note.find((n) => n.tipo === "mondo")?.nome ?? app.vault.getName();
    const gioco = config.moduli.find((m) => note.some((n) => Object.values(leggiGioco(n.fm, m, n.tipo)).some(pieno)));
    if (gioco) dati.gioco = gioco.id;
    dati.oggi ||= testo(indice.campagna()?.fm.oggi);
    await this.p.salva();
    new Notice(
      `Riconosciuto il mondo «${dati.mondo}». Verificare il sistema di gioco nelle impostazioni di GDR.`,
      10000,
    );
  }
  /** Il testo in un file di `_gdr`, con le sue cartelle. */
  private async metti(path: string, testo: string) {
    const { adapter } = this.p.app.vault;
    let qui = "";
    for (const pezzo of path.split("/").slice(0, -1)) {
      qui = qui ? `${qui}/${pezzo}` : pezzo;
      if (!(await adapter.exists(qui))) await adapter.mkdir(qui);
    }
    await adapter.write(path, testo);
  }
  /** Una copia di una nota com'è adesso. */
  private async daParte(f: TFile) {
    const quando = window.moment().format("YYYY-MM-DD HH.mm.ss");
    await this.metti(`${COPIE}/note/${f.basename} ${quando}.md.txt`, await this.p.app.vault.read(f));
  }

  // --- Proprietà illeggibili ---
  /** Ricontrolla fra poco: una raffica di modifiche si guarda una volta sola. */
  presto() {
    window.clearTimeout(this.attesa);
    this.attesa = window.setTimeout(() => void this.guarda(), PAUSA);
  }
  private async guarda() {
    const { vault, metadataCache } = this.p.app;
    const rotte: Rotta[] = [];
    for (const file of vault.getMarkdownFiles()) {
      if (file.path.startsWith("_gdr/")) continue;
      const letta = metadataCache.getFileCache(file);
      // Se Obsidian le legge, vanno bene: si aprono solo le poche note che per lui non ne hanno.
      if (!letta || letta.frontmatter) continue;
      const testo = await vault.cachedRead(file),
        g = guasto(testo);
      if (g) rotte.push({ ...g, file, corretta: correggi(testo) !== null, versioni: versioni(testo) });
    }
    const impronta = (rr: Rotta[]) => rr.map((r) => `${r.file.path} ${r.riga} ${r.motivo}`).join("\n");
    if (impronta(rotte) === impronta(this.rotte)) return;
    this.rotte = rotte;
    this.p.avvisa();
  }
  /** Scrive la nota corretta; `versione` sceglie fra due versioni non unite. */
  async correggi(f: TFile, versione?: "prima" | "seconda") {
    await this.daParte(f);
    await this.p.app.vault.process(f, (t) =>
      versione ? scegliVersione(t, versione === "seconda") : (correggi(t) ?? t),
    );
    new Notice(`Proprietà di «${f.basename}» corrette. La versione precedente è in ${COPIE}/note.`);
  }
  /** Apre la nota come testo, sulla riga che non va: nella vista normale le proprietà rotte non si vedono. */
  async apriTesto(f: TFile, riga: number) {
    await this.p.app.workspace.getLeaf("tab").openFile(f, {
      active: true,
      state: { mode: "source", source: true },
      eState: { line: riga - 1 },
    });
  }

  // --- Copie in conflitto ---
  copie(): Copia[] {
    const { vault } = this.p.app;
    return vault.getMarkdownFiles().flatMap((copia) => {
      const originale = vault.getFileByPath(originaleDi(copia.path, (x) => !!vault.getFileByPath(x)));
      return originale && !copia.path.startsWith("_gdr/") ? [{ copia, originale }] : [];
    });
  }
  /** La copia va nel cestino: quella che resta è la nota. */
  async scarta({ copia }: Copia) {
    await this.p.app.fileManager.trashFile(copia);
  }
  /** La copia prende il posto della nota, che finisce fra le copie. */
  async sostituisci({ copia, originale }: Copia) {
    const { vault } = this.p.app,
      testo = await vault.read(copia);
    await this.daParte(originale);
    await vault.process(originale, () => testo);
    await this.scarta({ copia, originale });
  }
}
