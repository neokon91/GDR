// TABELLE: tirare su una nota-tabella, seguendo i rimandi alle altre.
import { Notice } from "obsidian";
import { aggiungiRiga, cambiaRiga, corpoBlocco } from "../cuore/blocchi";
import { tiraTabella, type EsitoTabella, type RigaTabella } from "../cuore/tabelle";
import type Nucleo from "../main";

export class Tabelle {
  /** L'ultimo esito di ogni tabella, solo in memoria. */
  esiti = new Map<string, EsitoTabella>();
  constructor(private p: Nucleo) {}

  /** Che cosa esce, senza mostrarlo da nessuna parte. */
  async pesca(path: string): Promise<string | null> {
    return (await this.uno(path))?.testo ?? null;
  }
  async tira(path: string) {
    const esito = await this.uno(path);
    if (!esito) {
      new Notice("Questa tabella è ancora vuota.");
      return;
    }
    this.esiti.set(path, esito);
    this.p.avvisa();
  }
  private async uno(path: string): Promise<EsitoTabella | null> {
    const corpi = new Map<string, string>();
    const questa = this.p.note.file(path);
    const file = new Set([...this.p.indice.diTipo("tabella").map((n) => n.file), ...(questa ? [questa] : [])]);
    for (const f of file) {
      const corpo = corpoBlocco(await this.p.app.vault.cachedRead(f), "tabella");
      if (corpo !== null) corpi.set(f.path, corpo);
    }
    const altra = (link: string) => corpi.get(this.p.note.risolvi(link, path)?.path ?? "") ?? null;
    return tiraTabella(corpi.get(path) ?? "", altra, Math.random, [], this.p.qui.dal) ?? null;
  }
  /** Corregge una voce; vuota, la toglie. */
  cambiaRiga(path: string, r: RigaTabella, nuova: string) {
    this.esiti.delete(path);
    return this.p.note.cambiaTesto(path, (t) => cambiaRiga(t, "tabella", r.riga, r.scritta, nuova));
  }
  aggiungiRiga(path: string, riga: string) {
    return this.p.note.cambiaTesto(path, (t) => aggiungiRiga(t, "tabella", riga));
  }
}
