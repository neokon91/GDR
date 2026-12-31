/**
 * @file Integrazione con Atlas VTT tramite la sua API pubblica (`plugin.api`). Ogni funzione è verificata prima
 * dell'uso; in assenza di Atlas il plugin rimane operativo.
 */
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
/** Rendering dello statblock di Atlas in un contenitore del plugin. */
export type StatblockAtlas = { update(cosa: CosaDisegna): void; destroy(): void };
type CosaDisegna = {
  templateId: string;
  values: Dati;
  art: { src: string | null; onChoose: () => void };
  onChange: (values: Dati) => void;
};
/** Token sulla mappa. `assetId` identifica la risorsa di origine, disponibile da Atlas 0.25. */
type SullaMappa = { id: string; name: string; assetId?: string };
type VoceMenu = { title: string; icon?: string; onClick(token: SullaMappa): void };
type Raccolta = { id: string; name: string; systemId?: string | null };
/** Livello di Atlas per i pannelli di altri plugin. */
type Strato = { el: HTMLElement; onGone(f: () => void): () => void };
/** Parte dell'API utilizzata. */
type Api = {
  /** API corrente; `apiVersion` resta 0.3 per retrocompatibilità. */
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
  /** Funzione di rendering del pannello della sessione, assegnata dal livello delle viste. */
  disegna: ((el: HTMLElement, path: string, chiudi: () => void) => void) | null = null;
  constructor(private p: Nucleo) {}

  /** API di Atlas, se disponibile e compatibile. */
  get api(): Api | null {
    const plugin = (this.p.app as unknown as { plugins?: { plugins?: Record<string, { api?: Api }> } }).plugins
      ?.plugins;
    const api = plugin?.["atlas-vtt"]?.api;
    return api?.libraryTokens && api.libraryMaps && api.playerView && api.assetManager && api.dice ? api : null;
  }

  /** Raccolte di Atlas; vuoto fino al loro caricamento. */
  raccolte(): readonly Raccolta[] {
    return this.api?.collections.list() ?? [];
  }

  /** Installa i modelli italiani di statblock. Quelli dell'utente non vengono modificati. */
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
        // Aggiorna i modelli installati dal plugin e conserva quelli modificati.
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

  /** Configurazione eseguita una sola volta per raccolta, per rispettare le scelte successive dell'utente. */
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
      // Attende che Atlas rilevi il file prima di creare la scena.
      for (let i = 0; i < 20 && !this.raccolte().find((r) => r.id === id)?.systemId; i++)
        await new Promise((ok) => window.setTimeout(ok, 100));
    }
    this.p.dati.sistemate = [...sistemate, id];
    await this.p.salva();
  }

  /** Il nome dello statblock segue quello della nota, salvo personalizzazione. */
  async rinominata(f: TFile, prima: string) {
    // L'incontro conserva il nome precedente fino al trasferimento successivo.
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

  /** Token delle note indicate: quelli esistenti sono mantenuti, gli altri creati dal ritratto o dalle iniziali. */
  async token(note: Nota[]) {
    await this.con((api, collezione) => this.porta(api, collezione, note.map(chiEra)));
  }
  /** Gruppo dei personaggi giocanti, trasferito come incontro perché Atlas posiziona più token solo in quella forma. */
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
  /** Aggiorna nome e ritratto del token esistente in Atlas. */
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
   * Trasferisce uno scontro come incontro di Atlas, con un token per partecipante. Le voci del catalogo sono prima
   * convertite in note, richieste da Atlas per gli statblock.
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
      // Registra la mappa usata, per ricavarne l'esito dello scontro.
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
  /** Stato dei token sulla mappa di uno scontro, dai dati salvati da Atlas. */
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
  /** Mappa di uno scontro e nota a cui appartiene: lo scontro stesso o il luogo. */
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
  /** Apre la mappa e attende il caricamento, necessario per l'inserimento dei token. */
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
      // Aggiorna la nota proprietaria con la scena, riutilizzabile negli scontri successivi.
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
  /** Scrive l'incontro nella raccolta. Vuoto se la raccolta non è disponibile. */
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
    // Attende che Atlas registri il file, prima di aprirne la libreria.
    const quante = pedine.reduce((n, x) => n + x.quanti, 0);
    for (let i = 0; i < 50; i++) {
      await new Promise((r) => window.setTimeout(r, 150));
      try {
        const { assets } = JSON.parse(await adapter.read(INDICE)) as {
          assets?: Record<string, { tokens?: unknown[] }>;
        };
        if (assets?.[id]?.tokens?.length === quante) break;
      } catch {
        // File in corso di scrittura: nuovo tentativo.
      }
    }
    await new Promise((r) => window.setTimeout(r, 200));
    return id;
  }
  private async porta(api: Api, collezione: string, chi: { nome: string; nota?: Nota }[]) {
    api.assetManager.open("tokens", { ids: [...new Set(await this.prepara(api, collezione, chi))] });
  }
  /** Garantisce un token per ogni nota e restituisce gli identificatori in ordine. */
  private async prepara(api: Api, collectionId: string, chi: { nome: string; nota?: Nota }[]) {
    const gia = [...(await api.libraryTokens.list(collectionId))];
    const ids: string[] = [];
    for (const { nome: name, nota } of chi) {
      const statblockPath = nota?.file.path;
      const suo = gia.find((t) => (nota ? t.statblockPath === statblockPath : !t.statblockPath && t.name === name));
      // Contrassegna i token come personaggi dei giocatori, con visione. Richiede Atlas 0.26.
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
  /** Converte in statblock le note prive di statistiche, richieste dal token. */
  private async statblock(n: Nota) {
    const { modulo } = this.p.config;
    if (n.fm.statblock || !modulo?.statblock[n.tipo]) return;
    await this.p.agganci.scrivi(n);
  }
  private notaDi(v: Voce) {
    const gia = this.p.indice.diTipo(v.tipo).find((n) => n.nome === v.nome);
    return gia ? gia.file : this.p.contenuti.crea(v);
  }

  /** Nota in attesa di un dungeon dal generatore di Atlas. */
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
  /** Associa la nuova scena alla nota in attesa. */
  async nata(f: TFile) {
    const per = this.aspetta;
    if (!per || f.extension !== "atlasmap") return;
    if (!notaDellaScena(await this.p.app.vault.read(f))) return;
    this.aspetta = "";
    await this.p.stanze.arrivata(per, f);
  }
  /** La chiusura del generatore senza risultato annulla l'attesa. */
  smetteDiAspettare() {
    const { workspace } = this.p.app;
    if (!this.aspetta || workspace.getLeavesOfType(VISTA_GENERATORE).length) return;
    const per = this.aspetta;
    window.setTimeout(() => {
      if (this.aspetta === per && !workspace.getLeavesOfType(VISTA_GENERATORE).length) this.aspetta = "";
    }, 5000);
  }

  /** Converte l'immagine di una mappa in una scena di Atlas e aggiorna la nota. */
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

  /** Crea la scena da un disegno del plugin, con i segnaposti. Restituisce il percorso dell'immagine. */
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
      // Per il mondo resta aperta la nota, per una città la mappa.
      if (!altro || !("lungo" in altro)) await this.p.note.apri(scena, true);
    });
    return sfondo;
  }
  nebbia(scena: TFile, scoperti: Map<string, { x: number; y: number }[]>) {
    return this.riscrivi(scena, (json) => conNebbia(json, scoperti, Date.now()));
  }
  /** Sostituisce lo sfondo di una scena esistente. `false` se la mappa è cambiata. */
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

  /** Immagine di sfondo di una scena, letta dal file. */
  private sfondi = new Map<string, { quando: number; dove: string }>();
  async leggiSfondo(scena: TFile): Promise<TFile | null> {
    const dove = leggiSegnaposti(await this.p.app.vault.cachedRead(scena))?.sfondo ?? "";
    this.sfondi.set(scena.path, { quando: scena.stat.mtime, dove });
    return dove ? this.p.note.file(dove) : null;
  }
  /** Valore in cache; se assente o obsoleto avvia la lettura e aggiorna la vista. */
  sfondoDi(scena: TFile): TFile | null {
    const sa = this.sfondi.get(scena.path);
    if (sa?.quando !== scena.stat.mtime) {
      this.sfondi.set(scena.path, { quando: scena.stat.mtime, dove: sa?.dove ?? "" });
      void this.leggiSfondo(scena).then((f) => (f?.path ?? "") !== (sa?.dove ?? "") && this.p.avvisa());
    }
    return sa?.dove ? this.p.note.file(sa.dove) : null;
  }

  // --- Segnaposti dei luoghi ---
  /** Luoghi da posizionare sulla mappa, escluse le stanze numerate. */
  suoiLuoghi = (n: Nota): Nota[] =>
    this.p.qui
      .verso(n, "si_trova_in", true)
      .filter((x) => x.tipo === "luogo" && x.fm.genere !== "stanza")
      .sort((a, b) => a.nome.localeCompare(b.nome, "it"));
  async segnaposti(n: Nota) {
    const mappa = this.p.note.risolvi(n.fm.mappa, n.file.path);
    // Converte prima l'immagine in scena, necessaria per i segnaposti.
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
  /** Modifica il file di una scena. Se aperta viene prima chiusa, per evitare la sovrascrittura da parte di Atlas. */
  private async riscrivi(scena: TFile, fai: (json: string) => string) {
    const { workspace, vault } = this.p.app;
    // Ripristina anche le altre scene aperte in Atlas.
    const aperte = workspace
      .getLeavesOfType(VISTA_MAPPA)
      .map((l) => ({ l, com: l.getViewState() }))
      .filter(({ com }) => testo(com.state?.file) === scena.path);
    for (const { l } of aperte) await l.setViewState({ type: "empty" });
    if (aperte.length) await new Promise((ok) => window.setTimeout(ok, 800));
    await vault.process(scena, fai);
    for (const { l, com } of aperte) await l.setViewState({ ...com, active: false });
  }
  /** I file scritti da Atlas possono essere rilevati dal vault con ritardo. */
  private async attendi(path: string): Promise<TFile | null> {
    for (let i = 0; i < 20; i++) {
      const f = this.p.app.vault.getAbstractFileByPath(path);
      if (f instanceof TFile) return f;
      await new Promise((r) => window.setTimeout(r, 100));
    }
    return null;
  }

  // --- Statblock nella scheda ---
  /** Indica se lo statblock è mostrato nella scheda invece che nel pannello di Atlas. */
  nellaScheda(n: Nota | null): boolean {
    const m = this.p.config.modulo;
    return !!n && !!m && n.fm.statblock === true && !!modelloAtlas(n.fm, m, n.tipo) && !!this.api?.statblocks?.sheet;
  }
  disegnaStatblock(el: HTMLElement, cosa: CosaDisegna): StatblockAtlas | null {
    return this.api?.statblocks?.sheet(el, cosa) ?? null;
  }
  /** Nasconde il pannello di Atlas quando lo statblock è già nella scheda. */
  togliDoppioni() {
    for (const l of this.p.app.workspace.getLeavesOfType("markdown")) {
      const { file } = l.view as { file?: TFile | null };
      l.view.containerEl.toggleClass("gdr-senza-pannello", !!file && this.nellaScheda(this.p.indice.nota(file.path)));
    }
  }

  /** Indica se una mappa di Atlas è aperta, condizione per mostrare immagini ai giocatori. */
  get conMappa(): boolean {
    return !!this.api && this.p.app.workspace.getLeavesOfType(VISTA_MAPPA).length > 0;
  }
  /** Mostra un'immagine nella vista dei giocatori di Atlas. */
  async mostra(f: TFile) {
    await this.con(async (api) => {
      const png = await figura(this.p.app, f, f.basename, 1600);
      if (await api.playerView.showImage(png, f.basename)) new Notice("Visibile ai giocatori.");
    });
  }

  /** Indica se Atlas sta mostrando un'immagine ai giocatori. */
  get mostrata(): boolean {
    return this.api?.playerView.handoutShown?.() ?? false;
  }
  togliDalloSchermo() {
    this.api?.playerView.takeBackHandout?.();
  }
  /** Notifica i cambiamenti della mappa attiva o della vista dei giocatori. */
  ascolta(f: () => void): () => void {
    const { api } = this;
    const via = [api?.playerView.onHandoutChange?.(f), api?.tokens?.onChange(f)];
    return () => via.forEach((x) => x?.());
  }
  private viaMenu: (() => void) | null = null;
  /** Aggiunge al menu dei token il collegamento alla nota. Da ripetere all'attivazione di Atlas. */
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
  /** Nota associata a un token: quella dello statblock o quella omonima. */
  private async apriDi(t: SullaMappa) {
    let path = "";
    for (const r of t.assetId ? this.raccolte() : [])
      path ||= (await this.api?.libraryTokens.list(r.id))?.find((x) => x.id === t.assetId)?.statblockPath ?? "";
    const nota = this.p.note.file(path) ?? this.conNome([t])[0]?.file;
    if (nota) await this.p.note.apri(nota, true);
    else new Notice(`Nessuna nota collegata a «${t.name}».`);
  }
  /** Note dei token presenti sulla mappa, riconosciute dal nome: «Goblin 2» corrisponde a Goblin. */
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

  // --- Pannello della sessione sulla mappa, visibile solo al master ---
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

  /** Tiro con i dadi 3D di Atlas. */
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

/** Identificatore stabile per nota, così che un nuovo trasferimento aggiorni l'incontro. */
const idIncontro = (path: string) =>
  `encounter-gdr-${Array.from(path)
    .reduce((n, x) => (Math.imul(n, 31) + x.codePointAt(0)!) >>> 0, 7)
    .toString(36)}`;

/** Immagine PNG o, in sua assenza, iniziali su sfondo colorato. */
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
