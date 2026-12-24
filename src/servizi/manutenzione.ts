// MANUTENZIONE: quello che tiene insieme il mondo quando qualcosa cambia sotto. Una nota cambia nome: si aggiornano i
// link che Obsidian non vede. Il modello dati cambia: si aggiornano le note, con una copia di com'erano.
import { Notice, type TFile } from "obsidian";
import { basi } from "../cuore/basi";
import { migra, MODELLO } from "../cuore/migrazioni";
import { cambiaBlocchi, cambiaLink, cambiaValore } from "../cuore/rinomina";
import type { Dati } from "../cuore/valori";
import type Nucleo from "../main";

/** Dove stanno le tabelle del mondo. */
export const TABELLE = "Tutto il mondo.base";
/** L'impronta di un testo: basta a dire se qualcuno l'ha cambiato. */
export const impronta = (t: string): number => {
  let h = 5381;
  for (let i = 0; i < t.length; i++) h = (Math.imul(h, 33) ^ t.charCodeAt(i)) >>> 0;
  return h;
};
/** Quella del file che le prime versioni mettevano nel vault. */
const VECCHIE = 4252908924;
/** Obsidian aggiorna i suoi link, e chi sposta una cartella rinomina molti file insieme: si aspetta che finisca. */
const PAUSA = 600;

export class Manutenzione {
  private coda = new Map<string, TFile>();
  private attesa = 0;
  constructor(private p: Nucleo) {}

  rinominata(f: TFile, prima: string) {
    this.coda.set(prima, f);
    window.clearTimeout(this.attesa);
    this.attesa = window.setTimeout(() => void this.seguiLink(), PAUSA);
  }
  ferma() {
    window.clearTimeout(this.attesa);
  }

  private async seguiLink() {
    const { metadataCache: cache, vault } = this.p.app;
    const rinominati = [...this.coda].map(([prima, f]) => ({ f, prima, corto: prima.replace(/\.md$/, "") }));
    this.coda.clear();
    for (const { file, fm } of this.p.indice.tutte()) {
      const cambia = (dove: string) => {
        const r = rinominati.find((x) => [x.prima, x.corto].some((y) => y === dove || y.endsWith(`/${dove}`)));
        // Se il link porta ancora da qualche parte, è di un'altra nota con lo stesso nome: non si tocca.
        return r && !cache.getFirstLinkpathDest(dove, file.path) ? cache.fileToLinktext(r.f, file.path) : null;
      };
      if (cambiaValore(fm, cambia) !== fm)
        await this.p.note.aggiorna(file, (x) => {
          for (const [k, v] of Object.entries(x)) x[k] = cambiaValore(v, cambia);
        });
      const testo = await vault.cachedRead(file);
      if (testo.includes("```gdr-") && cambiaLink(testo, cambia) !== testo)
        await vault.process(file, (t) => cambiaBlocchi(t, cambia));
    }
  }

  /** Tiene le tabelle al passo col modello. Se l'utente le ha cambiate, sono sue: non si toccano più. */
  async aggiornaTabelle() {
    const { adapter } = this.p.app.vault,
      nuove = basi(this.p.config.modello);
    const ora = (await adapter.exists(TABELLE)) ? await adapter.read(TABELLE) : null;
    if (ora === null ? this.p.dati.tabelle !== 0 : ![this.p.dati.tabelle, VECCHIE].includes(impronta(ora))) return;
    if (ora !== nuove) await adapter.write(TABELLE, nuove);
    if (this.p.dati.tabelle === impronta(nuove)) return;
    this.p.dati.tabelle = impronta(nuove);
    await this.p.salva();
  }

  /** Le copie in `.md` erano note anche loro, con lo stesso nome di quelle vere: i link non sapevano quale scegliere. */
  private async zittisciCopie(cartella: string) {
    const { adapter } = this.p.app.vault;
    if (!(await adapter.exists(cartella))) return;
    const { files, folders } = await adapter.list(cartella);
    for (const f of files)
      if (f.endsWith(".md") && !(await adapter.exists(`${f}.txt`))) await adapter.rename(f, `${f}.txt`);
    for (const c of folders) await this.zittisciCopie(c);
  }
  /** All'avvio: porta le note alla versione del modello di questo plugin. */
  async aggiornaModello() {
    const { dati, note, app } = this.p;
    const da = dati.modello || (dati.mondo ? 1 : MODELLO);
    if (da > MODELLO) {
      new Notice("Questo vault usa una versione più nuova di GDR Nucleo: aggiorna il plugin prima di modificarlo.", 0);
      return;
    }
    // Finché Obsidian non ha letto tutto il vault non si sa quali note sono da aggiornare: si riprova dopo.
    if (!app.vault.getMarkdownFiles().every((f) => app.metadataCache.getFileCache(f))) {
      const dopo = app.metadataCache.on("resolved", () => {
        app.metadataCache.offref(dopo);
        void this.aggiornaModello();
      });
      this.p.registerEvent(dopo);
      return;
    }
    const vecchie = da < MODELLO ? this.p.indice.tutte().filter((n) => migra(n.fm, da)) : [];
    if (vecchie.length) {
      const copia = `_gdr/copie/modello-${da}`;
      for (const { file } of vecchie) {
        const path = `${copia}/${file.path}.txt`;
        await note.cartella(path.split("/").slice(0, -1).join("/"));
        if (!(await app.vault.adapter.exists(path))) await app.vault.adapter.write(path, await app.vault.read(file));
      }
      for (const { file } of vecchie)
        await note.aggiorna(file, (fm) => {
          const nuovo: Dati | null = migra(fm, da);
          if (!nuovo) return;
          for (const k of Object.keys(fm)) delete fm[k];
          Object.assign(fm, nuovo);
        });
      new Notice(
        `${vecchie.length === 1 ? "Una nota aggiornata" : `${vecchie.length} note aggiornate`} alla nuova versione. Le copie sono in ${copia}.`,
        8000,
      );
    }
    if (da < 4 && !dati.pacchetti.includes("profondo")) {
      dati.pacchetti = [...dati.pacchetti, "profondo"];
      await this.p.config.carica();
    }
    if (da < 6) await this.zittisciCopie("_gdr/copie");
    const mondo = this.p.indice.mondo();
    if (da < 5 && mondo)
      await note.cambiaTesto(mondo.file.path, (t) =>
        !t.includes("```gdr-scheda") || t.includes("```gdr-legami")
          ? t
          : `${t.trimEnd()}\n\n\n\n\`\`\`gdr-legami\n\`\`\`\n`,
      );
    if (dati.modello !== MODELLO) {
      dati.modello = MODELLO;
      await this.p.salva();
    }
  }
}
