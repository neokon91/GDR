// LA MAPPA DI AZGAAR e il mondo: nascono le note, e poi i due si tengono al passo. Il file sta nel vault, in chiaro; che cosa ne
// è stato preso l'ultima volta sta in `_gdr/azgaar.json`. Una cosa cambiata a mano nelle note vince sempre sulla mappa.
import { Notice, Platform, TFile } from "obsidian";
import { colora } from "../cuore/azgaar/disegno";
import { MARE } from "../cuore/azgaar/celle";
import { eMap, leggiMappa, type Mappa } from "../cuore/azgaar/mappa";
import { nascite, nomiUnici, type Nascita, type Scelte } from "../cuore/azgaar/nascite";
import { esc, ritocca, type Ritocco } from "../cuore/azgaar/ritorno";
import type { IdRelazione } from "../cuore/entita";
import { impronta } from "../cuore/impronta";
import { destinazione, nomeFile } from "../cuore/modello";
import { iconaDi, type Posato } from "../cuore/segnaposti";
import { lista, pieno, testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "./indice";

export const SITO = "https://azgaar.github.io/Fantasy-Map-Generator/";
const REGISTRO = "_gdr/azgaar.json",
  CARTELLA = "Mappe",
  LARGA = 2200,
  /** Chilometri in un giorno a piedi, a passo normale, e quanto una strada è più lunga della linea dritta. */
  A_PIEDI = 36,
  TORTUOSA = 1.25;

type Presa = {
  /** Come si chiama nella mappa, e come si chiama qui. */
  scritto: string;
  nome: string;
  campi: Dati;
  lega: string[];
  /** La nota della mappa: se cambia là, si aggiunge qui. */
  corpo?: string;
  /** Il nome che la mappa aveva prima del nostro. */
  era?: string;
  /** La nota c'era prima della mappa. */
  trovata?: boolean;
  /** La frase nostra che la mappa ha già. */
  frase?: string;
  dove?: { x: number; y: number };
};
type Registro = {
  file: string;
  impronta: number;
  scelte: Scelte;
  immagine: string;
  /** Quanto è larga e alta la mappa, in chilometri. */
  misura?: [number, number];
  cose: Record<string, Presa>;
};
type Fatte = (n: number, di: number) => void;
export type Aperta = { nome: string; contenuto: string; mappa: Mappa };
/** `trovate`: c'erano già con lo stesso nome, e si sono legate alla mappa. */
export type Esito = { nate: number; trovate: string[]; cambiate: string[]; sparite: string[] };

const legame = (l: Nascita["lega"][number]) => [l.relazione, l.a, l.motivo ?? ""].join(">");
const uguali = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export class Azgaar {
  registro: Registro | null = null;
  /** Il file sul disco non è più quello letto l'ultima volta. */
  diversa = false;
  /** Lo stiamo scrivendo noi: non è una novità. */
  private nostra = false;
  constructor(private p: Nucleo) {}

  // --- Il file ---
  /** Legge un file scelto dal computer; dice in italiano perché non va bene. */
  async leggi(nome: string, dati: ArrayBuffer): Promise<Aperta | string> {
    const contenuto = await inChiaro(dati).catch(() => ""),
      mappa = leggiMappa(contenuto);
    if (!mappa)
      return "Questo file non è una mappa di Azgaar. Dal suo sito: «Save», poi «machine», e scegli il file che finisce con .map.";
    if (!mappa.regni.length && !mappa.citta.length) return "In questa mappa non ci sono né regni né città.";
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
  /** Se la mappa nel vault è cambiata da quando l'abbiamo letta. */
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
      new Notice("La mappa di Azgaar è cambiata: tocca qui per aggiornare le note.", 12000).messageEl.onclick = () =>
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

  // --- Le note ---
  /** Le note nate dalla mappa, per la cosa che sono. */
  note(): Map<string, Nota> {
    return new Map(this.p.indice.tutte().flatMap((n) => (testo(n.fm.azgaar) ? [[testo(n.fm.azgaar), n]] : [])));
  }
  /** Quello che si può importare: i tipi di un pacchetto spento non ci sono. */
  puo = (tipo: "cultura" | "divinita") => !!this.p.config.tipo(tipo);

  /** Il mondo nasce dalla mappa. `fatte` dice a che punto è. */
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
    p.cambiato();
    return esito;
  }

  /** Crea le note che mancano, e le lega. Quelle che ci sono già non si toccano. */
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
    // Un'importazione interrotta riprende da dove era: le note già nate contano come prese.
    for (const x of nn) {
      const nota = gia.get(x.id);
      if (nota) cose[x.id] ??= this.presa(x, nota.nome);
    }
    const mancano = nn.filter((x) => !gia.has(x.id) && !cose[x.id] && p.config.tipo(x.tipo)),
      libere = p.indice.tutte().filter((n) => !testo(n.fm.azgaar)),
      trovate = new Map<string, Nota>();
    // Chi ha disegnato il suo mondo ha già le note: la capitale è quella, non un'altra con lo stesso nome.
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
        // Si riempie quello che è vuoto; quello che c'è scritto resta.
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
      // Lo stemma ha già detto il simbolo: vale come scritto dalla mappa.
      cose[x.id] = this.presa(x, f?.basename ?? nome);
      fatte(++n, nuove.length);
      // Ogni tanto si lascia respirare lo schermo, o il conto non si vede salire.
      if (n % 8 === 0) await new Promise((ok) => window.setTimeout(ok, 0));
    }
    await this.aspetta([...nuove.map((x) => x.id), ...trovate.keys()]);
    return { nate: nuove.length, trovate: [...trovate.values()].map((x) => x.nome), cambiate: [], sparite: [] };
  }
  /** Obsidian rilegge le note un attimo dopo che sono nate. */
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

  /** La mappa del vault, per sceglierne ancora. */
  async aperta(): Promise<Aperta | string> {
    const f = this.file();
    return f
      ? this.leggi(f.name, await this.p.app.vault.readBinary(f))
      : "Non trovo più il file della mappa nel vault.";
  }
  /** Altri regni, altre città: quello che c'è resta, e quello che qualcuno ha cancellato non torna. */
  async prendi(scelte: Scelte, fatte: Fatte): Promise<Esito | string> {
    if (this.registro) this.registro.scelte = scelte;
    return this.aggiorna(fatte);
  }

  /** La mappa è cambiata: le note la seguono, tranne dove qualcuno ha già scritto altro. */
  async aggiorna(fatte: Fatte = () => {}): Promise<Esito | string> {
    const { p } = this,
      f = this.file();
    if (!this.registro || !f) return "Non trovo più il file della mappa nel vault.";
    const contenuto = await inChiaro(await p.app.vault.readBinary(f)).catch(() => ""),
      m = leggiMappa(contenuto);
    if (!m) return "Il file della mappa non si legge più: salvalo di nuovo da Azgaar.";
    const { cose, scelte } = this.registro,
      nn = nascite(m, scelte, new Set(Object.keys(cose))),
      cambiate: string[] = [];
    // Prima i nomi: i legami che nascono dopo si scrivono con quelli giusti.
    const gia = this.note(),
      altri = new Set(p.app.vault.getMarkdownFiles().map((x) => x.basename)),
      dette = new Set<string>();
    const cambiata = (n: string) => void (dette.has(n) || (dette.add(n), cambiate.push(n)));
    const indietro = new Set<string>();
    for (const x of nn) {
      const nota = gia.get(x.id),
        prima = cose[x.id];
      // La mappa salvata era aperta da prima che ci scrivessimo il nome nuovo: vale il nostro, e si riporta un'altra volta.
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
    // Obsidian aggiorna i link nelle altre note un attimo dopo.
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
          // Solo quello che è rimasto come l'aveva scritto la mappa.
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
          // Chi può averne una sola e ne ha già un'altra l'ha scelta a mano.
          if (unica && lista(fm[rel]).length) continue;
          fm[rel] = [...lista(fm[rel]), link];
          mossa = true;
        }
      });
      // Una descrizione scritta o cambiata là si aggiunge qui, senza toccare quello che c'è.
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
    p.cambiato();
    return { nate, trovate, cambiate, sparite };
  }

  // --- Il ritorno ---
  /** Che cosa è cambiato nelle note rispetto a quello che dice la mappa. */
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
    if (!f || !r) return "Non trovo più il file della mappa nel vault.";
    const contenuto = await inChiaro(await this.p.app.vault.readBinary(f)),
      cambi = this.daRiportare(),
      esito = ritocca(contenuto, cambi);
    if (!esito) return "Si può riscrivere solo un file .map: da Azgaar salva la mappa con «Save», poi «machine».";
    // Quella di prima resta, nel caso.
    const copia = `_gdr/copie/${f.basename} prima dei cambiamenti.map`;
    await this.p.note.cartella("_gdr/copie");
    await this.p.app.vault.adapter.write(copia, contenuto);
    await this.scriviFile(f.path, esito.file);
    const note = this.note();
    for (const [id, { nome, frase }] of cambi) {
      const presa = r.cose[id];
      // Da adesso la mappa lo chiama così anche lei.
      if (presa && frase !== undefined) presa.frase = frase;
      if (presa && nome) Object.assign(presa, { era: presa.scritto, nome: note.get(id)?.nome ?? nome, scritto: nome });
    }
    if (!this.diversa) r.impronta = impronta(esito.file);
    await this.scriviRegistro();
    this.p.avvisa();
    return esito.quanti;
  }

  /** Il file cambiato arriva dal computer: prende il posto di quello nel vault. */
  async sostituisci(a: Aperta): Promise<string | null> {
    const f = this.file();
    if (!f) return "Non trovo più il file della mappa nel vault.";
    await this.scriviFile(f.path, a.contenuto);
    await this.guarda();
    return null;
  }
  /** È ancora come l'ha scritta la mappa: stesso nome, stessi campi, nessun legame o testo in più. */
  private async intatta(n: Nota, presa: Presa | undefined): Promise<boolean> {
    if (!presa || presa.trovata || presa.nome !== n.nome) return false;
    const nostre = ["tipo", "azgaar", "stemma", "immagine", "image", "simbolo", "position"],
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
  /** Quello che la mappa ha fatto nascere e nessuno ha toccato va nel cestino; il resto resta, slegato dalla mappa. */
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
        await p.note.aggiorna(n.file, (fm) => void delete fm.azgaar);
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
  /** Il file nella cartella del computer, per riaprirlo da Azgaar. */
  mostraFile() {
    const f = this.file(),
      app = this.p.app as unknown as { showInFolder?: (path: string) => void };
    if (f && Platform.isDesktop) app.showInFolder?.(f.path);
  }

  /** Quanto c'è da camminare fra due posti della mappa: la linea dritta, più quello che ci aggiungono le strade. */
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

  // --- Il disegno ---
  private misura(m: Mappa): [number, number] {
    const km = m.passo.quanto * (/^mi/i.test(m.passo.unita) ? 1.61 : 1);
    return [m.larga * km, m.alta * km];
  }
  /** La mappa del mondo, coi luoghi al loro posto: una scena di Atlas, o un'immagine se Atlas non c'è. */
  private async disegna(m: Mappa, nn: Nascita[]) {
    const { p } = this,
      r = this.registro!,
      file = await p.notaMondo();
    r.misura = this.misura(m);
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
    // La mappa che c'è si ridisegna sul posto: pedine, nebbia e segnaposti messi a mano restano.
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
    // Il mondo ha già una mappa sua: la nuova si trova fra gli allegati, ma non la scalza.
    if (sua) await this.p.note.cambiaFm(mondo.file, (fm) => void (fm.mappa = this.p.note.link(f, mondo.file.path)));
    else new Notice(`Il mondo ha già una mappa: quella di Azgaar è in «${f.path}».`, 8000);
  }
}

/** Azgaar salva anche compresso. */
async function inChiaro(dati: ArrayBuffer): Promise<string> {
  const b = new Uint8Array(dati);
  if (b[0] !== 0x1f || b[1] !== 0x8b) return new TextDecoder().decode(b);
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
}

/** Terra e regni dai dati; sopra, fiumi, strade, città e nomi. */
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
    // Per il punto di mezzo fra due: la linea curva invece di spezzarsi.
    pp.forEach(([x, y], i) => {
      const [nx, ny] = pp[i + 1] ?? [x, y];
      if (!i) g.moveTo(x * k, y * k);
      g.quadraticCurveTo(x * k, y * k, ((x + nx) / 2) * k, ((y + ny) / 2) * k);
    });
    g.stroke();
  };
  g.strokeStyle = "rgb(120 158 170 / 95%)";
  for (const f of m.fiumi) {
    const pp = f.celle.flatMap((i) => (t.p[i] ? [t.p[i]!] : []));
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
