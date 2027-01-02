/** @file Tag `profilo/…` ricavati dalle etichette. Gli altri tag non vengono modificati. */
import type { TFile } from "obsidian";
import { cheCose, riguarda } from "../cuore/modello";
import { conTag, etichette, type Etichetta } from "../cuore/profilo";
import { numero } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "./indice";

/** Aggiornamento differito al termine delle modifiche. */
const FERMO = 1500;

export class Profili {
  private attese = new Map<string, number>();
  constructor(private p: Nucleo) {}

  di(n: Nota): Etichetta[] {
    const t = this.p.config.tipo(n.tipo);
    return t ? etichette(t, n.fm) : [];
  }
  /** Note di riferimento per il profilo: popolazione, luogo e gruppo di appartenenza. */
  attorno(n: Nota): Nota[] {
    return (["appartiene_a", "fa_parte_di", "si_trova_in", "ha_sede_in"] as const).flatMap((id) =>
      this.p.qui.verso(n, id),
    );
  }
  /** Genera un profilo per ogni nota, coerente con quelle vicine. I valori esistenti sono conservati. */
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
  /** Aggiorna tutte le note quando l'opzione dei tag cambia. */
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
