// NOTE: creare, aprire e cambiare le note. Nel mondo si scrive solo da qui (e dall'importazione, che accade una volta).
import { MarkdownView, normalizePath, Notice, TFile } from "obsidian";
import type { Document } from "yaml";
import { scriviBlocco } from "../cuore/blocchi";
import { segueIlMondo } from "../cuore/gioco";
import {
  allaNascita,
  conTipo,
  destinazione,
  eImmagine,
  eMappa,
  leggibile,
  nomeFile,
  notaNuova,
  type Campo,
} from "../cuore/modello";
import type { Dati } from "../cuore/valori";
import { Scegli } from "../finestre/scegli";
import type Nucleo from "../main";
import type { Nota } from "./indice";

export class Note {
  constructor(private p: Nucleo) {}
  private get app() {
    return this.p.app;
  }

  file(path: string): TFile | null {
    const f = this.app.vault.getAbstractFileByPath(path);
    return f instanceof TFile ? f : null;
  }
  /** La nota a cui porta un link scritto in `da`; un link vuoto non porta da nessuna parte. */
  risolvi(link: unknown, da: string): TFile | null {
    const dove = destinazione(link);
    return dove ? this.app.metadataCache.getFirstLinkpathDest(dove, da) : null;
  }
  /** Il `[[link]]` più corto che da `da` porta a questa nota. */
  link(f: TFile, da: string): string {
    return `[[${this.app.metadataCache.fileToLinktext(f, da)}]]`;
  }
  async apri(file: TFile, nuova = false) {
    await this.app.workspace.getLeaf(nuova ? "tab" : false).openFile(file);
  }

  async cambiaFm(file: TFile, fn: (fm: Dati) => void) {
    try {
      await this.app.fileManager.processFrontMatter(file, fn);
    } catch {
      new Notice(`Non riesco a leggere le proprietà di «${file.basename}»: controllale a mano.`);
    }
  }
  /** Scrive un campo della scheda. Vuoto, si toglie: nella nota sta solo quello che c'è. */
  scriviCampo(nota: Nota, c: Campo, v: unknown, tieni = false) {
    return this.cambiaFm(nota.file, (fm) => {
      const prima = fm[c.chiave];
      if (tieni || (leggibile(c, v) && v !== false)) fm[c.chiave] = v;
      else delete fm[c.chiave];
      const m = this.p.config.modulo;
      if (m) segueIlMondo(fm, m, nota.tipo, c.chiave, prima);
    });
  }
  async cambiaTesto(path: string, fn: (t: string) => string) {
    const f = this.file(path);
    if (f) await this.app.vault.process(f, fn);
  }
  cambiaBlocco(path: string, tipo: string, fn: (d: Document) => void) {
    return this.cambiaTesto(path, (t) => scriviBlocco(t, tipo, fn));
  }

  async cartella(path: string) {
    let qui = "";
    for (const pezzo of path.split("/")) {
      qui = qui ? `${qui}/${pezzo}` : pezzo;
      if (!this.app.vault.getAbstractFileByPath(qui)) await this.app.vault.createFolder(qui);
    }
  }
  /** Crea una nota; se in quella cartella c'è già, torna quella e non tocca niente. */
  async crea(tipo: string, nome: string, props: Dati = {}, corpo = ""): Promise<TFile | null> {
    const t = this.p.config.tipo(tipo);
    const pulito = nomeFile(nome);
    if (!t || !pulito) return null;
    const path = normalizePath(`${t.cartella}/${pulito}.md`);
    const gia = this.file(path);
    if (gia) {
      new Notice(`«${pulito}» esiste già.`);
      return gia;
    }
    await this.cartella(t.cartella);
    return this.app.vault.create(path, notaNuova(t, { ...allaNascita(t, this.p.dati.mondo), ...props }, corpo));
  }
  /** Una nota appena nata da un `[[link]]` è vuota e non ha un tipo: si chiede subito che cos'è. */
  accogli(f: TFile) {
    const appenaNata = f.stat.size === 0 && Date.now() - f.stat.ctime < 5000;
    // Le note del giorno restano note del giorno.
    if (!appenaNata || f.extension !== "md" || f.path.startsWith("_gdr/") || /^\d{4}-\d\d-\d\d/.test(f.basename))
      return;
    const nome = /^(Senza nome|Untitled)( \d+)?$/.test(f.basename) ? "" : f.basename;
    this.p.finestraCrea(nome, f);
  }
  /** Una nota qualsiasi entra nel mondo: prende la scheda e va nella cartella del suo tipo. */
  async daiTipo(f: TFile, tipo: string, nome: string) {
    const t = this.p.config.tipo(tipo);
    const pulito = nomeFile(nome);
    if (!t || !pulito) return;
    const path = normalizePath(`${t.cartella}/${pulito}.md`);
    if (path !== f.path && this.app.vault.getAbstractFileByPath(path)) {
      new Notice(`«${pulito}» esiste già fra ${t.cartella}: scegli un altro nome.`);
      return;
    }
    await this.app.vault.process(f, (x) => conTipo(x, t, this.p.dati.mondo));
    await this.cartella(t.cartella);
    // Obsidian aggiorna i link di chi la citava.
    if (path !== f.path) await this.app.fileManager.renameFile(f, path);
    this.cursoreNelTesto();
  }
  /** Crea e apre col cursore nello spazio per scrivere, fra la scheda e i legami. */
  async creaEApri(tipo: string, nome: string) {
    const f = await this.crea(tipo, nome);
    if (!f) return;
    await this.apri(f);
    this.cursoreNelTesto();
  }
  /** Fra la scheda e i legami, dove si scrive. */
  private cursoreNelTesto() {
    const editor = this.app.workspace.getActiveViewOfType(MarkdownView)?.editor;
    const righe = editor?.getValue().split("\n") ?? [];
    const i = righe.indexOf("```gdr-scheda");
    if (editor && i >= 0) {
      editor.setCursor({ line: Math.min(i + 3, righe.length - 1), ch: 0 });
      editor.focus();
    }
  }

  scegliImmagine(file: TFile) {
    const immagini = this.app.vault.getFiles().filter((f) => eImmagine(f.path));
    if (!immagini.length) {
      new Notice("Non ci sono immagini: trascinane una nel vault, poi riprova.");
      return;
    }
    const metti = (f: TFile) =>
      void this.cambiaFm(file, (fm) => {
        fm.immagine = this.link(f, file.path);
        if (fm.statblock) fm.image = f.path;
      });
    new Scegli(this.app, immagini, (f) => f.path, metti, "Quale immagine?").open();
  }
  scegliMappa(file: TFile) {
    const mappe = this.app.vault.getFiles().filter((f) => eMappa(f.path) && !f.path.startsWith("_gdr/"));
    if (!mappe.length) {
      new Notice(
        "Non ci sono mappe: trascina un'immagine nel vault, o crea una scena con Atlas o un disegno con Excalidraw.",
      );
      return;
    }
    const metti = (f: TFile) =>
      void this.cambiaFm(file, (fm) => {
        fm.mappa = `[[${f.path}]]`;
      });
    new Scegli(this.app, mappe, (f) => f.path, metti, "Quale mappa?").open();
  }
}
