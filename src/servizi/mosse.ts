/** @file Proposta delle mosse delle fazioni e applicazione di quelle confermate. */
import { aggiungi } from "../cuore/blocchi";
import { leggiRighe, ricorda, scriviRiga } from "../cuore/meccaniche";
import { mosse, muovi, racconta, scegliMossa, TOTALI, type Mossa } from "../cuore/mosse";
import { lista, numero, testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "./indice";

export type Proposta = { path: string; mossa: Mossa };
/** Di quelle lontane dal gruppo se ne muove qualcuna: tutte insieme non si seguono. */
const LONTANE = 3;

export class Mosse {
  constructor(private p: Nucleo) {}

  /** Una mossa per questa fazione, diversa da quella appena vista. */
  una(n: Nota, tranne = ""): Mossa | null {
    const { indice } = this.p,
      asse = (k: string) => numero(n.fm[k]) ?? 3,
      viste = new Set<string>();
    const rivali = indice.legami(n).flatMap((l) => {
      const x = l.altra;
      if (!x || l.finito || x.tipo !== "fazione" || l.relazione.tono !== "ostile" || viste.has(x.file.path)) return [];
      viste.add(x.file.path);
      return [{ id: x.file.path, nome: x.nome, progetti: leggiRighe(x.fm.progetti, TOTALI) }];
    });
    return scegliMossa(
      mosse({
        progetti: leggiRighe(n.fm.progetti, TOTALI),
        debole: n.fm.tenuta === "debole",
        durezza: asse("durezza"),
        unita: asse("unita"),
        influenza: asse("influenza"),
        metodi: lista(n.fm.metodi).map(testo).filter(Boolean),
        rivali,
      }),
      Math.random(),
      tranne,
    );
  }
  proponi(vicine: Nota[], lontane: Nota[]): Proposta[] {
    const caso = lontane
      .map((n) => ({ n, k: Math.random() }))
      .sort((a, b) => a.k - b.k)
      .slice(0, LONTANE)
      .map((x) => x.n);
    return [...vicine, ...caso].flatMap((n) => {
      const mossa = this.una(n);
      return mossa ? [{ path: n.file.path, mossa }] : [];
    });
  }
  /** Scrive nelle note le mosse confermate, e una riga per ognuna negli appunti della sessione. Si annulla tutto insieme. */
  async conferma(quali: Proposta[], sessione: string, titolo: string): Promise<void> {
    const righe: string[] = [],
      quando = this.p.tempo.adesso();
    await this.p.annulla.insieme(async () => {
      for (const { path, mossa: m } of quali) {
        const n = this.p.indice.nota(path);
        if (!n) continue;
        const bersaglio = m.chi ? this.p.indice.nota(m.chi) : n;
        if (!bersaglio) continue;
        let detto = m.testo;
        await this.p.note.cambiaFm(bersaglio.file, (fm) => {
          if (m.che === "consolida") {
            fm.tenuta = "salda";
            return;
          }
          fm.progetti = leggiRighe(fm.progetti, TOTALI).map((r) => {
            if (r.testo !== m.obiettivo || r.fatta) return scriviRiga(r);
            const dopo = muovi(r, m.passi);
            detto = racconta(m, r);
            if (dopo.fatta) ricorda(fm, quando, `obiettivo raggiunto, ${r.testo}`);
            else if (m.chi) ricorda(fm, quando, `${r.testo}, ostacolato da [[${n.nome}]]`);
            return scriviRiga(dopo);
          });
        });
        righe.push(`[[${n.nome}]]: ${detto}.`);
      }
      if (righe.length)
        await this.p.note.cambiaBlocco(sessione, "sessione", (d) =>
          aggiungi(d, "note", [titolo, ...righe].filter(Boolean).join("\n\n")),
        );
    });
  }
}
