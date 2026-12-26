// REGOLE AGGIUNTIVE: quali valgono a questo tavolo, e dove si segnano. Stanno dove sta la cassa: nella campagna che si gioca,
// o nella nota del mondo se di campagne non ce ne sono.
import { segna, type Aggiunta, type Traccia } from "../cuore/aggiunte";
import { lista, testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "./indice";

export class Aggiunte {
  constructor(private p: Nucleo) {}

  accese(): Aggiunta[] {
    const ids = lista(this.p.cassa.dove()?.fm.aggiunte).map(testo);
    return this.p.config.aggiunte.filter((a) => ids.includes(a.id));
  }
  async accendi(id: string, si: boolean) {
    // Chi non ha ancora descritto il mondo non ha la sua nota: nasce adesso.
    const f = this.p.cassa.dove()?.file ?? (await this.p.notaMondo());
    if (!f) return;
    await this.p.note.cambiaFm(f, (fm) => {
      const poi = lista(fm.aggiunte)
        .map(testo)
        .filter((x) => x && x !== id);
      if (si) poi.push(id);
      if (poi.length) fm.aggiunte = poi;
      else delete fm.aggiunte;
    });
  }
  tracce(del: Traccia["del"]): Traccia[] {
    return this.accese().flatMap((a) => a.tracce.filter((t) => t.del === del));
  }
  async segna(n: Nota, chiave: string, valore: number | null) {
    await this.p.note.cambiaFm(n.file, (fm) => segna(fm, chiave, valore));
  }
}
