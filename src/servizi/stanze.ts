// STANZE: l'elenco dentro la nota di un luogo, e il passaggio da voce dell'elenco a luogo vero.
import { Notice, type TFile } from "obsidian";
import { aggiungi, bloccoSano, corpoBlocco } from "../cuore/blocchi";
import { conStanzeScritte, notaDellaScena, nuove, stanzeDiAtlas } from "../cuore/pianta";
import { conStanze, stanze, type Stanza } from "../cuore/stanze";
import { lista, oggetto } from "../cuore/valori";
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
        d.createNode({
          ...(s.numero && { numero: s.numero }),
          nome: this.p.note.link(f, path),
          ...(s.pianta && { pianta: s.pianta }),
          ...(s.visitata && { visitata: true }),
        }),
      ),
    );
    await this.sullaMappa(path);
  }

  /** La nota che Atlas ha scritto con la scena generata, se la mappa di questo luogo è una di quelle. */
  private async diAtlas(path: string, scena?: TFile): Promise<TFile | null> {
    const n = this.p.indice.nota(path),
      mappa = scena ?? (n && this.p.note.risolvi(n.fm.mappa, path));
    if (mappa?.extension !== "atlasmap") return null;
    const dove = notaDellaScena(await this.p.app.vault.cachedRead(mappa));
    // Appena generata, la nota può comparire nel vault un attimo dopo la scena.
    for (let i = 0; dove && scena && i < 30 && !this.p.note.file(dove); i++)
      await new Promise((ok) => window.setTimeout(ok, 100));
    return dove ? this.p.note.file(dove) : null;
  }
  /** Quante stanze ha la mappa che nell'elenco non ci sono. */
  async daPrendere(path: string): Promise<number> {
    const f = this.p.note.file(path),
      sua = await this.diAtlas(path);
    if (!f || !sua) return 0;
    const { vault } = this.p.app;
    return nuove(stanzeDiAtlas(await vault.cachedRead(sua)), stanze(bloccoSano(await vault.cachedRead(f), "stanze")))
      .length;
  }
  /** Le stanze disegnate da Atlas entrano nell'elenco, dopo quelle che ci sono già. Torna quante. */
  async prendi(path: string, scena?: TFile): Promise<number> {
    const f = this.p.note.file(path),
      sua = await this.diAtlas(path, scena);
    if (!f || !sua) return 0;
    const { vault } = this.p.app;
    await this.elenca(path);
    const mancano = nuove(stanzeDiAtlas(await vault.read(sua)), stanze(bloccoSano(await vault.read(f), "stanze")));
    await this.p.note.cambiaBlocco(path, "stanze", (d) => {
      for (const x of mancano) aggiungi(d, "stanze", x);
    });
    return mancano.length;
  }
  /** Una stanza già scritta prende il posto di quella vuota che sulla mappa ha questo numero. */
  async numera(path: string, s: Stanza, vuota: Stanza) {
    await this.p.note.cambiaBlocco(path, "stanze", (d) => {
      const sua = lista(oggetto(d.toJS()).stanze)[s.i];
      d.setIn(
        ["stanze", vuota.i],
        d.createNode({
          numero: vuota.numero,
          ...(sua && typeof sua === "object" ? sua : { nome: s.nome }),
          ...(vuota.pianta && { pianta: vuota.pianta }),
        }),
      );
      d.deleteIn(["stanze", s.i]);
    });
    await this.sullaMappa(path);
  }
  /** Quello che si è scritto delle stanze si legge anche dai segnaposti della mappa. */
  async sullaMappa(path: string) {
    const f = this.p.note.file(path),
      sua = await this.diAtlas(path);
    if (!f || !sua) return;
    const { vault } = this.p.app,
      tutte = stanze(bloccoSano(await vault.read(f), "stanze")).filter((s) => s.numero),
      ora = await vault.read(sua),
      nuova = conStanzeScritte(ora, tutte);
    if (tutte.length && nuova !== ora) await vault.process(sua, (t) => conStanzeScritte(t, tutte));
  }

  /** Atlas ha finito il dungeon chiesto da questa nota: la mappa è sua, e le stanze anche. */
  async arrivata(path: string, scena: TFile) {
    const f = this.p.note.file(path);
    if (!f) return;
    let quante = 0;
    await this.p.annulla.insieme(async () => {
      await this.p.note.cambiaFm(f, (fm) => void (fm.mappa = `[[${scena.path}]]`));
      quante = await this.prendi(path, scena);
    });
    new Notice(
      `La mappa è collegata a «${f.basename}»${quante ? `, con le sue ${quante} stanze: scrivi lì che cosa contengono, e lo leggi anche dai segnaposti` : ""}.`,
      9000,
    );
  }
}
