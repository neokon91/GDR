/**
 * @file Indice del mondo ricavato dalla cache di Obsidian: note per tipo, relazioni in entrambe le direzioni,
 * citazioni e nomi privi di nota.
 */
import type { App, TFile } from "obsidian";
import { delleNote } from "../cuore/campagne";
import { piano } from "../cuore/catalogo";
import { nonCePiu } from "../cuore/conseguenze";
import { stadio, type Stadio } from "../cuore/crescita";
import type { IdTipo } from "../cuore/entita";
import { originaleDi } from "../cuore/integrita";
import { lacune } from "../cuore/lacune";
import { citati } from "../cuore/meccaniche";
import {
  campoFrase,
  destinazione,
  finito,
  leggibile,
  motivo,
  nomeDa,
  type Modello,
  type Relazione,
} from "../cuore/modello";
import { estratto, nominati } from "../cuore/ricerca";
import { leggiOrologio, ogniQuantiAnni, type Orologio } from "../cuore/tempo";
import { lista, numero, perNome, pieno, testo, type Dati } from "../cuore/valori";

export type Nota = {
  file: TFile;
  nome: string;
  tipo: IdTipo;
  /** Proprietà viste dalla campagna attiva, che fornisce i valori relativi al gruppo. */
  fm: Dati;
  /** Appartiene a un'altra campagna. */
  altrui?: boolean;
  /** Stato con una data futura rispetto alla campagna attiva. */
  futuro?: { stato: string; dal: string };
};
/** Risultato di ricerca nel testo, con la riga corrispondente. */
export type Trovata = { nota: Nota; riga: string };
export type Legame = {
  relazione: Relazione;
  inversa: boolean;
  etichetta: string;
  altra: Nota | null;
  link: string;
  /** Dettaglio della relazione: «capitano, fino al 1015». */
  motivo: string;
  /** Relazione conclusa: «ex guardia» o termine già trascorso. */
  finito: boolean;
  da: TFile;
};

export class Indice {
  private memoria: { note: Map<string, Nota>; entranti: Map<string, Legame[]>; campagna: Nota | null } | null = null;
  constructor(
    private app: App,
    private modello: () => Modello,
    /** Indica se la data è trascorsa; `true` in assenza di calendario o data corrente. */
    private passata: (data: string) => boolean = () => true,
    /** Campagna attiva e relativa data. */
    private gioco: () => { campagna: string; oggi: string } = () => ({ campagna: "", oggi: "" }),
  ) {}
  /** Versione dell'indice, usata per invalidare le cache. */
  lettura = 0;
  scaduto() {
    this.lettura++;
    this.memoria = null;
  }

  /**
   * Ultime proprietà valide di ogni nota. Dopo una scrittura la cache di Obsidian è temporaneamente vuota: senza questa
   * copia la scheda verrebbe smontata, con perdita del cursore.
   */
  private lette = new WeakMap<TFile, Dati | undefined>();
  private leggi() {
    if (this.memoria) return this.memoria;
    const tipi = new Map(this.modello().tipi.map((t): [string, IdTipo] => [t.id, t.id]));
    const note = new Map<string, Nota>();
    for (const file of this.app.vault.getMarkdownFiles()) {
      if (file.path.startsWith("_gdr/")) continue;
      // Le copie in conflitto sono escluse e gestite separatamente.
      if (originaleDi(file.path, (x) => !!this.app.vault.getFileByPath(x))) continue;
      const letta = this.app.metadataCache.getFileCache(file);
      const fm = letta ? letta.frontmatter : this.lette.get(file);
      this.lette.set(file, fm);
      const tipo = tipi.get(testo(fm?.tipo));
      if (fm && tipo) note.set(file.path, { file, nome: file.basename, tipo, fm });
    }
    const campagna = this.sovrapponi(note);
    const entranti = new Map<string, Legame[]>();
    for (const n of note.values())
      for (const l of this.uscenti(n, note)) {
        if (!l.altra) continue;
        const di = entranti.get(l.altra.file.path) ?? [];
        di.push({ ...l, inversa: true, etichetta: nomeDa(l.relazione, n.tipo, true), altra: n });
        entranti.set(l.altra.file.path, di);
      }
    return (this.memoria = { note, entranti, campagna });
  }
  /** Applica alle note i valori della campagna attiva. */
  private sovrapponi(note: Map<string, Nota>): Nota | null {
    const { campagna, oggi } = this.gioco();
    const tutte = [...note.values()].filter((n) => n.tipo === "campagna");
    const scelta = tutte.find((n) => n.file.path === campagna) ?? tutte.sort(perNome)[0];
    const trova = (link: string, da: string) =>
      (link && this.app.metadataCache.getFirstLinkpathDest(link, da)?.path) || null;
    const scala =
      this.modello()
        .tipi.find((t) => t.id === "personaggio")
        ?.campi.find((c) => c.chiave === "atteggiamento")
        ?.opzioni.map((o) => o.valore) ?? [];
    const dice = scelta ? delleNote(scelta.fm, scala, (l) => trova(l, scelta.file.path)) : new Map<string, Dati>();
    for (const n of note.values()) {
      const suo = dice.get(n.file.path);
      if (suo) n.fm = { ...n.fm, ...suo };
      if (scelta && n.fm.campagna !== undefined && n.tipo !== "campagna") {
        const di = lista(n.fm.campagna).flatMap((v) => trova(destinazione(v), n.file.path) ?? []);
        n.altrui = di.length > 0 && !di.includes(scelta.file.path);
      }
      const dal = testo(n.fm.stato_dal);
      if (dal && testo(n.fm.stato) && !this.passata(dal)) {
        n.futuro = { stato: testo(n.fm.stato), dal };
        n.fm = { ...n.fm };
        delete n.fm.stato;
      }
    }
    // La data corrente è gestita dal plugin; la nota della campagna ne conserva una copia.
    if (scelta && oggi) scelta.fm = { ...scelta.fm, oggi };
    return scelta ?? null;
  }
  /** Campagna attiva; `null` se assente. */
  campagna(): Nota | null {
    return this.leggi().campagna;
  }

  private uscenti(n: Nota, note: Map<string, Nota>): Legame[] {
    const out: Legame[] = [];
    for (const relazione of this.modello().relazioni)
      for (const v of lista(n.fm[relazione.id])) {
        const link = destinazione(v);
        if (!link) continue;
        const f = this.app.metadataCache.getFirstLinkpathDest(link, n.file.path);
        out.push({
          relazione,
          inversa: false,
          etichetta: nomeDa(relazione, n.tipo, false),
          altra: (f && note.get(f.path)) || null,
          link,
          motivo: motivo(v),
          finito: finito(motivo(v), this.passata),
          da: n.file,
        });
      }
    return out;
  }

  private usatiDi: { per: unknown; campi: Map<string, Set<string>> } = { per: null, campi: new Map() };
  /** Campi compilati in almeno una nota del tipo. */
  usati(tipo: IdTipo): ReadonlySet<string> {
    const per = this.leggi();
    if (this.usatiDi.per !== per) this.usatiDi = { per, campi: new Map() };
    const gia = this.usatiDi.campi.get(tipo);
    if (gia) return gia;
    const ora = new Set(this.diTipo(tipo).flatMap((n) => Object.keys(n.fm).filter((k) => pieno(n.fm[k]))));
    this.usatiDi.campi.set(tipo, ora);
    return ora;
  }

  /** Lunghezza del testo, esclusi proprietà e blocchi, ricavata dalla cache senza leggere il file. */
  lettere(n: Nota): number {
    return (this.app.metadataCache.getFileCache(n.file)?.sections ?? [])
      .filter((s) => !["yaml", "code"].includes(s.type))
      .reduce((somma, s) => somma + s.position.end.offset - s.position.start.offset, 0);
  }
  /** Livello di completamento di una voce. */
  stadio(n: Nota): Stadio {
    const tipo = this.modello().tipi.find((t) => t.id === n.tipo),
      prima = tipo ? campoFrase(tipo) : "",
      domande = tipo?.voce?.domande ?? [];
    return stadio({
      testo: this.lettere(n),
      frase: testo(n.fm[prima]) !== "",
      risposte: domande.filter((d) => d.campo !== prima && (testo(n.fm[d.campo]) || lista(n.fm[d.campo]).length))
        .length,
      // Il mondo non ha relazioni proprie.
      legami: tipo?.uno ? this.tutte().length : this.legami(n).length,
    });
  }
  /** Riga descrittiva negli elenchi. */
  frase(n: Nota): string {
    const tipo = this.modello().tipi.find((t) => t.id === n.tipo);
    for (const k of [tipo ? campoFrase(tipo) : "", "ruolo", "genere"]) {
      const c = tipo?.campi.find((c) => c.chiave === k),
        t = c ? leggibile(c, n.fm[k]) : "";
      if (t) return t;
    }
    return "";
  }
  /** Voci incomplete, ordinate per numero di relazioni. */
  abbozzi(): Nota[] {
    const voci = new Set(
      this.modello()
        .tipi.filter((t) => t.voce)
        .map((t) => t.id),
    );
    return (
      this.tutte()
        .filter((n) => voci.has(n.tipo) && !n.altrui && (n.tipo !== "campagna" || n === this.campagna()))
        // I personaggi giocanti sono esclusi.
        .filter((n) => n.fm.genere !== "giocante")
        .filter((n) => this.stadio(n) === "abbozzo" && !nonCePiu(n.fm.stato))
        .map((n) => ({ n, peso: n.tipo === "mondo" ? Infinity : this.legami(n).length }))
        .sort((a, b) => (b.peso === a.peso ? 0 : b.peso - a.peso) || b.n.file.stat.mtime - a.n.file.stat.mtime)
        .map((x) => x.n)
    );
  }
  /** Note che contengono tutte le parole cercate nel testo o nella scheda. */
  async cercaNelTesto(q: string, quante = 30): Promise<Trovata[]> {
    if (q.trim().length < 3) return [];
    const out: Trovata[] = [];
    for (const nota of this.tutte()) {
      const riga = estratto(await this.app.vault.cachedRead(nota.file), q);
      if (riga) out.push({ nota, riga });
      if (out.length >= quante) break;
    }
    return out;
  }
  /** Note nominate nel testo senza collegamento e non citate altrove nella stessa nota. */
  async nominate(n: Nota): Promise<{ nota: Nota; nome: string }[]> {
    const t = await this.app.vault.cachedRead(n.file);
    const citate = new Set(Object.keys(this.app.metadataCache.resolvedLinks[n.file.path] ?? {}));
    const chi = new Map<string, Nota>();
    for (const x of this.tutte())
      if (x.file !== n.file && x.tipo !== "sessione" && !citate.has(x.file.path))
        for (const nome of [x.nome, ...lista(x.fm.aliases).map(testo)]) if (nome && !chi.has(nome)) chi.set(nome, x);
    const visti = new Set<Nota>();
    return nominati(t, [...chi.keys()]).flatMap((nome) => {
      const nota = chi.get(nome)!;
      if (visti.has(nota)) return [];
      visti.add(nota);
      return [{ nota, nome }];
    });
  }
  tutte(): Nota[] {
    return [...this.leggi().note.values()];
  }
  nota(path: string): Nota | null {
    return this.leggi().note.get(path) ?? null;
  }
  /** Note che contengono le parole nel nome o negli `aliases`, con priorità alle corrispondenze iniziali. */
  cerca(q: string, tipi?: Set<string>): Nota[] {
    const c = piano(q);
    const parole = c.split(/\s+/).filter(Boolean);
    const out: [number, Nota][] = [];
    for (const n of this.tutte()) {
      if (tipi && !tipi.has(n.tipo)) continue;
      const nomi = [n.nome, ...lista(n.fm.aliases).map(testo)].map(piano);
      const i = nomi.findIndex((x) => parole.every((p) => x.includes(p)));
      // Le sessioni sono in fondo, perché contengono il nome della campagna.
      const dopo = n.tipo === "sessione" || n.tipo === "scontro" ? 3 : 0;
      if (i >= 0) out.push([nomi.some((x) => x === c) ? 0 : dopo + (nomi.some((x) => x.startsWith(c)) ? 1 : 2), n]);
    }
    return out.sort((a, b) => a[0] - b[0] || perNome(a[1], b[1])).map(([, n]) => n);
  }
  /** Risolve un nome parziale se la corrispondenza è unica, per parole intere: «Tullia» per Tullia Ferro. */
  intesa(q: string, tipi: Set<IdTipo>): Nota | undefined {
    const parole = (t: string) =>
        piano(t)
          .split(/[^\p{L}\p{N}]+/u)
          .filter(Boolean),
      scritte = parole(q),
      sue = this.cerca(q, tipi).filter((n) => scritte.length && scritte.every((x) => parole(n.nome).includes(x)));
    return sue.find((n) => piano(n.nome) === piano(q.trim())) ?? (sue.length === 1 ? sue[0] : undefined);
  }
  /** Nota del mondo, se presente. */
  mondo(): Nota | null {
    return this.diTipo("mondo")[0] ?? null;
  }
  /** Come `diTipo`, escluse le note di altre campagne. */
  alTavolo(tipo: IdTipo): Nota[] {
    return this.diTipo(tipo).filter((n) => !n.altrui);
  }
  diTipo(tipo: IdTipo): Nota[] {
    return this.tutte().filter((n) => n.tipo === tipo);
  }
  recenti(quante: number): Nota[] {
    return this.tutte()
      .filter((n) => n.tipo !== "mondo")
      .sort((a, b) => b.file.stat.mtime - a.file.stat.mtime)
      .slice(0, quante);
  }

  /** Relazioni della nota nelle due direzioni. Quelle simmetriche indicate da entrambe compaiono una sola volta. */
  legami(n: Nota): Legame[] {
    const { note, entranti } = this.leggi(),
      miei = this.uscenti(n, note);
    const chiave = (l: Legame) => `${l.etichetta}|${l.altra?.file.path ?? l.link}`;
    const visti = new Set(miei.map(chiave));
    return [...miei, ...(entranti.get(n.file.path) ?? []).filter((l) => !visti.has(chiave(l)))];
  }

  /** Note raggiungibili percorrendo la relazione, dalla più vicina. */
  catena(n: Nota, r: Relazione): Nota[] {
    const { note } = this.leggi(),
      out: Nota[] = [];
    let strato = [n];
    while (strato.length) {
      strato = strato
        .flatMap((x) => this.uscenti(x, note))
        .flatMap((l) => (l.relazione.id === r.id && l.altra ? [l.altra] : []))
        .filter((x, i, tutte) => !out.includes(x) && tutte.indexOf(x) === i);
      out.push(...strato);
    }
    return out;
  }

  /** Note citate nel testo e prive di relazione. */
  citate(n: Nota): Nota[] {
    const legate = new Set(this.legami(n).map((l) => l.altra?.file.path)),
      out = new Map<string, Nota>();
    // Comprende i collegamenti interni ai valori delle proprietà, non indicizzati da Obsidian.
    const nellaScheda = JSON.stringify(n.fm).match(/\[\[[^\]]+\]\]/g) ?? [];
    const nelTesto = (this.app.metadataCache.getFileCache(n.file)?.links ?? []).map((l) => `[[${l.link}]]`);
    for (const l of [...nelTesto, ...nellaScheda]) {
      const f = this.app.metadataCache.getFirstLinkpathDest(destinazione(l), n.file.path);
      const altra = f && this.nota(f.path);
      if (altra && altra.file.path !== n.file.path && !legate.has(altra.file.path)) out.set(altra.file.path, altra);
    }
    return [...out.values()];
  }

  /** Nomi citati privi di nota, per numero di citazioni. */
  daScrivere(): { nome: string; volte: number }[] {
    const conta = new Map<string, number>(),
      { note } = this.leggi();
    for (const [da, verso] of Object.entries(this.app.metadataCache.unresolvedLinks)) {
      if (!note.has(da)) continue;
      // Obsidian interpreta «[[Magda]] mente, nella [[Casa]]» come un unico collegamento; i due nomi sono conteggiati
      // più avanti.
      for (const [nome, n] of Object.entries(verso))
        if (nome && !nome.includes("]]")) conta.set(nome, (conta.get(nome) ?? 0) + n);
    }
    // I collegamenti interni a una frase nelle proprietà non sono indicizzati da Obsidian.
    for (const n of note.values())
      for (const l of new Set(JSON.stringify(n.fm).match(/\[\[[^\]]+\]\]/g) ?? [])) {
        const nome = destinazione(l);
        if (nome && !conta.has(nome) && !this.app.metadataCache.getFirstLinkpathDest(nome, n.file.path))
          conta.set(nome, 1);
      }
    return [...conta].map(([nome, volte]) => ({ nome, volte })).sort((a, b) => b.volte - a.volte || perNome(a, b));
  }

  /** Note con un orologio, dalle più vicine al completamento. */
  orologi(): { nota: Nota; orologio: Orologio }[] {
    const possono = new Set(
      this.modello()
        .tipi.filter((t) => t.orologio)
        .map((t) => t.id),
    );
    return this.tutte()
      .filter((n) => !n.altrui)
      .flatMap((nota) => {
        const orologio = possono.has(nota.tipo) ? leggiOrologio(nota.fm) : null;
        return orologio ? [{ nota, orologio }] : [];
      })
      .sort((a, b) => b.orologio.passi / b.orologio.totali - a.orologio.passi / a.orologio.totali);
  }
  /** Indizi citati in un testo, senza ripetizioni. */
  indiziIn(frase: string, da: string): Nota[] {
    const trovati = citati(frase).flatMap((l) => {
      const f = this.app.metadataCache.getFirstLinkpathDest(destinazione(l), da),
        n = f && this.nota(f.path);
      return n?.tipo === "indizio" ? [n] : [];
    });
    return [...new Set(trovati)];
  }
  /** Informazioni mancanti per iniziare a giocare. */
  daCompletare(senzaNumeri: (n: Nota) => boolean = () => false, isolate: (n: Nota) => number = () => 0) {
    const orologi = new Map(this.orologi().map((x) => [x.nota.file.path, x.orologio]));
    return lacune(
      this.tutte()
        .filter((n) => !n.altrui)
        .map((n) => ({
          ...n,
          orologio: orologi.get(n.file.path) ?? null,
          senzaNumeri: senzaNumeri(n),
          isolate: isolate(n),
          indizi: (frase: string) => this.indiziIn(frase, n.file.path).length,
          legami: this.legami(n).map((l) => ({
            id: l.relazione.id,
            inversa: l.inversa,
            tipo: l.altra?.tipo ?? "",
          })),
        })),
    );
  }
  /** Personaggi giocanti. */
  gruppo(): Nota[] {
    return this.alTavolo("personaggio")
      .filter((n) => n.fm.genere === "giocante")
      .sort(perNome);
  }
  /** Personaggi non giocanti e creature che viaggiano con il gruppo. */
  compagni(): Nota[] {
    return this.tutte()
      .filter((n) => n.fm.compagno === true && !n.altrui && n.fm.genere !== "giocante" && !nonCePiu(n.fm.stato))
      .sort(perNome);
  }
  /**
   * Note con un atteggiamento verso il gruppo, dal più ostile. Sono escluse quelle neutrali o in uno stato definitivo.
   */
  versoIlGruppo(): { come: string; note: Nota[] }[] {
    const scelta = this.modello()
      .tipi.find((t) => t.id === "personaggio")
      ?.campi.find((c) => c.chiave === "atteggiamento");
    return (scelta?.opzioni ?? [])
      .filter((o) => o.valore !== "neutrale")
      .map((o) => ({
        come: o.nome,
        note: this.tutte().filter((n) => n.fm.atteggiamento === o.valore && !nonCePiu(n.fm.stato)),
      }))
      .filter((x) => x.note.length > 0);
  }
  /** Note con una data, secondo la proprietà prevista dal tipo. */
  nelTempo(): (Nota & { data: string; scade: boolean; anni: number })[] {
    const quando = new Map(this.modello().tipi.map((t) => [t.id, t.data]));
    return this.tutte().flatMap((n) => {
      const campo = quando.get(n.tipo);
      const anni = n.tipo === "evento" && n.fm.genere === "ricorrenza" ? ogniQuantiAnni(n.fm.frequenza) : 0;
      return campo ? [{ ...n, data: testo(n.fm[campo]), scade: n.tipo === "missione", anni }] : [];
    });
  }

  ultimaSessione(): Nota | null {
    return this.alTavolo("sessione").sort((a, b) => (numero(b.fm.numero) ?? 0) - (numero(a.fm.numero) ?? 0))[0] ?? null;
  }
}
