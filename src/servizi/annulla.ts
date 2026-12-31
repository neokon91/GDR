/** @file Annullamento delle modifiche eseguite dalle schede, non coperte dalla cronologia dell'editor. */
import { Notice, type TFile } from "obsidian";
import { differenze, torna, type Differenza } from "../cuore/differenze";
import type { Dati } from "../cuore/valori";
import type Nucleo from "../main";

type Voce = { file: TFile; gruppo: number; quando: number } & (
  { campi: Differenza[] } | { prima: string; dopo: string }
);
const QUANTE = 50;
/** Intervallo entro cui più salvataggi dello stesso campo sono un'unica modifica. */
const STESSA = 8000;

export class Annulla {
  private voci: Voce[] = [];
  private gruppo = 0;
  private aperto = 0;
  constructor(private p: Nucleo) {}

  /** Raggruppa più scritture in un'unica operazione annullabile. */
  async insieme(fn: () => Promise<void>) {
    if (this.aperto) return fn();
    this.aperto = ++this.gruppo;
    try {
      await fn();
    } finally {
      this.aperto = 0;
    }
  }
  campi(file: TFile, prima: Dati, dopo: Dati) {
    const campi = differenze(prima, dopo),
      quando = Date.now(),
      ultima = this.voci.at(-1);
    if (!campi.length) return;
    const [una] = campi;
    if (
      ultima &&
      "campi" in ultima &&
      ultima.file === file &&
      quando - ultima.quando < STESSA &&
      campi.length === 1 &&
      ultima.campi.length === 1 &&
      ultima.campi[0]!.chiave === una!.chiave &&
      [una!.prima, una!.dopo].every((x) => typeof x === "string")
    ) {
      ultima.campi[0]!.dopo = una!.dopo;
      ultima.quando = quando;
      return;
    }
    this.metti({ file, campi, quando, gruppo: this.aperto || ++this.gruppo });
  }
  testo(file: TFile, prima: string, dopo: string) {
    if (prima !== dopo) this.metti({ file, prima, dopo, quando: Date.now(), gruppo: this.aperto || ++this.gruppo });
  }
  private metti(v: Voce) {
    this.voci = [...this.voci, v].slice(-QUANTE);
  }

  /** Indica se l'ultima modifica riguarda la nota. */
  di(path: string): boolean {
    return this.voci.at(-1)?.file.path === path;
  }
  /** Annulla l'ultima modifica. I valori cambiati in seguito restano invariati. */
  async ultima() {
    const ultima = this.voci.at(-1);
    if (!ultima) return void new Notice("Niente da annullare.");
    const sue = this.voci.filter((v) => v.gruppo === ultima.gruppo).reverse();
    this.voci = this.voci.filter((v) => v.gruppo !== ultima.gruppo);
    let saltate = 0,
      tutte = 0;
    for (const v of sue) {
      tutte += "campi" in v ? v.campi.length : 1;
      if (this.p.app.vault.getAbstractFileByPath(v.file.path) !== v.file) {
        saltate += "campi" in v ? v.campi.length : 1;
        continue;
      }
      if ("campi" in v) await this.p.note.aggiorna(v.file, (fm) => void (saltate += torna(fm, v.campi)));
      else
        await this.p.app.vault.process(v.file, (t) => {
          if (t === v.dopo) return v.prima;
          saltate++;
          return t;
        });
    }
    new Notice(
      saltate
        ? `${saltate < tutte ? "Annullato solo in parte" : "Non annullato"}: nel frattempo «${ultima.file.basename}» è stata modificata.`
        : `Annullata l'ultima modifica a «${ultima.file.basename}».`,
    );
  }
}
