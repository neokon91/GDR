// EQUIPAGGIAMENTO: gli oggetti che un personaggio possiede sono note sue, e valgono come le voci del catalogo.
import type { Voce } from "../cuore/catalogo";
import { caCon } from "../cuore/progressione";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "./indice";

/** Le armature che possiede. Il nome è il link: se la nota cambia nome, quella indossata la segue. */
export function armatureSue(p: Nucleo, n: Nota): Voce[] {
  return p.qui.verso(n, "possiede").flatMap((o): Voce[] => {
    const ca = testo(p.qui.numeri(o).ca);
    if (o.tipo !== "oggetto" || caCon(ca, 0) === null) return [];
    return [
      {
        ...{ id: o.file.path, nome: p.note.link(o.file, n.file.path), genere: "Equipaggiamento", tipo: "oggetto" },
        ...{ riga: "", campi: { genere: "protezione" }, gioco: { ca }, testo: "", raccolta: null as never },
      },
    ];
  });
}
