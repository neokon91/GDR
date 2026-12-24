// EREDITÀ: quello che una nota ha per il posto e la gente da cui viene. Non si copia: si legge dalla nota che lo dice.
import { leggibile } from "../cuore/modello";
import type Nucleo from "../main";
import type { Nota } from "./indice";

export type Dono = { nota: Nota; via: Nota | null; righe: { etichetta: string; testo: string }[] };
/** Di chi si raccoglie che cosa. Un tipo che non c'è, perché il suo pacchetto è spento, si salta. */
const DA: Record<string, string[]> = {
  cultura: ["usanza", "tabu", "nomi", "valori"],
  popolo: ["aspetto", "dote", "nomi"],
  divinita: ["in_breve", "riti", "tabu"],
  legge: ["contenuto", "pena"],
};
const QUANTI = 4;

export class Eredita {
  constructor(private p: Nucleo) {}

  /** Le note che dicono com'è la vita da quelle parti, dalle più vicine: prima le sue, poi quelle del luogo in cui sta. */
  di(nota: Nota): Dono[] {
    const { indice, config } = this.p;
    const verso = (n: Nota, id: string, inversa = false) =>
      indice
        .legami(n)
        .flatMap((l) => (l.relazione.id === id && l.inversa === inversa && !l.finito && l.altra ? [l.altra] : []));
    const visti = new Map<Nota, Nota | null>();
    const raccogli = (n: Nota, via: Nota | null) => {
      const gente = verso(n, "appartiene_a");
      const tutti = [
        ...gente,
        // Un popolo ha a sua volta una cultura.
        ...gente.flatMap((x) => verso(x, "appartiene_a")),
        ...(n.tipo === "luogo" ? [...verso(n, "si_trova_in", true).filter((x) => x.tipo === "cultura")] : []),
        ...verso(n, "venera"),
        ...(n.tipo === "luogo" ? verso(n, "vale_in", true) : []),
      ];
      for (const x of tutti) if (x !== nota && DA[x.tipo] && !visti.has(x)) visti.set(x, via);
    };
    raccogli(nota, null);
    const luoghi = [...verso(nota, "si_trova_in"), ...verso(nota, "ha_sede_in")];
    const catena = config.modello.relazioni.find((r) => r.id === "si_trova_in");
    for (const l of luoghi) for (const x of [l, ...(catena ? indice.catena(l, catena) : [])]) raccogli(x, x);
    return [...visti]
      .map(([n, via]) => ({
        nota: n,
        via,
        righe: (DA[n.tipo] ?? []).flatMap((k) => {
          const c = config.tipo(n.tipo)?.campi.find((c) => c.chiave === k),
            detto = c ? leggibile(c, n.fm[k]) : "";
          return c && detto ? [{ etichetta: c.etichetta, testo: detto }] : [];
        }),
      }))
      .filter((d) => d.righe.length)
      .slice(0, QUANTI);
  }
}
