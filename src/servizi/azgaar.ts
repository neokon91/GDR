/**
 * @file Sincronizzazione tra una mappa di Azgaar e le note. Lo stato dell'ultima importazione è in `_gdr/azgaar.json`;
 * le modifiche manuali alle note hanno la precedenza.
 */
import { Notice, Platform, TFile } from "obsidian";
import { colora } from "../cuore/azgaar/disegno";
import { MARE } from "../cuore/azgaar/celle";
import { eMap, leggiMappa, type Mappa } from "../cuore/azgaar/mappa";
import { nascite, nomiUnici, type Nascita, type Scelte } from "../cuore/azgaar/nascite";
import { esc, pagine, ritocca, type Ritocco } from "../cuore/azgaar/ritorno";
import type { IdRelazione } from "../cuore/entita";
import { impronta } from "../cuore/impronta";
import { destinazione, nomeFile } from "../cuore/modello";
import { iconaDi, type Posato } from "../cuore/segnaposti";
import { lista, pieno, testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "./indice";

export const SITO = "https://azgaar.github.io/Fantasy-Map-Generator/";
const PLUGIN = "fantasy-map-generator",
  REGISTRO = "_gdr/azgaar.json",
  CARTELLA = "Mappe",
  COPIE = "_gdr/copie",
  LARGA = 2200,
  /** Chilometri percorsi in un giorno a piedi e rapporto tra strada e linea retta. */
  A_PIEDI = 36,
  TORTUOSA = 1.25;

type Presa = {
  /** Nome nella mappa e nome nella nota. */
  scritto: string;
  nome: string;
  campi: Dati;
  lega: string[];
  /** Testo della nota nella mappa, per rilevarne le modifiche. */
  corpo?: string;
  /** Nome originale nella mappa. */
  era?: string;
  /** Indica se la nota esisteva prima dell'importazione. */
  trovata?: boolean;
  /** Descrizione già trasferita nella mappa. */
  frase?: string;
  dove?: { x: number; y: number };
};
type Registro = {
  file: string;
  impronta: number;
  scelte: Scelte;
  immagine: string;
  /** Dimensioni della mappa in chilometri. */
  misura?: [number, number];
  /** Anno corrente della mappa, proposto come data del mondo. */
  anno?: number;
  /** Identificativo della mappa in Azgaar. */
  numero?: number;
  cose: Record<string, Presa>;
};
type Fatte = (n: number, di: number) => void;
export type Aperta = { nome: string; contenuto: string; mappa: Mappa };
/** `trovate`: note esistenti con lo stesso nome, associate alla mappa. */
export type Esito = { nate: number; trovate: string[]; cambiate: string[]; sparite: string[] };

const legame = (l: Nascita["lega"][number]) => [l.relazione, l.a, l.motivo ?? ""].join(">");
const uguali = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export class Azgaar {
  registro: Registro | null = null;
  /** Indica se il file è stato modificato dall'ultima lettura. */
  diversa = false;
  /** Esclude le scritture eseguite dal plugin. */
  private nostra = false;
  constructor(private p: Nucleo) {}

  // --- File ---
  /** Legge un file del dispositivo; in caso di errore ne indica il motivo. */
  async leggi(nome: string, dati: ArrayBuffer): Promise<Aperta | string> {
    const contenuto = await inChiaro(dati).catch(() => ""),
      mappa = leggiMappa(contenuto);
    if (!mappa)
      return "Il file non è una mappa di Azgaar. Dal sito: «Save», poi «machine», e selezionare il file con estensione .map.";
    if (!mappa.regni.length && !mappa.citta.length) return "La mappa non contiene regni né città.";
    return { nome: nome.replace(/\.(map|json|gz)$/gi, ""), contenuto, mappa };
  }
  async carica() {
    const { adapter } = this.p.app.vault;
    try {
      const r = JSON.parse(await adapter.read(REGISTRO)) as Registro;
      this.registro = r.file && r.cose ? r : null;
    } catch {
      this.registro = null;
    }
    await this.guarda();
  }
  /** Indica se la mappa nel vault è cambiata dall'ultima lettura. */
  async guarda() {
    const f = this.file();
    this.diversa = !!f && impronta(await inChiaro(await this.p.app.vault.readBinary(f))) !== this.registro!.impronta;
  }
  file(): TFile | null {
    const f = this.registro && this.p.app.vault.getAbstractFileByPath(this.registro.file);
    return f instanceof TFile ? f : null;
  }
  async cambiato(f: TFile) {
    if (this.nostra || f.path !== this.registro?.file) return;
    const prima = this.diversa;
    await this.guarda();
    if (this.diversa && !prima)
      new Notice("Mappa di Azgaar modificata: toccare per aggiornare le note.", 12000).messageEl.onclick = () =>
        this.p.finestraAzgaar();
    this.p.avvisa();
  }
  rinominato(f: TFile, prima: string) {
    if (this.registro?.file !== prima) return;
    this.registro.file = f.path;
    void this.scriviRegistro();
  }
  private async scriviRegistro() {
    await this.p.note.cartella("_gdr");
    await this.p.app.vault.adapter.write(REGISTRO, JSON.stringify(this.registro, null, 1));
  }
  private async scriviFile(path: string, contenuto: string) {
    const { vault } = this.p.app,
      f = vault.getAbstractFileByPath(path);
    this.nostra = true;
    try {
      if (f instanceof TFile) await vault.modify(f, contenuto);
      else await vault.create(path, contenuto);
    } finally {
      window.setTimeout(() => (this.nostra = false), 1500);
    }
  }

  // --- Note ---
  /** Note associate agli elementi della mappa. */
  note(): Map<string, Nota> {
    return new Map(this.p.indice.tutte().flatMap((n) => (testo(n.fm.azgaar) ? [[testo(n.fm.azgaar), n]] : [])));
  }
  /** Elementi importabili; sono esclusi i tipi dei pacchetti disattivati. */
  puo = (tipo: "cultura" | "divinita") => !!this.p.config.tipo(tipo);

  /** Crea il mondo dalla mappa. `fatte` riporta l'avanzamento. */
  async importa(a: Aperta, scelte: Scelte, fatte: Fatte): Promise<Esito> {
    const { p } = this;
    await p.note.cartella(CARTELLA);
    const map = eMap(a.contenuto),
      base = nomeFile(a.mappa.nome || a.nome) || "Mappa",
      path = `${CARTELLA}/${base}.${map ? "map" : "json"}`;
    await this.scriviFile(path, a.contenuto);
    this.registro = { file: path, impronta: impronta(a.contenuto), scelte, immagine: "", cose: {} };
    this.diversa = false;
    if (!p.dati.mondo && a.mappa.nome) await p.rinominaMondo(a.mappa.nome);
    const nn = nascite(a.mappa, scelte),
      esito = await this.semina(nn, fatte);
    await this.disegna(a.mappa, nn);
    await this.scriviRegistro();
    await this.collega();
    p.cambiato();
    return esito;
  }

  /** Crea e collega le note mancanti. Quelle esistenti restano invariate. */
  private async semina(nn: Nascita[], fatte: Fatte = () => {}): Promise<Esito> {
    const { p } = this,
      { cose } = this.registro!,
      gia = this.note();
    const occupati = new Set(
      p.app.vault
        .getMarkdownFiles()
        .filter((f) => !f.path.startsWith("_gdr/"))
        .map((f) => f.basename),
    );
    // Un'importazione interrotta riprende dalle note già create.
    for (const x of nn) {
      const nota = gia.get(x.id);
      if (nota) cose[x.id] ??= this.presa(x, nota.nome);
    }
    const mancano = nn.filter((x) => !gia.has(x.id) && !cose[x.id] && p.config.tipo(x.tipo)),
      libere = p.indice.tutte().filter((n) => !testo(n.fm.azgaar)),
      trovate = new Map<string, Nota>();
    // Associa le note esistenti con lo stesso nome, invece di crearne di nuove.
    for (const x of mancano) {
      const nome = nomeFile(x.nome).toLowerCase(),
        i = libere.findIndex(
          (n) =>
            n.tipo === x.tipo &&
            n.nome.toLowerCase() === nome &&
            (!testo(n.fm.genere) || !x.campi.genere || n.fm.genere === x.campi.genere),
        );
      if (i >= 0) trovate.set(x.id, libere.splice(i, 1)[0]!);
    }
    const nuove = mancano.filter((x) => !trovate.has(x.id)),
      nomi = nomiUnici(nuove, occupati);
    const chiama = (id: string) => (gia.get(id) ?? trovate.get(id))?.nome ?? nomi.get(id);
    for (const x of mancano) {
      const nota = trovate.get(x.id);
      if (!nota) continue;
      await p.note.cambiaFm(nota.file, (fm) => {
        // Compila i soli campi vuoti.
        for (const [k, v] of Object.entries({ azgaar: x.id, ...x.campi, ...this.inLegami(x, chiama) }))
          if (!pieno(fm[k])) fm[k] = v;
      });
      cose[x.id] = { ...this.presa(x, nota.nome), trovata: true };
    }
    let n = 0;
    for (const x of nuove) {
      const nome = nomi.get(x.id)!,
        legami = this.inLegami(x, chiama);
      const f = await p.note.crea(x.tipo, nome, { azgaar: x.id, ...x.campi, ...legami }, x.corpo);
      if (f && x.stemma)
        await p.stemmi.salva(
          { file: f, nome: f.basename, tipo: x.tipo, fm: { azgaar: x.id, ...x.campi, ...legami } },
          x.stemma,
        );
      // Il simbolo ricavato dallo stemma è considerato proveniente dalla mappa.
      cose[x.id] = this.presa(x, f?.basename ?? nome);
      fatte(++n, nuove.length);
      // Pausa periodica per aggiornare l'interfaccia.
      if (n % 8 === 0) await new Promise((ok) => window.setTimeout(ok, 0));
    }
    await this.aspetta([...nuove.map((x) => x.id), ...trovate.keys()]);
    return { nate: nuove.length, trovate: [...trovate.values()].map((x) => x.nome), cambiate: [], sparite: [] };
  }
  /** Attende l'indicizzazione delle nuove note. */
  private async aspetta(id: string[]) {
    for (let i = 0; i < 60; i++) {
      this.p.indice.scaduto();
      const ci = this.note();
      if (id.every((x) => ci.has(x))) return;
      await new Promise((ok) => window.setTimeout(ok, 150));
    }
  }
  private inLegami(x: Nascita, chiama: (id: string) => string | undefined): Dati {
    const out: Record<string, string[]> = {};
    for (const l of x.lega) {
      const nome = chiama(l.a);
      if (nome) (out[l.relazione] ??= []).push(`[[${nome}${l.motivo ? `|${l.motivo}` : ""}]]`);
    }
    return out;
  }
  private presa = (x: Nascita, nome: string): Presa => ({
    scritto: x.nome,
    nome,
    campi: x.campi,
    lega: x.lega.map(legame),
    ...(x.corpo && { corpo: x.corpo }),
    ...(x.dove && { dove: x.dove }),
  });

  /** Legge la mappa del vault per estendere l'importazione. */
  async aperta(): Promise<Aperta | string> {
    const f = this.file();
    return f ? this.leggi(f.name, await this.p.app.vault.readBinary(f)) : "File della mappa non trovato nel vault.";
  }
  /** Estende l'importazione. Le note esistenti restano invariate e quelle eliminate non sono ripristinate. */
  async prendi(scelte: Scelte, fatte: Fatte): Promise<Esito | string> {
    if (this.registro) this.registro.scelte = scelte;
    return this.aggiorna(fatte);
  }

  /** Aggiorna le note dopo una modifica della mappa, salvo i valori cambiati manualmente. */
  async aggiorna(fatte: Fatte = () => {}): Promise<Esito | string> {
    const { p } = this,
      f = this.file();
    if (!this.registro || !f) return "File della mappa non trovato nel vault.";
    const contenuto = await inChiaro(await p.app.vault.readBinary(f)).catch(() => ""),
      m = leggiMappa(contenuto);
    if (!m) return "File della mappa non leggibile: salvarlo di nuovo da Azgaar.";
    const { cose, scelte } = this.registro,
      nn = nascite(m, scelte, new Set(Object.keys(cose))),
      cambiate: string[] = [];
    // I nomi sono aggiornati per primi, perché usati nei nuovi collegamenti.
    const gia = this.note(),
      altri = new Set(p.app.vault.getMarkdownFiles().map((x) => x.basename)),
      dette = new Set<string>();
    const cambiata = (n: string) => void (dette.has(n) || (dette.add(n), cambiate.push(n)));
    const indietro = new Set<string>();
    for (const x of nn) {
      const nota = gia.get(x.id),
        prima = cose[x.id];
      // Se la mappa era aperta in Azgaar prima della modifica, il nome del plugin prevale ed è riscritto.
      if (prima?.era && prima.era === x.nome) {
        indietro.add(x.id);
        continue;
      }
      if (!nota || !prima || prima.scritto === x.nome || nota.nome !== prima.nome) continue;
      const nome = nomiUnici([x], new Set([...altri].filter((y) => y !== nota.nome))).get(x.id)!;
      if (nome === nota.nome) continue;
      await p.app.fileManager.renameFile(nota.file, `${nota.file.parent?.path ?? ""}/${nome}.md`.replace(/^\/+/, ""));
      altri.delete(nota.nome);
      altri.add(nome);
      cambiata(nome);
    }
    // Attende che Obsidian aggiorni i collegamenti.
    if (cambiate.length) await new Promise((ok) => window.setTimeout(ok, 1200));
    p.indice.scaduto();
    const { nate, trovate } = await this.semina(nn, fatte);
    const ora = this.note();
    for (const x of nn) {
      const nota = ora.get(x.id),
        prima = cose[x.id];
      if (!nota || !prima || !gia.has(x.id)) continue;
      const nuova = this.presa(x, nota.file.basename);
      let mossa = false;
      await p.note.cambiaFm(nota.file, (fm) => {
        for (const k of new Set([...Object.keys(prima.campi), ...Object.keys(x.campi)])) {
          // Aggiorna i soli valori ancora uguali a quelli originali.
          if (uguali(prima.campi[k], x.campi[k]) || !uguali(fm[k], prima.campi[k])) continue;
          if (x.campi[k] === undefined) delete fm[k];
          else fm[k] = x.campi[k];
          mossa = true;
        }
        const porta = (l: string) => {
          const [rel = "", a = "", motivo = ""] = l.split(">");
          return { rel: rel as IdRelazione, nota: ora.get(a), motivo };
        };
        for (const l of prima.lega.filter((y) => !nuova.lega.includes(y))) {
          const { rel, nota: altra } = porta(l),
            restano = lista(fm[rel]).filter(
              (v) => !altra || p.note.risolvi(destinazione(v), nota.file.path)?.path !== altra.file.path,
            );
          if (restano.length === lista(fm[rel]).length) continue;
          if (restano.length) fm[rel] = restano;
          else delete fm[rel];
          mossa = true;
        }
        for (const l of nuova.lega.filter((y) => !prima.lega.includes(y))) {
          const { rel, nota: altra, motivo } = porta(l);
          if (!altra || lista(fm[rel]).some((v) => p.note.risolvi(destinazione(v), nota.file.path) === altra.file))
            continue;
          const link = `[[${altra.nome}${motivo ? `|${motivo}` : ""}]]`,
            unica = p.config.modello.relazioni.find((r) => r.id === rel)?.unico.includes(nota.tipo);
          // Le relazioni uniche già presenti sono considerate una scelta manuale.
          if (unica && lista(fm[rel]).length) continue;
          fm[rel] = [...lista(fm[rel]), link];
          mossa = true;
        }
      });
      // Le descrizioni nuove o modificate sono aggiunte senza alterare il testo.
      if (x.corpo && x.corpo !== prima.corpo) {
        const { corpo } = x;
        await p.note.cambiaTesto(nota.file.path, (t) =>
          t.includes(corpo)
            ? t
            : prima.corpo && t.includes(prima.corpo)
              ? t.replace(prima.corpo, () => corpo)
              : `${t.trimEnd()}\n\n${corpo}\n`,
        );
        mossa = true;
      }
      const vecchia = indietro.has(x.id),
        detta = prima.frase && contenuto.includes(JSON.stringify(esc(prima.frase)).slice(1, -1));
      cose[x.id] = {
        ...nuova,
        ...(vecchia && { nome: x.nome }),
        ...(!vecchia && prima.era && { era: prima.era }),
        ...(detta && { frase: prima.frase }),
        ...(prima.trovata && { trovata: true }),
      };
      if (mossa) cambiata(nota.nome);
    }
    const ci = new Set(nn.map((x) => x.id)),
      sparite = Object.keys(cose)
        .flatMap((id) => (ci.has(id) ? [] : [ora.get(id)?.nome ?? ""]))
        .filter(Boolean);
    await this.disegna(m, nn);
    this.registro.impronta = impronta(contenuto);
    this.diversa = false;
    await this.scriviRegistro();
    await this.collega();
    p.cambiato();
    return { nate, trovate, cambiate, sparite };
  }

  // --- Aggiornamento della mappa ---
  /** Differenze tra le note e la mappa. */
  daRiportare(): Map<string, Ritocco> {
    const out = new Map<string, Ritocco>();
    for (const [id, n] of this.note()) {
      const presa = this.registro?.cose[id];
      if (!presa) continue;
      const nome =
          n.nome === presa.nome ? undefined : n.nome.replace(id.startsWith("terra:") ? /^Terre di / : /$^/, ""),
        frase = testo(n.fm.in_breve),
        sua = frase && frase !== testo(presa.campi.in_breve) && frase !== presa.frase ? frase : undefined;
      if (nome || sua !== undefined) out.set(id, { ...(nome && { nome }), ...(sua !== undefined && { frase: sua }) });
    }
    return out;
  }
  async riporta(): Promise<number | string> {
    const f = this.file(),
      r = this.registro;
    if (!f || !r) return "File della mappa non trovato nel vault.";
    const contenuto = await inChiaro(await this.p.app.vault.readBinary(f)),
      cambi = this.daRiportare(),
      esito = ritocca(contenuto, cambi);
    if (!esito)
      return "È possibile modificare solo un file .map: da Azgaar, salvare la mappa con «Save», poi «machine».";
    // Conserva una copia della versione precedente, con un'estensione che il plugin di Azgaar non considera una mappa.
    const copia = `${COPIE}/${f.basename} prima dei cambiamenti.map.bak`;
    await this.p.note.cartella(COPIE);
    await this.p.app.vault.adapter.write(copia, contenuto);
    await this.scriviFile(f.path, esito.file);
    const note = this.note();
    for (const [id, { nome, frase }] of cambi) {
      const presa = r.cose[id];
      // Registra il nuovo nome come corrente nella mappa.
      if (presa && frase !== undefined) presa.frase = frase;
      if (presa && nome) Object.assign(presa, { era: presa.scritto, nome: note.get(id)?.nome ?? nome, scritto: nome });
    }
    if (!this.diversa) r.impronta = impronta(esito.file);
    await this.scriviRegistro();
    this.p.avvisa();
    return esito.quanti;
  }

  // --- Plugin di Azgaar per Obsidian ---
  private get app() {
    return this.p.app as unknown as {
      plugins?: { enabledPlugins?: Set<string> };
      commands: { executeCommandById(id: string): boolean };
    };
  }
  /** Indica se il plugin di Azgaar è attivo. */
  get affiancabile(): boolean {
    return Platform.isDesktop && !!this.app.plugins?.enabledPlugins?.has(PLUGIN);
  }
  /** Scrive nelle note le proprietà con cui il plugin di Azgaar le associa agli elementi della mappa. */
  async collega(): Promise<void> {
    const numero = this.registro?.numero;
    if (!this.affiancabile || !numero) return;
    await this.riponiCopie();
    const note = this.note(),
      di = pagine(note.keys());
    for (const [id, n] of note) {
      const pagina = di.get(id);
      if (n.fm.fmg_id === pagina && (!pagina || n.fm.fmg_map === numero)) continue;
      await this.p.note.aggiorna(n.file, (fm) => {
        if (pagina) Object.assign(fm, { fmg_id: pagina, fmg_map: numero });
        else {
          delete fm.fmg_id;
          delete fm.fmg_map;
        }
      });
    }
  }
  /** Le copie con estensione `.map` potrebbero essere aperte al posto della mappa. */
  private async riponiCopie() {
    const { adapter } = this.p.app.vault;
    if (!(await adapter.exists(COPIE))) return;
    for (const x of (await adapter.list(COPIE)).files) {
      if (!/\.map$/i.test(x)) continue;
      if (await adapter.exists(`${x}.bak`)) await adapter.remove(`${x}.bak`);
      await adapter.rename(x, `${x}.bak`);
    }
  }
  /** Apre la mappa accanto alle note, nel riquadro del plugin di Azgaar. */
  async affianca(): Promise<string | null> {
    if (this.registro && !this.registro.numero) {
      const a = await this.aperta();
      if (typeof a === "string") return a;
      this.registro.numero = a.mappa.numero;
      await this.scriviRegistro();
    }
    if (!this.registro?.numero) return "Il plugin di Azgaar apre soltanto i file .map.";
    await this.collega();
    this.app.commands.executeCommandById(`${PLUGIN}:open-map`);
    return null;
  }

  /** Sostituisce la mappa del vault con il file selezionato. */
  async sostituisci(a: Aperta): Promise<string | null> {
    const f = this.file();
    if (!f) return "File della mappa non trovato nel vault.";
    await this.scriviFile(f.path, a.contenuto);
    await this.guarda();
    return null;
  }
  /** Indica se la nota è rimasta come importata: nome, campi, relazioni e testo. */
  private async intatta(n: Nota, presa: Presa | undefined): Promise<boolean> {
    if (!presa || presa.trovata || presa.nome !== n.nome) return false;
    const nostre = ["tipo", "azgaar", "fmg_id", "fmg_map", "stemma", "immagine", "image", "simbolo", "position"],
      legami = new Set<string>(this.p.config.modello.relazioni.map((x) => x.id));
    for (const [k, v] of Object.entries(n.fm)) {
      if (nostre.includes(k) || !pieno(v)) continue;
      if (legami.has(k)) {
        if (lista(v).length > presa.lega.filter((l) => l.startsWith(`${k}>`)).length) return false;
      } else if (!uguali(v, presa.campi[k])) return false;
    }
    const testo = (await this.p.app.vault.cachedRead(n.file))
      .replace(/^---\n[^]*?\n---/, "")
      .replace(/```[^]*?```/g, "");
    return testo.trim() === (presa.corpo ?? "");
  }
  /** Sposta nel cestino le note importate mai modificate e scollega le altre dalla mappa. */
  async togli(): Promise<{ tolte: number; rimaste: string[] }> {
    const { p } = this,
      r = this.registro!,
      rimaste: string[] = [];
    let tolte = 0;
    for (const [id, n] of this.note()) {
      if (await this.intatta(n, r.cose[id])) {
        const stemma = n.fm.stemma ? p.note.risolvi(n.fm.immagine, n.file.path) : null;
        await p.app.fileManager.trashFile(n.file);
        if (stemma?.extension === "svg") await p.app.fileManager.trashFile(stemma);
        tolte++;
      } else {
        await p.note.aggiorna(n.file, (fm) => {
          delete fm.azgaar;
          delete fm.fmg_id;
          delete fm.fmg_map;
        });
        rimaste.push(n.nome);
      }
    }
    const f = this.file();
    if (f) await p.app.fileManager.trashFile(f);
    this.registro = null;
    this.diversa = false;
    await p.app.vault.adapter.remove(REGISTRO).catch(() => {});
    p.cambiato();
    return { tolte, rimaste };
  }
  /** Esporta il file sul dispositivo, per aprirlo in Azgaar. */
  mostraFile() {
    const f = this.file(),
      app = this.p.app as unknown as { showInFolder?: (path: string) => void };
    if (f && Platform.isDesktop) app.showInFolder?.(f.path);
  }

  /** Distanza a piedi tra due luoghi, con la correzione per il percorso stradale. */
  strada(da: Nota[], a: Nota): { km: number; giorni: number } | null {
    const { misura, cose } = this.registro ?? {},
      dove = (n: Nota | undefined) => {
        const id = testo(n?.fm.azgaar);
        return id.startsWith("terra:") ? undefined : cose?.[id]?.dove;
      },
      qui = dove(da.find((n) => dove(n))),
      la = dove(a);
    if (!misura || !qui || !la) return null;
    const km = Math.hypot((la.x - qui.x) * misura[0], (la.y - qui.y) * misura[1]) * TORTUOSA;
    return { km: Number(km.toPrecision(2)), giorni: Math.max(1, Math.round(km / A_PIEDI)) };
  }

  // --- Rendering ---
  private misura(m: Mappa): [number, number] {
    const km = m.passo.quanto * (/^mi/i.test(m.passo.unita) ? 1.61 : 1);
    return [m.larga * km, m.alta * km];
  }
  /** Mappa del mondo con i luoghi: scena di Atlas o, in sua assenza, immagine. */
  private async disegna(m: Mappa, nn: Nascita[]) {
    const { p } = this,
      r = this.registro!,
      file = await p.notaMondo();
    r.misura = this.misura(m);
    r.anno = m.anno;
    r.numero = m.numero;
    if (!file || !m.terra) return;
    const atlas = !!p.atlas.api,
      immagine = await dipingi(m, nn, !atlas);
    if (!immagine) return;
    p.indice.scaduto();
    const mondo = p.indice.mondo() ?? { file, nome: file.basename, tipo: "mondo" as const, fm: {} },
      note = this.note(),
      posati = nn.flatMap((x): Posato[] => {
        const n = note.get(x.id);
        return n && x.dove && !x.id.startsWith("terra:")
          ? [{ path: n.file.path, icona: iconaDi(n.nome, n.fm), ...x.dove }]
          : [];
      });
    const alta = Math.round((LARGA * m.alta) / m.larga),
      ora = p.note.risolvi(mondo.fm.mappa, file.path);
    // Aggiorna la mappa esistente, conservando token, nebbia e segnaposti manuali.
    if (r.immagine && ora && (await p.atlas.ridisegna(ora, r.immagine, immagine, posati, LARGA, alta))) return;
    if (testo(mondo.fm.mappa) && !r.immagine) return void (await this.inVault(mondo, immagine, false));
    if (atlas) {
      const sfondo = await p.atlas.daDisegno(mondo, immagine, posati, LARGA, alta, {
        lungo: m.larga * m.passo.quanto,
        unita: m.passo.unita,
      });
      if (sfondo) r.immagine = sfondo;
      else await this.inVault(mondo, immagine, true);
    } else await this.inVault(mondo, immagine, true);
  }
  private async inVault(mondo: Nota, immagine: ArrayBuffer, sua: boolean) {
    const { vault, fileManager } = this.p.app,
      gia = this.registro!.immagine && vault.getAbstractFileByPath(this.registro!.immagine);
    if (gia instanceof TFile) return void (await vault.modifyBinary(gia, immagine));
    const f = await vault.createBinary(
      await fileManager.getAvailablePathForAttachment(`Mappa di ${mondo.nome}.webp`, mondo.file.path),
      immagine,
    );
    this.registro!.immagine = f.path;
    // Una mappa scelta dall'utente non viene sostituita; quella generata è salvata tra gli allegati.
    if (sua) await this.p.note.cambiaFm(mondo.file, (fm) => void (fm.mappa = this.p.note.link(f, mondo.file.path)));
    else new Notice(`Il mondo ha già una mappa: quella di Azgaar è in «${f.path}».`, 8000);
  }
}

/** Azgaar può salvare i file in formato compresso. */
async function inChiaro(dati: ArrayBuffer): Promise<string> {
  const b = new Uint8Array(dati);
  if (b[0] !== 0x1f || b[1] !== 0x8b) return new TextDecoder().decode(b);
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
}

/** Terra e regni dai dati; fiumi, strade, città e nomi in sovrapposizione. */
async function dipingi(m: Mappa, nn: Nascita[], conNomi: boolean): Promise<ArrayBuffer | null> {
  const w = LARGA,
    h = Math.round((LARGA * m.alta) / m.larga);
  const punti = colora(m, w, h);
  if (!punti || !m.terra) return null;
  const c = createEl("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!,
    k = w / m.larga,
    t = m.terra;
  g.putImageData(new ImageData(punti as Uint8ClampedArray<ArrayBuffer>, w, h), 0, 0);
  g.lineJoin = g.lineCap = "round";
  const linea = (pp: [number, number][]) => {
    g.beginPath();
    // Curva passante per i punti medi.
    pp.forEach(([x, y], i) => {
      const [nx, ny] = pp[i + 1] ?? [x, y];
      if (!i) g.moveTo(x * k, y * k);
      g.quadraticCurveTo(x * k, y * k, ((x + nx) / 2) * k, ((y + ny) / 2) * k);
    });
    g.stroke();
  };
  g.strokeStyle = "rgb(120 158 170 / 95%)";
  for (const f of m.fiumi) {
    const pp = f.celle.flatMap((i) => (t.p[i] ? [t.p[i]] : []));
    if (pp.length < 3) continue;
    g.lineWidth = Math.max(1.2, Math.min(5, 1 + pp.length / 14));
    linea(pp);
  }
  for (const s of m.strade) {
    if (/sea/i.test(s.tipo)) continue;
    const grande = /road|main/i.test(s.tipo);
    g.strokeStyle = grande ? "rgb(110 78 50 / 65%)" : "rgb(110 78 50 / 35%)";
    g.lineWidth = grande ? 1.8 : 1;
    g.setLineDash(grande ? [] : [5, 4]);
    linea(s.punti);
  }
  g.setLineDash([]);
  const importate = new Set(nn.map((x) => x.id));
  for (const x of m.citta) {
    const nostra = importate.has(`citta:${x.i}`),
      r = x.capitale ? 5 : nostra ? 3.6 : 1.8;
    g.beginPath();
    g.arc(x.x * k, x.y * k, r, 0, 7);
    g.fillStyle = nostra ? "#fdf8ea" : "rgb(70 54 40 / 70%)";
    g.fill();
    if (!nostra) continue;
    g.lineWidth = 1.6;
    g.strokeStyle = "#3a2c20";
    g.stroke();
  }
  const scrivi = (che: string, x: number, y: number, px: number, corsivo = false) => {
    g.font = `${corsivo ? "italic " : "600 "}${px}px Georgia, serif`;
    g.lineWidth = px / 4.5;
    g.strokeStyle = "rgb(250 244 228 / 85%)";
    g.fillStyle = "#33271c";
    g.strokeText(che, x, y);
    g.fillText(che, x, y);
  };
  g.textAlign = "center";
  g.textBaseline = "middle";
  const celleDi = new Map<number, number>();
  t.regno.forEach((r, i) => t.altezza[i]! >= MARE && celleDi.set(r, (celleDi.get(r) ?? 0) + 1));
  for (const x of m.regni) {
    if (!x.centro) continue;
    const px = Math.max(14, Math.min(44, Math.sqrt(celleDi.get(x.i) ?? 0) * 2.6));
    scrivi(x.nome, x.centro[0] * k, x.centro[1] * k, px);
  }
  if (conNomi) {
    g.textAlign = "left";
    for (const x of m.citta) if (importate.has(`citta:${x.i}`)) scrivi(x.nome, x.x * k + 8, x.y * k, 15, true);
  }
  const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/webp", 0.86));
  return blob ? blob.arrayBuffer() : null;
}
