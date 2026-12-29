// TABELLE: tirare su una nota-tabella, seguendo i rimandi alle altre.
import { Notice } from "obsidian";
import { aggiungiRiga, cambiaRiga, corpoBlocco } from "../cuore/blocchi";
import { tiraTabella, type Corpo, type EsitoTabella, type RigaTabella } from "../cuore/tabelle";
import { testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";

export class Tabelle {
  /** L'ultimo esito di ogni tabella, solo in memoria. */
  esiti = new Map<string, EsitoTabella>();
  constructor(private p: Nucleo) {}

  /** Che cosa esce, senza mostrarlo da nessuna parte. */
  async pesca(path: string, profilo: Dati = {}): Promise<string | null> {
    return (await this.lancio(path, profilo))?.()?.testo ?? null;
  }
  async tira(path: string) {
    const esito = (await this.lancio(path))?.();
    if (!esito) {
      new Notice("Questa tabella è ancora vuota.");
      return;
    }
    this.esiti.set(path, esito);
    this.p.avvisa();
  }
  /** Più risultati, ognuno diverso: tre incontri per la serata, cinque oggetti in un baule. */
  async alcuni(path: string, quanti: number): Promise<string[]> {
    const uno = await this.lancio(path),
      out = new Set<string>();
    for (let i = 0; i < quanti * 8 && out.size < quanti; i++) {
      const x = uno()?.testo;
      if (x) out.add(x);
    }
    return [...out];
  }
  /** Legge la tabella e quelle che può citare, e torna di che cosa tirarla quante volte serve. */
  private async lancio(path: string, profilo: Dati = {}): Promise<() => EsitoTabella | null> {
    const corpi = new Map<string, Corpo>();
    const questa = this.p.note.file(path);
    const file = new Set([...this.p.indice.diTipo("tabella").map((n) => n.file), ...(questa ? [questa] : [])]);
    for (const f of file) {
      const corpo = corpoBlocco(await this.p.app.vault.cachedRead(f), "tabella");
      if (corpo !== null) corpi.set(f.path, { corpo, dado: testo(this.p.indice.nota(f.path)?.fm.dado) });
    }
    const altra = (link: string) => corpi.get(this.p.note.risolvi(link, path)?.path ?? "") ?? null;
    const questaQui = corpi.get(path) ?? { corpo: "" };
    return () => tiraTabella(questaQui, { altra, dal: this.p.qui.dal, profilo });
  }
  /** Corregge una voce; vuota, la toglie. */
  cambiaRiga(path: string, r: RigaTabella, nuova: string) {
    this.esiti.delete(path);
    return this.p.note.cambiaTesto(path, (t) => cambiaRiga(t, "tabella", r.riga, r.scritta, nuova));
  }
  aggiungi(path: string, righe: string[]) {
    return this.p.note.cambiaTesto(path, (t) => righe.reduce((x, r) => aggiungiRiga(x, "tabella", r), t));
  }
}
