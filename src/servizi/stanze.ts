// STANZE: l'elenco dentro la nota di un luogo, e il passaggio da voce dell'elenco a luogo vero.
import { corpoBlocco } from "../cuore/blocchi";
import { conStanze, type Stanza } from "../cuore/stanze";
import type Nucleo from "../main";

export class Stanze {
  constructor(private p: Nucleo) {}

  /** Se la nota ha già il suo elenco. */
  async elencate(path: string): Promise<boolean> {
    const f = this.p.note.file(path);
    return !f || corpoBlocco(await this.p.app.vault.cachedRead(f), "stanze") !== null;
  }
  elenca(path: string) {
    return this.p.note.cambiaTesto(path, conStanze);
  }
  /** La stanza diventa una nota, dentro il luogo in cui sta. Nell'elenco resta il link: un dato in un posto solo. */
  async promuovi(path: string, s: Stanza) {
    const qui = this.p.note.file(path);
    const tipo = this.p.indice.nota(path)?.tipo;
    if (!qui || !tipo) return;
    const gia = new Set(this.p.indice.tutte().map((n) => n.nome.toLowerCase()));
    // «Cripta» ce n'è più d'una nel mondo: quella che arriva dopo porta il nome del suo luogo.
    const nome = gia.has(s.nome.toLowerCase()) ? `${s.nome} (${qui.basename})` : s.nome;
    if (gia.has(nome.toLowerCase())) return;
    const f = await this.p.note.crea(tipo, nome, {
      genere: "stanza",
      si_trova_in: [this.p.note.link(qui, path)],
      atmosfera: s.vista,
      verita: s.nasconde,
      ...(s.bottino && { bottino: s.bottino }),
    });
    if (!f) return;
    await this.p.note.cambiaBlocco(path, "stanze", (d) =>
      d.setIn(
        ["stanze", s.i],
        d.createNode({ nome: this.p.note.link(f, path), ...(s.visitata && { visitata: true }) }),
      ),
    );
  }
}
