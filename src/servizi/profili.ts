// PROFILI: i tag delle etichette, uno per ogni nome che gli assi di una nota si sono guadagnati. Servono alla ricerca, al
// grafo e alle tabelle di Obsidian. Il ramo `profilo/` è del plugin; gli altri tag sono di chi scrive.
import type { TFile } from "obsidian";
import { conTag, etichette, type Etichetta } from "../cuore/profilo";
import { cheCose, riguarda } from "../cuore/modello";
import { numero } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "./indice";

/** Si aspetta che chi scrive abbia finito: le proprietà cambiano una alla volta. */
const FERMO = 1500;

export class Profili {
  private attese = new Map<string, number>();
  constructor(private p: Nucleo) {}

  di(n: Nota): Etichetta[] {
    const t = this.p.config.tipo(n.tipo);
    return t ? etichette(t, n.fm) : [];
  }
  /** Le note da cui questa prende il tono: la gente a cui appartiene, il luogo in cui sta, chi la comprende. */
  attorno(n: Nota): Nota[] {
    return (["appartiene_a", "fa_parte_di", "si_trova_in", "ha_sede_in"] as const).flatMap((id) =>
      this.p.qui.verso(n, id),
    );
  }
  /** Un profilo per ognuna, attorno a quello di chi le sta vicino. I valori già scelti restano. */
  genera(note: Nota[]) {
    return this.p.annulla.insieme(async () => {
      for (const n of note) {
        const tipo = this.p.config.tipo(n.tipo);
        if (!tipo) continue;
        const che = cheCose(tipo.campi, n.fm),
          vuoti = tipo.campi.filter((c) => c.asse && riguarda(c, che) && numero(n.fm[c.chiave]) === undefined);
        const nuovo = this.p.qui.profilo(
          vuoti.map((c) => c.chiave),
          this.attorno(n),
        );
        await this.p.note.cambiaFm(n.file, (fm) => void Object.assign(fm, nuovo));
      }
    });
  }
  segui(f: TFile) {
    window.clearTimeout(this.attese.get(f.path));
    this.attese.set(
      f.path,
      window.setTimeout(() => {
        this.attese.delete(f.path);
        void this.segna(f);
      }, FERMO),
    );
  }
  ferma() {
    for (const t of this.attese.values()) window.clearTimeout(t);
  }
  /** Tutte le note, quando si accendono o si spengono i tag. */
  async tutte(): Promise<number> {
    let n = 0;
    for (const { file } of this.p.indice.tutte()) if (await this.segna(file)) n++;
    return n;
  }
  private async segna(f: TFile): Promise<boolean> {
    const nota = this.p.indice.nota(f.path);
    if (!nota) return false;
    const nomi = this.p.dati.tagProfilo ? this.di(nota).map((e) => e.nome) : [];
    if (!conTag(nota.fm.tags, nomi)) return false;
    await this.p.note.aggiorna(f, (fm) => {
      const nuovi = conTag(fm.tags, nomi);
      if (nuovi?.length) fm.tags = nuovi;
      else if (nuovi) delete fm.tags;
    });
    return true;
  }
}
