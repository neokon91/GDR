// ATLAS VTT: il tavolo. Mappe, token, nebbia, suoni e finestra dei giocatori li fa lui; qui c'è solo il ponte.
// Si usa la sua API pubblica (`plugin.api`), mai il suo interno. Finché la versione maggiore è 0 può cambiare:
// ogni pezzo si controlla prima di usarlo, e senza Atlas (sul telefono non c'è) tutto il resto funziona.
import { Notice, TFile } from "obsidian";
import CREATURA from "../../dati/atlas/Creatura 5.5e.atlastemplate";
import CAIRN from "../../dati/atlas/Creatura Cairn.atlastemplate";
import type { Voce } from "../cuore/catalogo";
import { scriviGioco } from "../cuore/gioco";
import type { Combattente } from "../cuore/scontro";
import type Nucleo from "../main";
import type { Nota } from "./indice";

type Token = { id: string; name: string; statblockPath?: string };
/** La parte dell'API che usiamo. */
type Api = {
  apiVersion: { major: number; minor: number };
  collections: { defaultId(): string | null };
  libraryTokens: {
    list(collezione: string): Promise<readonly Token[]>;
    create(t: {
      collectionId: string;
      name: string;
      image: ArrayBuffer;
      statblockPath?: string;
    }): Promise<{ id: string }>;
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
  playerView: { showImage(png: ArrayBuffer, nome: string): Promise<boolean> };
  dice: { roll(formula: string, opzioni?: { label?: string; abilityName?: string }): boolean };
};
const MODELLI = { "Creatura 5.5e.atlastemplate": CREATURA, "Creatura Cairn.atlastemplate": CAIRN };
const CARTELLA = "atlas-vtt/statblock-templates";
const LATO = 512;

export class Atlas {
  constructor(private p: Nucleo) {}

  /** L'API, se Atlas è acceso e ha quello che serve. */
  get api(): Api | null {
    const plugin = (this.p.app as unknown as { plugins?: { plugins?: Record<string, { api?: Api }> } }).plugins
      ?.plugins;
    const api = plugin?.["atlas-vtt"]?.api;
    return api?.libraryTokens && api.libraryMaps && api.playerView && api.assetManager && api.dice ? api : null;
  }

  /** I modelli italiani di statblock, dove Atlas li cerca. Uno già presente è dell'utente: non si tocca. */
  async preparaModelli() {
    if (!this.p.acceso("atlas-vtt")) return;
    const { adapter } = this.p.app.vault;
    for (const [nome, json] of Object.entries(MODELLI)) {
      if (await adapter.exists(`${CARTELLA}/${nome}`)) continue;
      await this.p.note.cartella(CARTELLA);
      await adapter.write(`${CARTELLA}/${nome}`, json);
    }
  }

  /** Il nome dello statblock segue quello della nota, finché nessuno gliene dà uno suo. */
  async rinominata(f: TFile, prima: string) {
    const vecchio = prima.split("/").pop()!.replace(/\.md$/, "");
    const fm = this.p.app.metadataCache.getFileCache(f)?.frontmatter;
    if (!fm?.statblock || fm.name !== vecchio || vecchio === f.basename) return;
    await this.p.note.cambiaFm(f, (x) => {
      x.name = f.basename;
    });
  }

  /** I token di queste note: chi ne ha già uno lo tiene, agli altri si fa dal ritratto (o dalle iniziali). */
  async token(note: Nota[]) {
    await this.con((api, collezione) =>
      this.porta(
        api,
        collezione,
        note.map((nota) => ({ nome: nota.nome, nota })),
      ),
    );
  }
  /** Tutti quelli di uno scontro. Chi viene dal catalogo diventa prima una nota: in Atlas uno statblock è una nota. */
  async scontro(path: string, cc: Combattente[]) {
    await this.con(async (api, collezione) => {
      const chi: { nome: string; nota?: Nota }[] = [];
      for (const c of cc) {
        const voce = c.voce ? this.p.contenuti.voce(c.voce) : null;
        const f = voce ? await this.notaDi(voce) : this.p.note.risolvi(c.nota, path);
        const nota = f && (this.p.indice.nota(f.path) ?? { file: f, nome: f.basename, tipo: "personaggio", fm: {} });
        chi.push(nota ? { nome: nota.nome, nota } : { nome: c.nome });
      }
      await this.porta(api, collezione, chi);
      new Notice(`Da mettere sulla mappa: ${cc.map((c) => `${c.quanti} × ${c.nome}`).join(", ")}.`, 12000);
    });
  }
  private async porta(api: Api, collectionId: string, chi: { nome: string; nota?: Nota }[]) {
    const gia = [...(await api.libraryTokens.list(collectionId))];
    const ids = new Set<string>();
    for (const { nome: name, nota } of chi) {
      const statblockPath = nota?.file.path;
      const suo = gia.find((t) => (nota ? t.statblockPath === statblockPath : !t.statblockPath && t.name === name));
      if (suo) {
        ids.add(suo.id);
        continue;
      }
      if (nota) await this.statblock(nota);
      const ritratto = nota && this.p.note.risolvi(nota.fm.immagine || nota.fm.image, nota.file.path);
      const image = await figura(ritratto ? this.p.app.vault.getResourcePath(ritratto) : null, name);
      const { id } = await api.libraryTokens.create({
        collectionId,
        name,
        image,
        ...(statblockPath && { statblockPath }),
      });
      gia.push({ id, name, ...(statblockPath && { statblockPath }) });
      ids.add(id);
    }
    api.assetManager.open("tokens", { ids: [...ids] });
  }
  /** Una nota importata o ancora senza numeri diventa uno statblock: senza, il token non saprebbe chi è. */
  private async statblock(n: Nota) {
    const { modulo } = this.p.config;
    if (n.fm.statblock || !modulo?.statblock[n.tipo]) return;
    await this.p.note.cambiaFm(n.file, (fm) => scriviGioco(fm, modulo, n.tipo, {}, n.nome));
  }
  private notaDi(v: Voce) {
    const gia = this.p.indice.diTipo(v.tipo).find((n) => n.nome === v.nome);
    return gia ? gia.file : this.p.contenuti.crea(v);
  }

  /** L'immagine di una mappa diventa una scena di Atlas, e la nota punta a quella. */
  async scena(n: Nota, mappa: TFile) {
    await this.con(async (api, collectionId) => {
      const image = await this.p.app.vault.readBinary(mappa);
      const { scenePath } = await api.libraryMaps.create({ collectionId, name: n.nome, image, createScene: true });
      if (!scenePath) return;
      await this.p.note.cambiaFm(n.file, (fm) => {
        fm.mappa = `[[${scenePath}]]`;
      });
      const f = await this.attendi(scenePath);
      if (f) await this.p.note.apri(f, true);
    });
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

  /** Un'immagine sullo schermo dei giocatori. */
  async mostra(f: TFile) {
    await this.con(async (api) => {
      const png = await figura(this.p.app.vault.getResourcePath(f), f.basename, 1600);
      if (await api.playerView.showImage(png, f.basename)) new Notice("I giocatori la vedono.");
    });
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
    const collezione = api?.collections.defaultId();
    if (!api || !collezione) {
      new Notice("Atlas VTT non è pronto: controlla che sia acceso, poi riprova.");
      return;
    }
    try {
      await fai(api, collezione);
    } catch (e) {
      console.error("GDR, Atlas", e);
      new Notice(`Atlas non ce l'ha fatta: ${(e as Error).message}`);
    }
  }
}

/** Un'immagine in PNG; senza, le iniziali su un fondo che dipende dal nome. */
async function figura(src: string | null, nome: string, massimo = LATO): Promise<ArrayBuffer> {
  const c = createEl("canvas");
  const g = c.getContext("2d")!;
  if (src) {
    const img = new Image();
    img.src = src;
    await img.decode();
    const larga = img.naturalWidth || massimo;
    const alta = img.naturalHeight || massimo;
    const k = Math.min(1, massimo / Math.max(larga, alta));
    c.width = Math.round(larga * k);
    c.height = Math.round(alta * k);
    g.drawImage(img, 0, 0, c.width, c.height);
  } else {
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
  if (!blob) throw new Error("non riesco a preparare l'immagine");
  return blob.arrayBuffer();
}
