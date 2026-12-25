// La cassa del gruppo sta nella campagna che si gioca; finché ce n'è una sola, nella nota del mondo.
import { leggiMovimento, saldo, scriviMovimento, type Movimento, type Somma } from "../cuore/cassa";
import { lista, oggetto, testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "./indice";

export class Cassa {
  constructor(private p: Nucleo) {}

  dove(): Nota | null {
    return this.p.campagne.attiva() ?? this.p.indice.mondo();
  }
  righe(): string[] {
    return lista(this.dove()?.fm.cassa).map(testo);
  }
  resta(): Somma[] {
    return saldo(this.righe(), oggetto(this.p.config.modulo?.regole.monete));
  }
  async segna(m: Movimento) {
    // Chi non ha ancora descritto il mondo non ha la sua nota: nasce adesso.
    const f = this.dove()?.file ?? (await this.p.notaMondo());
    if (f) await this.p.note.cambiaFm(f, (fm) => void (fm.cassa = [...lista(fm.cassa), scriviMovimento(m)]));
  }
  async togli(riga: string) {
    const n = this.dove();
    if (!n) return;
    await this.p.note.cambiaFm(n.file, (fm) => {
      const righe = lista(fm.cassa),
        i = righe.map(testo).lastIndexOf(riga);
      if (i >= 0) righe.splice(i, 1);
      if (righe.length) fm.cassa = righe;
      else delete fm.cassa;
    });
  }
  /** La riga che porta qui questa somma da questa nota, se c'è già. */
  da(nota: Nota, s: Somma): string | undefined {
    return this.righe().find((r) => {
      const m = leggiMovimento(r);
      const link = /\[\[[^\]]+\]\]/.exec(r)?.[0];
      return (
        m?.quante === s.quante &&
        m.che === s.che &&
        !!link &&
        this.p.note.risolvi(link, this.dove()!.file.path) === nota.file
      );
    });
  }
  /** «bottino ([[Alla cala]])» */
  motivo(che: string, nota: Nota): string {
    return `${che} (${this.p.note.link(nota.file, this.dove()?.file.path ?? "")})`;
  }
}
