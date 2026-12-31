// ATLAS VTT: il tavolo. Mappe, token, nebbia, suoni e finestra dei giocatori li fa lui; qui c'è solo il ponte.
// Si usa la sua API pubblica (`plugin.api`), mai il suo interno. Finché la versione maggiore è 0 può cambiare:
// ogni pezzo si controlla prima di usarlo, e senza Atlas (sul telefono non c'è) tutto il resto funziona.
import { Notice, TFile, type App } from "obsidian";
import { ricorda } from "../cuore/segnalazione";
import CREATURA from "../../dati/atlas/Creatura 5.5e.atlastemplate";
import CAIRN from "../../dati/atlas/Creatura Cairn.atlastemplate";
import { render } from "preact";
import { piano, type Voce } from "../cuore/catalogo";
import {
  aEsagoni,
  conNebbia,
  conSegnaposti,
  inScala,
  iconaDi,
  leggiSegnaposti,
  type Posato,
} from "../cuore/segnaposti";
import { FinestraSegnaposti } from "../finestre/segnaposti";
import { notaDellaScena } from "../cuore/pianta";
import { modelloAtlas } from "../cuore/gioco";
import { nomeStatblock, scriviStatblock } from "../cuore/statblock";
import { impronta } from "../cuore/impronta";
import { eImmagine } from "../cuore/modello";
import { contaQuanti, incontro, type Combattente, type TokenAtlas } from "../cuore/scontro";
import { conGioco, leggiScena, type Pedina } from "../cuore/scena";
import { testo, type Dati } from "../cuore/valori";
import { suFoglio } from "./figure";
import type Nucleo from "../main";
import type { Nota } from "./indice";

type Token = TokenAtlas;
/** Lo statblock di Atlas disegnato dentro un nostro riquadro. */
export type StatblockAtlas = { update(cosa: CosaDisegna): void; destroy(): void };
type CosaDisegna = {
  templateId: string;
  values: Dati;
  art: { src: string | null; onChoose: () => void };
  onChange: (values: Dati) => void;
};
/** Un token sulla mappa. `assetId` è quello della libreria da cui viene, da Atlas 0.25. */
type SullaMappa = { id: string; name: string; assetId?: string };
type VoceMenu = { title: string; icon?: string; onClick(token: SullaMappa): void };
type Raccolta = { id: string; name: string; systemId?: string | null };
/** Lo strato che Atlas mette sopra una sua mappa per i pannelli degli altri plugin. */
type Strato = { el: HTMLElement; onGone(f: () => void): () => void };
/** La parte dell'API che usiamo. */
type Api = {
  /** Quello che offre adesso; `apiVersion` resta 0.3 per i plugin più vecchi. */
  currentApi?: { major: number; minor: number };
  collections: { list(): readonly Raccolta[]; defaultId(): string | null };
  tokens?: {
    cellSize?(): number | null;
    list(): readonly SullaMappa[];
    addMenuItem?(voce: VoceMenu): () => void;
    onChange(f: () => void): () => void;
  };
  statblocks?: { sheet(el: HTMLElement, cosa: CosaDisegna): StatblockAtlas };
  views?: { overlayHost(): Promise<Strato | null> };
  libraryTokens: {
    list(collezione: string): Promise<readonly Token[]>;
    create(t: {
      collectionId: string;
      name: string;
      image: ArrayBuffer;
      statblockPath?: string;
      playerCharacter?: boolean;
    }): Promise<{ id: string }>;
    update?(
      id: string,
      cambia: { name?: string; image?: ArrayBuffer; playerCharacter?: boolean },
    ): Promise<{ id: string } | null>;
  };
  libraryMaps: {
    create(m: {
      collectionId: string;
      name: string;
      image: ArrayBuffer;
      createScene: boolean;
    }): Promise<{ scenePath?: string }>;
  };
  assetManager: { open(scheda?: string, mostra?: { ids?: string[] }): void };
  playerView: {
    showImage(png: ArrayBuffer, nome: string): Promise<boolean>;
    handoutShown?(): boolean;
    onHandoutChange?(f: () => void): () => void;
    takeBackHandout?(): void;
  };
  dice: { roll(formula: string, opzioni?: { label?: string; abilityName?: string }): boolean };
};
const MODELLI = { "Creatura 5.5e.atlastemplate": CREATURA, "Creatura Cairn.atlastemplate": CAIRN };
const CARTELLA = "atlas-vtt/statblock-templates";
const RACCOLTE = "atlas-vtt/collections";
const INDICE = "atlas-vtt/.atlas-data/assets-metadata.json";
const VISTA_MAPPA = "atlas-vtt";
const VISTA_GENERATORE = "atlas-dungeon-generator";
const GENERA = "atlas-vtt:generate-dungeon";
const LATO = 512;

const chiEra = (nota: Nota) => ({ nome: nota.nome, nota });

export class Atlas {
  /** Chi disegna il pannello del master sopra Atlas: una vista, che questo servizio non conosce. */
  disegna: ((el: HTMLElement, path: string, chiudi: () => void) => void) | null = null;
  constructor(private p: Nucleo) {}

  /** L'API, se Atlas è acceso e ha quello che serve. */
  get api(): Api | null {
    const plugin = (this.p.app as unknown as { plugins?: { plugins?: Record<string, { api?: Api }> } }).plugins
      ?.plugins;
    const api = plugin?.["atlas-vtt"]?.api;
    return api?.libraryTokens && api.libraryMaps && api.playerView && api.assetManager && api.dice ? api : null;
  }

  /** Le raccolte di Atlas; nessuna finché non le ha lette. */
  raccolte(): readonly Raccolta[] {
    return this.api?.collections.list() ?? [];
  }

  /** I modelli italiani di statblock, dove Atlas li cerca. Uno già presente è dell'utente: non si tocca. */
  async preparaModelli() {
    if (!this.p.acceso("atlas-vtt")) return;
    const { adapter } = this.p.app.vault;
    let nuovi = false;
    const ricavati = this.p.config.moduli
      .filter((m) => m.statblockRicavato)
      .map((m) => [nomeStatblock(m), scriviStatblock(m)]);
    for (const [nome, json] of [...Object.entries(MODELLI), ...ricavati] as [string, string][]) {
      const path = `${CARTELLA}/${nome}`,
        ora = (await adapter.exists(path)) ? await adapter.read(path) : null,
        nostro = impronta(json);
      if (ora !== null && ora !== json) {
        // Diverso da quello di adesso: se è uno dei nostri di prima si aggiorna, se l'ha cambiato qualcuno è suo.
        if (this.p.dati.modelli[nome] !== impronta(ora)) continue;
      }
      if (ora !== json) {
        await this.p.note.cartella(CARTELLA);
        await adapter.write(path, json);
      }
      if (this.p.dati.modelli[nome] !== nostro) {
        this.p.dati.modelli = { ...this.p.dati.modelli, [nome]: nostro };
        nuovi = true;
      }
    }
    if (nuovi) await this.p.salva();
  }

  /** Una volta per raccolta: chi poi in Atlas sceglie altro, o niente, non se lo ritrova cambiato. */
  private async preparaRaccolta(id: string) {
    const m = this.p.config.modulo,
      { sistemate } = this.p.dati;
    if (!m || sistemate.includes(id)) return;
    const { adapter } = this.p.app.vault,
      path = `${RACCOLTE}/${id}/collection.json`;
    if (!(await adapter.exists(path))) return;
    const nuova = conGioco(await adapter.read(path), m.atlas);
    if (nuova) {
      await adapter.write(path, nuova);
      new Notice(`Atlas è configurato per ${m.nome}: le condizioni sono nel menu contestuale dei token.`, 8000);
      // Atlas si accorge del file da sé, in un momento: la mappa che sta per nascere deve trovarlo già letto.
      for (let i = 0; i < 20 && !this.raccolte().find((r) => r.id === id)?.systemId; i++)
        await new Promise((ok) => window.setTimeout(ok, 100));
    }
    this.p.dati.sistemate = [...sistemate, id];
    await this.p.salva();
  }

  /** Il nome dello statblock segue quello della nota, finché nessuno gliene dà uno suo. */
  async rinominata(f: TFile, prima: string) {
    // Il suo incontro porta il nome di prima: si rifà la prossima volta che lo scontro va in Atlas.
    const incontroVecchio = `${idIncontro(prima)}.json`;
    for (const r of this.raccolte()) {
      const dove = `${RACCOLTE}/${r.id}/encounters/${incontroVecchio}`;
      if (await this.p.app.vault.adapter.exists(dove)) await this.p.app.vault.adapter.remove(dove);
    }
    const vecchio = prima.split("/").pop()!.replace(/\.md$/, "");
    const fm = this.p.app.metadataCache.getFileCache(f)?.frontmatter;
    if (!fm?.statblock || fm.name !== vecchio || vecchio === f.basename) return;
    await this.p.note.aggiorna(f, (x) => {
      x.name = f.basename;
    });
  }

  /** I token di queste note: chi ne ha già uno lo tiene, agli altri si fa dal ritratto (o dalle iniziali). */
  async token(note: Nota[]) {
    await this.con((api, collezione) => this.porta(api, collezione, note.map(chiEra)));
  }
  /** Il gruppo dei giocanti. Di più pedine scelte Atlas posa solo la prima; di un incontro le posa tutte, in un clic. */
  async gruppo(note: Nota[]) {
    await this.con(async (api, collezione) => {
      const chi = note.map(chiEra),
        ids = await this.prepara(api, collezione, chi);
      const tutti = await api.libraryTokens.list(collezione);
      const pedine = ids.flatMap((id) => tutti.find((t) => t.id === id) ?? []).map((token) => ({ token, quanti: 1 }));
      const campagna = this.p.campagne.attiva();
      const nome = campagna ? `Gruppo di ${campagna.nome}` : "Il gruppo";
      const id = await this.scriviIncontro(collezione, `gruppo:${campagna?.file.path ?? ""}`, nome, pedine);
      api.assetManager.open(id ? "encounters" : "tokens", { ids: id ? [id] : ids });
    });
  }
  /** Se in Atlas c'è già il suo token, gli dà il nome e il ritratto di adesso: le mappe che lo usano si aggiornano da sole. */
  async aggiornaToken(nota: Nota) {
    await this.con(async (api, collezione) => {
      const suo = (await api.libraryTokens.list(collezione)).find((t) => t.statblockPath === nota.file.path);
      const ritratto = this.p.note.risolvi(nota.fm.immagine || nota.fm.image, nota.file.path);
      if (!suo || !api.libraryTokens.update) return this.porta(api, collezione, [{ nome: nota.nome, nota }]);
      const image = ritratto && (await figura(this.p.app, ritratto, nota.nome));
      await api.libraryTokens.update(suo.id, { name: nota.nome, ...(image && { image }) });
      api.assetManager.open("tokens", { ids: [suo.id] });
    });
  }
  /**
   * Uno scontro diventa un incontro di Atlas, con una pedina per ogni partecipante: lì si posano tutte insieme. Chi
   * viene dal catalogo diventa prima una nota: in Atlas uno statblock è una nota.
   */
  async scontro(path: string, cc: Combattente[], scelta: TFile | null = null) {
    const trovata = scelta ? { mappa: scelta, di: this.p.note.file(path) } : this.mappaDi(path);
    const mappa = trovata?.mappa;
    if (!mappa) {
      const f = this.p.note.file(path),
        aperta = this.mappaAperta();
      if (!f) return;
      if (!aperta) {
        this.p.note.scegliMappa(f, (m) => void this.scontro(path, cc, m), "Mappa da usare");
        return;
      }
      // Si gioca sulla mappa che c'è già: lo scontro se la ricorda, per dire alla fine com'è andata.
      await this.p.note.aggiorna(f, (fm) => {
        fm.mappa = `[[${aperta.path}]]`;
      });
    }
    await this.con(async (api, collezione) => {
      const chi: { nome: string; nota?: Nota }[] = [];
      for (const c of cc) {
        const voce = c.voce ? this.p.contenuti.voce(c.voce) : null;
        const f = voce ? await this.notaDi(voce) : this.p.note.risolvi(c.nota, path);
        const nota = f && (this.p.indice.nota(f.path) ?? { file: f, nome: f.basename, tipo: "creatura", fm: {} });
        chi.push(nota ? { nome: nota.nome, nota } : { nome: c.nome });
      }
      const ids = await this.prepara(api, collezione, chi);
      if (mappa) await this.apriMappa(api, collezione, trovata.di, mappa);
      const tutti = await api.libraryTokens.list(collezione);
      const pedine = cc.flatMap((c, i) => {
        const token = tutti.find((t) => t.id === ids[i]);
        return token ? [{ token, quanti: contaQuanti(c.quanti) }] : [];
      });
      const id = await this.scriviIncontro(collezione, path, this.p.note.file(path)?.basename ?? "Scontro", pedine);
      api.assetManager.open(id ? "encounters" : "tokens", { ids: id ? [id] : ids });
    });
  }
  /** Come stanno le pedine sulla mappa di uno scontro, da quello che Atlas ha salvato. */
  async pedine(path: string): Promise<Pedina[]> {
    const mappa = this.mappaDi(path)?.mappa;
    return mappa?.extension === "atlasmap" ? leggiScena(await this.p.app.vault.cachedRead(mappa)) : [];
  }
  private mappaAperta(): TFile | null {
    const { workspace } = this.p.app;
    const [prima] = workspace.getLeavesOfType(VISTA_MAPPA),
      attiva = workspace.getMostRecentLeaf();
    const foglia = attiva?.view.getViewType() === VISTA_MAPPA ? attiva : prima;
    const f = foglia && this.p.note.file(testo(foglia.getViewState().state?.file));
    return f || null;
  }
  /** La mappa di uno scontro, e di che nota è: la sua, o quella del luogo in cui si svolge. */
  private mappaDi(path: string): { mappa: TFile; di: TFile } | null {
    const n = this.p.indice.nota(path);
    if (!n) return null;
    const luoghi = this.p.indice
      .legami(n)
      .flatMap((l) => (l.relazione.id === "si_trova_in" && !l.inversa && l.altra ? [l.altra] : []));
    for (const x of [n, ...luoghi]) {
      const f = this.p.note.risolvi(x.fm.mappa, x.file.path);
      if (f && (f.extension === "atlasmap" || eImmagine(f.path))) return { mappa: f, di: x.file };
    }
    return null;
  }
  /** Porta davanti la mappa e aspetta che Atlas l'abbia caricata: prima non accetta pedine. */
  private async apriMappa(api: Api, collectionId: string, nota: TFile | null, mappa: TFile) {
    let scena: TFile | null = mappa;
    if (mappa.extension !== "atlasmap") {
      const image = await this.p.app.vault.readBinary(mappa);
      const { scenePath } = await api.libraryMaps.create({
        collectionId,
        name: mappa.basename,
        image,
        createScene: true,
      });
      scena = scenePath ? await this.attendi(scenePath) : null;
      // La nota di chi è la mappa punta alla scena: il prossimo scontro lì la trova già pronta.
      if (scena && nota)
        await this.p.note.aggiorna(nota, (fm) => {
          fm.mappa = `[[${scenePath}]]`;
        });
    }
    if (!scena) return;
    await this.p.note.apri(scena, true);
    for (let i = 0; i < 60 && !api.tokens?.cellSize?.(); i++) await new Promise((r) => window.setTimeout(r, 100));
    await new Promise((r) => window.setTimeout(r, 300));
  }
  /** Scrive l'incontro fra i file della raccolta, dove Atlas lo trova da sé. Vuoto se la raccolta non è dove dovrebbe. */
  private async scriviIncontro(
    collezione: string,
    chiave: string,
    nome: string,
    pedine: { token: Token; quanti: number }[],
  ) {
    const { adapter } = this.p.app.vault;
    if (!(await adapter.exists(`${RACCOLTE}/${collezione}`))) return "";
    const id = idIncontro(chiave);
    await this.p.note.cartella(`${RACCOLTE}/${collezione}/encounters`);
    await adapter.write(
      `${RACCOLTE}/${collezione}/encounters/${id}.json`,
      JSON.stringify(incontro(id, nome, pedine), null, 2),
    );
    // Atlas lo registra da sé quando il file compare. Prima di allora la libreria si aprirebbe senza averlo scelto.
    const quante = pedine.reduce((n, x) => n + x.quanti, 0);
    for (let i = 0; i < 50; i++) {
      await new Promise((r) => window.setTimeout(r, 150));
      try {
        const { assets } = JSON.parse(await adapter.read(INDICE)) as {
          assets?: Record<string, { tokens?: unknown[] }>;
        };
        if (assets?.[id]?.tokens?.length === quante) break;
      } catch {
        // Lo sta scrivendo adesso: si riprova.
      }
    }
    await new Promise((r) => window.setTimeout(r, 200));
    return id;
  }
  private async porta(api: Api, collezione: string, chi: { nome: string; nota?: Nota }[]) {
    api.assetManager.open("tokens", { ids: [...new Set(await this.prepara(api, collezione, chi))] });
  }
  /** Un token per ciascuno: chi ne ha già uno lo tiene, agli altri si fa dal ritratto. Torna i loro id, in ordine. */
  private async prepara(api: Api, collectionId: string, chi: { nome: string; nota?: Nota }[]) {
    const gia = [...(await api.libraryTokens.list(collectionId))];
    const ids: string[] = [];
    for (const { nome: name, nota } of chi) {
      const statblockPath = nota?.file.path;
      const suo = gia.find((t) => (nota ? t.statblockPath === statblockPath : !t.statblockPath && t.name === name));
      // Tra i «Giocatori» di Atlas, e con la vista sulla mappa. Lo sa fare da 0.26: prima, da solo, il comando è rifiutato.
      const giocante = nota?.fm.genere === "giocante";
      if (suo) {
        if (giocante && !suo.playerCharacter && (api.currentApi?.minor ?? 0) >= 5)
          await api.libraryTokens.update?.(suo.id, { playerCharacter: true });
        ids.push(suo.id);
        continue;
      }
      if (nota) await this.statblock(nota);
      const ritratto = nota && this.p.note.risolvi(nota.fm.immagine || nota.fm.image, nota.file.path);
      const image = await figura(this.p.app, ritratto || null, name);
      const { id } = await api.libraryTokens.create({
        collectionId,
        name,
        image,
        ...(statblockPath && { statblockPath }),
        ...(giocante && { playerCharacter: true }),
      });
      gia.push({ id, name, imagePath: "", ...(statblockPath && { statblockPath }) });
      ids.push(id);
    }
    return ids;
  }
  /** Una nota importata o ancora senza numeri diventa uno statblock: senza, il token non saprebbe chi è. */
  private async statblock(n: Nota) {
    const { modulo } = this.p.config;
    if (n.fm.statblock || !modulo?.statblock[n.tipo]) return;
    await this.p.agganci.scrivi(n);
  }
  private notaDi(v: Voce) {
    const gia = this.p.indice.diTipo(v.tipo).find((n) => n.nome === v.nome);
    return gia ? gia.file : this.p.contenuti.crea(v);
  }

  /** La nota che ha chiesto un dungeon al generatore di Atlas, finché il generatore è aperto. */
  private aspetta = "";
  get generatore(): boolean {
    return !!this.api && !!(this.p.app as unknown as { commands: { commands: Dati } }).commands.commands[GENERA];
  }
  genera(n: Nota) {
    this.aspetta = n.file.path;
    (this.p.app as unknown as { commands: { executeCommandById(id: string): boolean } }).commands.executeCommandById(
      GENERA,
    );
    new Notice(`Scegliere la pianta e premere «Crea scena»: mappa e stanze saranno collegate a «${n.nome}».`, 8000);
  }
  /** Una scena appena nata: se è il dungeon che una nota aspettava, è suo. */
  async nata(f: TFile) {
    const per = this.aspetta;
    if (!per || f.extension !== "atlasmap") return;
    if (!notaDellaScena(await this.p.app.vault.read(f))) return;
    this.aspetta = "";
    await this.p.stanze.arrivata(per, f);
  }
  /** Chi chiude il generatore senza creare niente ha cambiato idea. */
  smetteDiAspettare() {
    const { workspace } = this.p.app;
    if (!this.aspetta || workspace.getLeavesOfType(VISTA_GENERATORE).length) return;
    const per = this.aspetta;
    window.setTimeout(() => {
      if (this.aspetta === per && !workspace.getLeavesOfType(VISTA_GENERATORE).length) this.aspetta = "";
    }, 5000);
  }

  /** L'immagine di una mappa diventa una scena di Atlas, e la nota punta a quella. */
  async scena(n: Nota, mappa: TFile, apri = true): Promise<TFile | null> {
    let nata: TFile | null = null;
    await this.con(async (api, collectionId) => {
      const image = await this.p.app.vault.readBinary(mappa);
      const { scenePath } = await api.libraryMaps.create({ collectionId, name: n.nome, image, createScene: true });
      if (!scenePath) return;
      await this.p.note.aggiorna(n.file, (fm) => {
        fm.mappa = `[[${scenePath}]]`;
      });
      nata = await this.attendi(scenePath);
      if (nata && apri) await this.p.note.apri(nata, true);
    });
    return nata;
  }

  /** Un disegno nostro diventa la mappa di questa nota, coi segnaposti già messi. Torna dove Atlas ha messo l'immagine. */
  async daDisegno(
    n: Nota,
    image: ArrayBuffer,
    posati: Posato[],
    larga: number,
    alta: number,
    altro?:
      | { lungo: number; unita: string }
      | { esagono: number; x: number; y: number; km: number; scoperti: Map<string, { x: number; y: number }[]> },
  ): Promise<string | null> {
    let sfondo: string | null = null;
    await this.con(async (api, collectionId) => {
      const { scenePath } = await api.libraryMaps.create({ collectionId, name: n.nome, image, createScene: true }),
        scena = scenePath ? await this.attendi(scenePath) : null;
      if (!scena) return;
      if (posati.length) await this.riscrivi(scena, (json) => conSegnaposti(json, posati, [], larga, alta));
      if (altro)
        await this.riscrivi(scena, (json) =>
          "lungo" in altro
            ? inScala(json, altro.lungo, altro.unita, larga)
            : conNebbia(aEsagoni(json, altro), altro.scoperti, Date.now(), [larga, alta]),
        );
      sfondo = leggiSegnaposti(await this.p.app.vault.read(scena))?.sfondo ?? null;
      await this.p.note.aggiorna(n.file, (fm) => {
        fm.mappa = `[[${scenePath}]]`;
        if (altro && "esagono" in altro) fm.esagoni = fm.mappa;
      });
      // Un mondo intero si guarda dalla sua nota; una città, dalla mappa.
      if (!altro || !("lungo" in altro)) await this.p.note.apri(scena, true);
    });
    return sfondo;
  }
  nebbia(scena: TFile, scoperti: Map<string, { x: number; y: number }[]>) {
    return this.riscrivi(scena, (json) => conNebbia(json, scoperti, Date.now()));
  }
  /** Cambia l'immagine sotto una mappa che c'è già. Falso se la mappa non è più quella. */
  async ridisegna(
    mappa: TFile,
    sfondo: string,
    image: ArrayBuffer,
    posati: Posato[],
    larga: number,
    alta: number,
  ): Promise<boolean> {
    const { vault } = this.p.app,
      f = this.p.note.file(sfondo);
    if (!f) return false;
    if (mappa.path === sfondo) {
      await vault.modifyBinary(f, image);
      return true;
    }
    if (mappa.extension !== "atlasmap" || leggiSegnaposti(await vault.read(mappa))?.sfondo !== sfondo) return false;
    await vault.modifyBinary(f, image);
    await this.riscrivi(mappa, (json) => conSegnaposti(json, posati, [], larga, alta));
    return true;
  }

  /** L'immagine sotto una scena, letta dal file. */
  private sfondi = new Map<string, { quando: number; dove: string }>();
  async leggiSfondo(scena: TFile): Promise<TFile | null> {
    const dove = leggiSegnaposti(await this.p.app.vault.cachedRead(scena))?.sfondo ?? "";
    this.sfondi.set(scena.path, { quando: scena.stat.mtime, dove });
    return dove ? this.p.note.file(dove) : null;
  }
  /** Quella che si sa già; se non si sa o è cambiata la va a leggere, e poi ridisegna. */
  sfondoDi(scena: TFile): TFile | null {
    const sa = this.sfondi.get(scena.path);
    if (sa?.quando !== scena.stat.mtime) {
      this.sfondi.set(scena.path, { quando: scena.stat.mtime, dove: sa?.dove ?? "" });
      void this.leggiSfondo(scena).then((f) => (f?.path ?? "") !== (sa?.dove ?? "") && this.p.avvisa());
    }
    return sa?.dove ? this.p.note.file(sa.dove) : null;
  }

  // --- I luoghi sulla mappa ---
  /** I luoghi che stanno in questo, da mettere sulla sua mappa. Le stanze hanno già i loro numeri. */
  suoiLuoghi = (n: Nota): Nota[] =>
    this.p.qui
      .verso(n, "si_trova_in", true)
      .filter((x) => x.tipo === "luogo" && x.fm.genere !== "stanza")
      .sort((a, b) => a.nome.localeCompare(b.nome, "it"));
  async segnaposti(n: Nota) {
    const mappa = this.p.note.risolvi(n.fm.mappa, n.file.path);
    // Un'immagine diventa prima una scena: i segnaposti stanno lì.
    const scena = mappa && eImmagine(mappa.path) ? await this.scena(n, mappa, false) : mappa;
    if (scena?.extension !== "atlasmap") return;
    const { vault } = this.p.app,
      letta = leggiSegnaposti(await vault.read(scena)),
      sfondo = letta && this.p.note.file(letta.sfondo);
    if (!letta || !sfondo || !eImmagine(sfondo.path)) {
      new Notice(
        "Impossibile leggere l'immagine della mappa: i segnaposti si aggiungono da Atlas, con lo strumento Pin.",
      );
      return;
    }
    const luoghi = this.suoiLuoghi(n);
    new FinestraSegnaposti(this.p, {
      luogo: n,
      sfondo,
      luoghi,
      gia: new Map(letta.segnaposti.map((s) => [s.path, s])),
      salva: (posati, tolti, larga, alta) => {
        const conIcona = posati.map((x) => {
          const l = luoghi.find((y) => y.file.path === x.path)!;
          return { ...x, icona: iconaDi(l.nome, l.fm) };
        });
        void this.riscrivi(scena, (json) => conSegnaposti(json, conIcona, tolti, larga, alta)).then(
          () =>
            new Notice(
              "Luoghi aggiunti alla mappa: un doppio clic ne apre la nota. Restano nascosti ai giocatori finché non vengono mostrati da Atlas.",
            ),
        );
      },
    }).open();
  }
  /** Cambia il file di una scena. Se è aperta la si chiude prima: Atlas salva quello che ha in memoria, e coprirebbe il nostro. */
  private async riscrivi(scena: TFile, fai: (json: string) => string) {
    const { workspace, vault } = this.p.app;
    // Con lo stato di adesso tornano anche le altre scene che Atlas tiene aperte.
    const aperte = workspace
      .getLeavesOfType(VISTA_MAPPA)
      .map((l) => ({ l, com: l.getViewState() }))
      .filter(({ com }) => testo(com.state?.file) === scena.path);
    for (const { l } of aperte) await l.setViewState({ type: "empty" });
    if (aperte.length) await new Promise((ok) => window.setTimeout(ok, 800));
    await vault.process(scena, fai);
    for (const { l, com } of aperte) await l.setViewState({ ...com, active: false });
  }
  /** Quello che Atlas scrive su disco può comparire nel vault un attimo dopo. */
  private async attendi(path: string): Promise<TFile | null> {
    for (let i = 0; i < 20; i++) {
      const f = this.p.app.vault.getAbstractFileByPath(path);
      if (f instanceof TFile) return f;
      await new Promise((r) => window.setTimeout(r, 100));
    }
    return null;
  }

  // --- Lo statblock nella scheda ---
  /** Se lo statblock di questa nota si disegna dentro la nostra scheda, invece che in un pannello a parte. */
  nellaScheda(n: Nota | null): boolean {
    const m = this.p.config.modulo;
    return !!n && !!m && n.fm.statblock === true && !!modelloAtlas(n.fm, m, n.tipo) && !!this.api?.statblocks?.sheet;
  }
  disegnaStatblock(el: HTMLElement, cosa: CosaDisegna): StatblockAtlas | null {
    return this.api?.statblocks?.sheet(el, cosa) ?? null;
  }
  /** Atlas apre un suo pannello sopra ogni statblock: dove i numeri stanno già nella scheda, sarebbero due volte. */
  togliDoppioni() {
    for (const l of this.p.app.workspace.getLeavesOfType("markdown")) {
      const { file } = l.view as { file?: TFile | null };
      l.view.containerEl.toggleClass("gdr-senza-pannello", !!file && this.nellaScheda(this.p.indice.nota(file.path)));
    }
  }

  /** Se c'è una mappa di Atlas aperta: solo lì sopra può far vedere un'immagine. */
  get conMappa(): boolean {
    return !!this.api && this.p.app.workspace.getLeavesOfType(VISTA_MAPPA).length > 0;
  }
  /** Un'immagine sopra la mappa, nella vista dei giocatori di Atlas. */
  async mostra(f: TFile) {
    await this.con(async (api) => {
      const png = await figura(this.p.app, f, f.basename, 1600);
      if (await api.playerView.showImage(png, f.basename)) new Notice("Visibile ai giocatori.");
    });
  }

  /** Se i giocatori hanno un'immagine davanti, mostrata da Atlas. */
  get mostrata(): boolean {
    return this.api?.playerView.handoutShown?.() ?? false;
  }
  togliDalloSchermo() {
    this.api?.playerView.takeBackHandout?.();
  }
  /** Avvisa quando quello che vedono i giocatori, o la mappa aperta, può essere cambiato. */
  ascolta(f: () => void): () => void {
    const { api } = this;
    const via = [api?.playerView.onHandoutChange?.(f), api?.tokens?.onChange(f)];
    return () => via.forEach((x) => x?.());
  }
  private viaMenu: (() => void) | null = null;
  /** Nel menu di ogni token, la sua nota. Si richiama quando Atlas arriva o se ne va. */
  menuDeiToken() {
    this.togliMenu();
    this.viaMenu =
      this.api?.tokens?.addMenuItem?.({
        title: "Apri la nota",
        icon: "file-text",
        onClick: (t) => void this.apriDi(t),
      }) ?? null;
  }
  togliMenu() {
    this.viaMenu?.();
    this.viaMenu = null;
  }
  /** La nota di un token: quella del suo statblock, o quella che porta il suo nome. */
  private async apriDi(t: SullaMappa) {
    let path = "";
    for (const r of t.assetId ? this.raccolte() : [])
      path ||= (await this.api?.libraryTokens.list(r.id))?.find((x) => x.id === t.assetId)?.statblockPath ?? "";
    const nota = this.p.note.file(path) ?? this.conNome([t])[0]?.file;
    if (nota) await this.p.note.apri(nota, true);
    else new Notice(`Nessuna nota collegata a «${t.name}».`);
  }
  /** Le note di chi sta sulla mappa aperta, riconosciute dal nome del token: «Goblin 2» è il Goblin. */
  sullaMappa = (): Nota[] => this.conNome(this.api?.tokens?.list() ?? []);
  private conNome(token: readonly SullaMappa[]): Nota[] {
    const nomi = new Set(token.flatMap((t) => [piano(t.name), piano(t.name.replace(/\s*#?\d+$/, ""))]));
    return this.p.indice
      .tutte()
      .filter(
        (n) =>
          ["personaggio", "creatura"].includes(n.tipo) &&
          [n.nome, testo(n.fm.name)].some((x) => x && nomi.has(piano(x))),
      );
  }

  // --- La regia: la sessione aperta sopra la mappa. Lo strato è solo nella vista del master. ---
  private pannello: HTMLElement | null = null;
  async regia() {
    const sessione = this.p.indice.ultimaSessione();
    if (!sessione) {
      new Notice("Nessuna sessione da mostrare sulla mappa.");
      return;
    }
    await this.con(async (api) => {
      const strato = await api.views?.overlayHost();
      if (!strato) {
        new Notice("Questa versione di Atlas non può mostrare la sessione sulla mappa.");
        return;
      }
      this.chiudiRegia();
      const el = strato.el.createDiv();
      this.pannello = el;
      strato.onGone(() => this.chiudiRegia());
      this.disegna?.(el, sessione.file.path, () => this.chiudiRegia());
    });
  }
  chiudiRegia() {
    if (!this.pannello) return;
    render(null, this.pannello);
    this.pannello.remove();
    this.pannello = null;
  }

  /** Coi dadi 3D di Atlas, sulla mappa aperta o sopra la nota. */
  tira(formula: string, nome: string): boolean {
    try {
      return this.api?.dice.roll(formula, nome ? { label: nome } : {}) ?? false;
    } catch {
      return false;
    }
  }

  private async con(fai: (api: Api, collezione: string) => Promise<void>) {
    const { api } = this;
    const { raccolta } = this.p.dati;
    const collezione = api?.collections.list().some((r) => r.id === raccolta) ? raccolta : api?.collections.defaultId();
    if (!api || !collezione) {
      new Notice("Atlas VTT non è disponibile: verificare che sia attivo e riprovare.");
      return;
    }
    try {
      await this.preparaRaccolta(collezione);
      await fai(api, collezione);
    } catch (e) {
      console.error("GDR, Atlas", e);
      ricorda(e);
      new Notice(`Errore di Atlas: ${(e as Error).message}`);
    }
  }
}

/** Sempre lo stesso per la stessa nota: preparare di nuovo uno scontro aggiorna l'incontro che c'è. */
const idIncontro = (path: string) =>
  `encounter-gdr-${Array.from(path)
    .reduce((n, x) => (Math.imul(n, 31) + x.codePointAt(0)!) >>> 0, 7)
    .toString(36)}`;

/** Un'immagine in PNG; senza, le iniziali su un fondo che dipende dal nome. */
async function figura(app: App, f: TFile | null, nome: string, massimo = LATO): Promise<ArrayBuffer> {
  const c = f ? await suFoglio(app, f, massimo) : createEl("canvas");
  if (!f) {
    const g = c.getContext("2d")!;
    c.width = c.height = LATO;
    const tinta = Array.from(nome).reduce((n, x) => (n * 31 + x.codePointAt(0)!) % 360, 7);
    g.fillStyle = `hsl(${tinta} 35% 32%)`;
    g.fillRect(0, 0, LATO, LATO);
    g.fillStyle = "white";
    g.font = `600 ${LATO * 0.4}px sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const iniziali = nome
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "");
    g.fillText(iniziali.join(""), LATO / 2, LATO * 0.53);
  }
  const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/png"));
  if (!blob) throw new Error("impossibile preparare l'immagine");
  return blob.arrayBuffer();
}
