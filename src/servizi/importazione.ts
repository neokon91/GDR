// IMPORTAZIONE dal vault GDR precedente: chiede, copia gli originali, converte. Le regole stanno in `cuore/importa`.
import { Notice } from "obsidian";
import { importa, type Convertita, type Vecchia } from "../cuore/importa";
import { testo, type Dati } from "../cuore/valori";
import { Conferma } from "../finestre/conferma";
import type Nucleo from "../main";

const COPIE = "_gdr/prima-dell-importazione";
const genitore = (path: string) => path.split("/").slice(0, -1).join("/");

export class Importazione {
  constructor(private p: Nucleo) {}

  async chiedi() {
    const vecchie = await this.trova();
    if (!vecchie.length) {
      new Notice("Non trovo note del vault precedente. Copia la sua cartella Mondi in questo vault e riprova.");
      return;
    }
    const prova = importa(vecchie, this.p.config.modello, this.mondo);
    const perche = [...new Set(prova.saltate.map((s) => s.perche))].join("; ");
    const saltate = prova.saltate.length ? `, ${prova.saltate.length} lasciate come sono (${perche})` : "";
    const righe = [
      `${prova.note.length} note da convertire${saltate}.`,
      `Una copia di ogni originale resta in ${COPIE}. Niente viene svelato ai giocatori.`,
    ];
    if (prova.profondo && !this.p.dati.pacchetti.includes("profondo"))
      righe.push("Ci sono popoli, culture o divinità: accendo il pacchetto Worldbuilding profondo.");
    const vai = () => void this.esegui(vecchie, prova.profondo);
    new Conferma(this.p.app, "Importa il mondo precedente", righe, "Importa", vai).open();
  }
  /** Il mondo che c'è già: quello importato non ne fa un secondo. */
  private get mondo() {
    const n = this.p.indice.mondo();
    return n && !testo(n.fm.categoria) ? n.nome : "";
  }
  /** Le note con una `categoria`, com'erano nel vault precedente. */
  private async trova(): Promise<Vecchia[]> {
    const { vault, metadataCache } = this.p.app;
    const out: Vecchia[] = [];
    for (const f of vault.getMarkdownFiles()) {
      const fm = metadataCache.getFileCache(f)?.frontmatter as Dati | undefined;
      if (!fm || !testo(fm.categoria)) continue;
      const corpo = (await vault.read(f)).replace(/^---\n[\s\S]*?\n---\n/, "");
      // Il `tipo` non basta a dire che è già nostra: c'era anche prima, con altri nomi e qualcuno uguale.
      if (/^```gdr-/m.test(corpo)) continue;
      out.push({ path: f.path, nome: f.basename, fm, corpo });
    }
    return out;
  }

  private async esegui(vecchie: Vecchia[], profondo: boolean) {
    const { dati } = this.p;
    if (profondo && !dati.pacchetti.includes("profondo")) {
      dati.pacchetti.push("profondo");
      await this.p.salva();
      await this.p.config.carica();
    }
    const esito = importa(vecchie, this.p.config.modello, this.mondo);
    const guai: string[] = [];
    for (const n of esito.note) {
      try {
        await this.scrivi(n);
      } catch (x) {
        guai.push(`${n.a}: ${(x as Error).message}`);
      }
    }
    if (esito.mondo && !dati.mondo) {
      dati.mondo = esito.mondo;
      await this.p.salva();
    }
    if (guai.length) console.error("GDR: note non importate", guai);
    const male = guai.length ? ` ${guai.length} non ce l'hanno fatta: sono rimaste com'erano.` : "";
    new Notice(`Importate ${esito.note.length - guai.length} note.${male}`, 8000);
    await this.p.apriHome();
  }
  /** Scrive una nota convertita. Non ne copre mai un'altra, e dell'originale tiene una copia. */
  private async scrivi(n: Convertita) {
    const { vault } = this.p.app;
    const { note } = this.p;
    await note.cartella(genitore(n.a));
    const occupato = n.a !== n.da && vault.getAbstractFileByPath(n.a) !== null;
    const originale = n.da ? note.file(n.da) : null;
    if (!originale) {
      if (!occupato) await vault.create(n.a, n.testo);
      return;
    }
    const copia = `${COPIE}/${n.da}.txt`;
    await note.cartella(genitore(copia));
    if (!(await vault.adapter.exists(copia))) await vault.adapter.write(copia, await vault.read(originale));
    await vault.modify(originale, n.testo);
    const a = occupato ? n.a.replace(/\.md$/, " (importata).md") : n.a;
    if (a !== n.da) await vault.rename(originale, a);
  }
}
