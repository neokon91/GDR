// MISSIONI: quali si aprono l'una dall'altra, secondo com'è andata.
import { legate, sorti, unisciRami, type Ramo, type Sorte } from "../cuore/diramazioni";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "./indice";

export type Esito = "riesce" | "fallisce";
export class Missioni {
  constructor(private p: Nucleo) {}

  private rami(): Ramo[] {
    const { indice, qui } = this.p;
    return unisciRami(
      indice
        .tutte()
        .filter((n) => n.tipo === "missione")
        .flatMap((n) =>
          (["riesce", "fallisce"] as const).flatMap((esito) =>
            qui.verso(n, esito).map((x) => ({ a: n.file.path, b: x.file.path, esito })),
          ),
        ),
    );
  }
  private stato = (id: string): string => testo(this.p.indice.nota(id)?.fm.status);

  /** Queste missioni e tutte quelle legate a loro, coi rami e che cosa ne è di ognuna. */
  quadro(da: Nota[]): { note: Map<string, Nota>; rami: Ramo[]; sorti: Map<string, Sorte> } {
    const rami = this.rami(),
      ids = [
        ...legate(
          da.map((n) => n.file.path),
          rami,
        ),
      ],
      note = new Map(
        ids.flatMap((id) => {
          const n = this.p.indice.nota(id);
          return n ? [[id, n] as const] : [];
        }),
      ),
      suoi = rami.filter((r) => note.has(r.a) && note.has(r.b));
    return { note, rami: suoi, sorti: sorti(note.keys(), suoi, this.stato) };
  }
  sorte(n: Nota): Sorte {
    return this.quadro([n]).sorti.get(n.file.path) ?? "aperta";
  }
  /** Le missioni che si aprono da questa, adesso che è chiusa. */
  apre(n: Nota): Nota[] {
    const { note, rami, sorti: ss } = this.quadro([n]),
      riuscita = n.fm.status === "done";
    if (!riuscita && n.fm.status !== "failed") return [];
    return rami.flatMap((r) =>
      r.a === n.file.path && r.esito !== (riuscita ? "fallisce" : "riesce") && ss.get(r.b) !== "persa"
        ? [note.get(r.b)!]
        : [],
    );
  }
  /** Quella chiusa che ha aperto questa, e com'è andata. */
  apertaDa(n: Nota): Nota | null {
    return (
      [...this.p.qui.verso(n, "riesce", true), ...this.p.qui.verso(n, "fallisce", true)].find((x) =>
        this.apre(x).some((y) => y.file === n.file),
      ) ?? null
    );
  }
  /** Scrive il ramo. Una missione nuova entra nella stessa avventura e nella stessa campagna. */
  async dirama(da: Nota, esito: Esito, verso: Nota | string): Promise<void> {
    const { annulla, note, legami, config } = this.p,
      relazione = config.modello.relazioni.find((r) => r.id === esito);
    if (!relazione) return;
    await annulla.insieme(async () => {
      let altra = typeof verso === "string" ? null : verso;
      if (typeof verso === "string") {
        const { avventura, campagna } = da.fm,
          f = await note.crea("missione", verso, {
            ...(avventura ? { avventura } : {}),
            ...(campagna ? { campagna } : {}),
          });
        altra = f && { file: f, nome: f.basename, tipo: "missione", fm: {} };
      }
      if (altra && altra.file !== da.file) await legami.lega(da, altra, { relazione, inversa: false });
    });
  }
}
