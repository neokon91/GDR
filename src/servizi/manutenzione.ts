/** @file Aggiornamento di collegamenti e dati dopo una ridenominazione o una modifica del modello. */
import { Notice, type TFile } from "obsidian";
import { basi } from "../cuore/basi";
import { impronta } from "../cuore/impronta";
import { migra, MODELLO } from "../cuore/migrazioni";
import { cambiaBlocchi, cambiaLink, cambiaValore } from "../cuore/rinomina";
import type { Dati } from "../cuore/valori";
import type Nucleo from "../main";

/** Percorso delle basi del mondo. */
export const TABELLE = "Tutto il mondo.base";
/** Hash del file distribuito con le prime versioni. */
const VECCHIE = 4252908924;
/** Attende il completamento delle ridenominazioni multiple e dei relativi collegamenti. */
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
    const da = (path: string) => (dove: string) => {
      const r = rinominati.find((x) => [x.prima, x.corto].some((y) => y === dove || y.endsWith(`/${dove}`)));
      // Un collegamento ancora valido appartiene a un'altra nota omonima e resta invariato.
      return r && !cache.getFirstLinkpathDest(dove, path) ? cache.fileToLinktext(r.f, path) : null;
    };
    await this.p.elenchi.rinominate(da(""));
    for (const { file, fm } of this.p.indice.tutte()) {
      const cambia = da(file.path);
      if (cambiaValore(fm, cambia) !== fm)
        await this.p.note.aggiorna(file, (x) => {
          for (const [k, v] of Object.entries(x)) x[k] = cambiaValore(v, cambia);
        });
      const testo = await vault.cachedRead(file);
      if (testo.includes("```gdr-") && cambiaLink(testo, cambia) !== testo)
        await vault.process(file, (t) => cambiaBlocchi(t, cambia));
    }
  }

  /** Aggiorna le basi generate. Quelle modificate dall'utente restano invariate. */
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

  /** Aggiorna le note alla versione corrente del modello. */
  async aggiornaModello() {
    const { dati, note, app, config } = this.p;
    const da = dati.modello || MODELLO;
    if (da > MODELLO) {
      new Notice("Il vault usa una versione più recente di GDR Nucleo: aggiornare il plugin prima di modificarlo.", 0);
      return;
    }
    // L'aggiornamento richiede l'indicizzazione completa del vault.
    if (!app.vault.getMarkdownFiles().every((f) => app.metadataCache.getFileCache(f))) {
      const dopo = app.metadataCache.on("resolved", () => {
        app.metadataCache.offref(dopo);
        void this.aggiornaModello();
      });
      this.p.registerEvent(dopo);
      return;
    }
    const campiDiGioco = new Set(
        config.moduli.flatMap((m) => Object.values(m.campi).flatMap((cc) => cc.map((c) => c.chiave))),
      ),
      vecchie = da < MODELLO ? this.p.indice.tutte().filter((n) => migra(n.fm, da, campiDiGioco)) : [];
    if (vecchie.length) {
      const copia = `_gdr/copie/modello-${da}`;
      for (const { file } of vecchie) {
        const path = `${copia}/${file.path}.txt`;
        await note.cartella(path.split("/").slice(0, -1).join("/"));
        if (!(await app.vault.adapter.exists(path))) await app.vault.adapter.write(path, await app.vault.read(file));
      }
      for (const { file } of vecchie)
        await note.aggiorna(file, (fm) => {
          const nuovo: Dati | null = migra(fm, da, campiDiGioco);
          if (!nuovo) return;
          for (const k of Object.keys(fm)) delete fm[k];
          Object.assign(fm, nuovo);
        });
      new Notice(
        `${vecchie.length === 1 ? "Una nota aggiornata" : `${vecchie.length} note aggiornate`} alla nuova versione. Le copie sono in ${copia}.`,
        8000,
      );
    }
    if (dati.modello !== MODELLO) {
      dati.modello = MODELLO;
      await this.p.salva();
    }
  }
}
