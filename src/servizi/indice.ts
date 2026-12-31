// INDICE: il mondo letto dalla cache di Obsidian. Niente plugin di query: note per tipo, legami nei
// due versi, citazioni senza relazione, nomi scritti fra [[ ]] che non hanno ancora una nota.
import type { App, TFile } from "obsidian";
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
import type { IdTipo } from "../cuore/entita";
import { delleNote } from "../cuore/campagne";
import { piano } from "../cuore/catalogo";
import { nonCePiu } from "../cuore/conseguenze";
import { originaleDi } from "../cuore/integrita";
import { lacune } from "../cuore/lacune";
import { leggiOrologio, type Orologio, ogniQuantiAnni } from "../cuore/tempo";
import { estratto, nominati } from "../cuore/ricerca";
import { stadio, type Stadio } from "../cuore/crescita";
import { citati } from "../cuore/meccaniche";
import { lista, numero, perNome, pieno, testo, type Dati } from "../cuore/valori";

export type Nota = {
  file: TFile;
  nome: string;
  tipo: IdTipo;
  /** Le proprietà come le vede la campagna che si gioca: quello che riguarda il gruppo viene dalla sua nota. */
  fm: Dati;
  /** È di un'altra campagna: al tavolo non c'entra. */
  altrui?: boolean;
  /** Uno stato con una data che per questa campagna deve ancora venire. */
  futuro?: { stato: string; dal: string };
};
/** Una nota trovata nel testo, con la riga che risponde. */
export type Trovata = { nota: Nota; riga: string };
export type Legame = {
  relazione: Relazione;
  inversa: boolean;
  etichetta: string;
  altra: Nota | null;
  link: string;
  /** Ruolo, motivo o durata, se qualcuno li ha scritti: «capitano, fino al 1015». */
  motivo: string;
  /** Vale per il passato: «ex guardia», o una fine già arrivata. */
  finito: boolean;
  da: TFile;
};

export class Indice {
  private memoria: { note: Map<string, Nota>; entranti: Map<string, Legame[]>; campagna: Nota | null } | null = null;
  constructor(
    private app: App,
    private modello: () => Modello,
    /** Se questa data è già passata; senza calendario o senza un oggi, sì. */
    private passata: (data: string) => boolean = () => true,
    /** La campagna che si gioca, e la sua data. */
    private gioco: () => { campagna: string; oggi: string } = () => ({ campagna: "", oggi: "" }),
  ) {}
  /** Cambia ogni volta che il mondo cambia: chi tiene da parte un conto sa quando rifarlo. */
  lettura = 0;
  scaduto() {
    this.lettura++;
    this.memoria = null;
  }

  /**
   * L'ultima lettura buona di ogni nota. Appena una nota è scritta, e finché non l'ha riletta, Obsidian risponde che non la
   * conosce: senza questa la sua scheda sparirebbe per un attimo, portandosi via il cursore di chi sta scrivendo.
   */
  private lette = new WeakMap<TFile, Dati | undefined>();
  private leggi() {
    if (this.memoria) return this.memoria;
    const tipi = new Map(this.modello().tipi.map((t): [string, IdTipo] => [t.id, t.id]));
    const note = new Map<string, Nota>();
    for (const file of this.app.vault.getMarkdownFiles()) {
      if (file.path.startsWith("_gdr/")) continue;
      // La copia di un conflitto direbbe due volte la stessa persona: si risolve dalla gestione.
      if (originaleDi(file.path, (x) => !!this.app.vault.getFileByPath(x))) continue;
      const letta = this.app.metadataCache.getFileCache(file);
      const fm = letta ? (letta.frontmatter as Dati | undefined) : this.lette.get(file);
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
  /** Su ogni nota, quello che ne dice la campagna che si gioca. Senza campagne non cambia niente. */
  private sovrapponi(note: Map<string, Nota>): Nota | null {
    const { campagna, oggi } = this.gioco();
    const tutte = [...note.values()].filter((n) => n.tipo === "campagna");
    const scelta = tutte.find((n) => n.file.path === campagna) ?? tutte.sort(perNome)[0];
    const trova = (link: string, da: string) =>
      (link && this.app.metadataCache.getFirstLinkpathDest(link, da)?.path) || null;
    const scala =
      this.modello()
        .tipi.find((t) => t.id === "personaggio")
        ?.campi.find((c) => c.chiave === "verso_di_voi")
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
    // La data della campagna che si gioca la sa il plugin: la nota ne tiene una copia.
    if (scelta && oggi) scelta.fm = { ...scelta.fm, oggi };
    return scelta ?? null;
  }
  /** La campagna che si gioca; null se il mondo non ne ha. */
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
  /** I campi che almeno una nota di questo tipo ha scritto: sono quelli che a questo mondo servono. */
  usati(tipo: IdTipo): ReadonlySet<string> {
    const per = this.leggi();
    if (this.usatiDi.per !== per) this.usatiDi = { per, campi: new Map() };
    const gia = this.usatiDi.campi.get(tipo);
    if (gia) return gia;
    const ora = new Set(this.diTipo(tipo).flatMap((n) => Object.keys(n.fm).filter((k) => pieno(n.fm[k]))));
    this.usatiDi.campi.set(tipo, ora);
    return ora;
  }

  /** Quante lettere ha il testo di una nota, senza proprietà né blocchi: Obsidian lo sa già, non si rilegge il file. */
  lettere(n: Nota): number {
    return (this.app.metadataCache.getFileCache(n.file)?.sections ?? [])
      .filter((s) => !["yaml", "code"].includes(s.type))
      .reduce((somma, s) => somma + s.position.end.offset - s.position.start.offset, 0);
  }
  /** A che punto è una voce. */
  stadio(n: Nota): Stadio {
    const tipo = this.modello().tipi.find((t) => t.id === n.tipo),
      prima = tipo ? campoFrase(tipo) : "",
      domande = tipo?.voce?.domande ?? [];
    return stadio({
      testo: this.lettere(n),
      frase: testo(n.fm[prima]) !== "",
      risposte: domande.filter((d) => d.campo !== prima && (testo(n.fm[d.campo]) || lista(n.fm[d.campo]).length))
        .length,
      // Il mondo non ha legami suoi: gli appartiene tutto.
      legami: tipo?.uno ? this.tutte().length : this.legami(n).length,
    });
  }
  /** La riga che presenta una nota negli elenchi. */
  frase(n: Nota): string {
    const tipo = this.modello().tipi.find((t) => t.id === n.tipo);
    for (const k of [tipo ? campoFrase(tipo) : "", "ruolo", "genere"]) {
      const c = tipo?.campi.find((c) => c.chiave === k),
        t = c ? leggibile(c, n.fm[k]) : "";
      if (t) return t;
    }
    return "";
  }
  /** Le voci rimaste a un abbozzo, prima quelle a cui altre note sono più legate. */
  abbozzi(): Nota[] {
    const voci = new Set(
      this.modello()
        .tipi.filter((t) => t.voce)
        .map((t) => t.id),
    );
    return (
      this.tutte()
        .filter((n) => voci.has(n.tipo) && !n.altrui && (n.tipo !== "campagna" || n === this.campagna()))
        // Chi sono i giocanti lo racconta chi li gioca.
        .filter((n) => n.fm.genere !== "giocante")
        .filter((n) => this.stadio(n) === "abbozzo" && !nonCePiu(n.fm.stato))
        .map((n) => ({ n, peso: n.tipo === "mondo" ? Infinity : this.legami(n).length }))
        .sort((a, b) => (b.peso === a.peso ? 0 : b.peso - a.peso) || b.n.file.stat.mtime - a.n.file.stat.mtime)
        .map((x) => x.n)
    );
  }
  /** Le note che hanno tutte queste parole nel testo o nella scheda. */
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
  /** Le note che questa nomina nel testo senza un link, e che non cita già altrove. */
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
  /** Le note che hanno queste parole nel nome o in un soprannome (`aliases`), prima quelle che cominciano così. */
  cerca(q: string, tipi?: Set<string>): Nota[] {
    const c = piano(q);
    const parole = c.split(/\s+/).filter(Boolean);
    const out: [number, Nota][] = [];
    for (const n of this.tutte()) {
      if (tipi && !tipi.has(n.tipo)) continue;
      const nomi = [n.nome, ...lista(n.fm.aliases).map(testo)].map(piano);
      const i = nomi.findIndex((x) => parole.every((p) => x.includes(p)));
      // Le sessioni portano il nome della campagna: in fondo, o coprirebbero tutto il resto.
      const dopo = n.tipo === "sessione" || n.tipo === "scontro" ? 3 : 0;
      if (i >= 0) out.push([nomi.some((x) => x === c) ? 0 : dopo + (nomi.some((x) => x.startsWith(c)) ? 1 : 2), n]);
    }
    return out.sort((a, b) => a[0] - b[0] || perNome(a[1], b[1])).map(([, n]) => n);
  }
  /** Chi s'intende con un nome scritto a metà: «Tullia» è Tullia Ferro, se è l'unica. Si va a parole intere. */
  intesa(q: string, tipi: Set<IdTipo>): Nota | undefined {
    const parole = (t: string) =>
        piano(t)
          .split(/[^\p{L}\p{N}]+/u)
          .filter(Boolean),
      scritte = parole(q),
      sue = this.cerca(q, tipi).filter((n) => scritte.length && scritte.every((x) => parole(n.nome).includes(x)));
    return sue.find((n) => piano(n.nome) === piano(q.trim())) ?? (sue.length === 1 ? sue[0] : undefined);
  }
  /** La nota del mondo, se qualcuno l'ha scritta. */
  mondo(): Nota | null {
    return this.diTipo("mondo")[0] ?? null;
  }
  /** Come `diTipo`, senza quello che è di altre campagne. */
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

  /** I legami di una nota: i suoi e quelli che altre note hanno verso di lei. Un legame simmetrico scritto da entrambe compare una volta. */
  legami(n: Nota): Legame[] {
    const { note, entranti } = this.leggi(),
      miei = this.uscenti(n, note);
    const chiave = (l: Legame) => `${l.etichetta}|${l.altra?.file.path ?? l.link}`;
    const visti = new Set(miei.map(chiave));
    return [...miei, ...(entranti.get(n.file.path) ?? []).filter((l) => !visti.has(chiave(l)))];
  }

  /** Le note che si raggiungono seguendo questa relazione, dalla più vicina: il molo, poi il porto, poi la città. */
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

  /** Le note citate nel testo che non hanno ancora una relazione con questa. */
  citate(n: Nota): Nota[] {
    const legate = new Set(this.legami(n).map((l) => l.altra?.file.path)),
      out = new Map<string, Nota>();
    // Anche i link dentro una frase della scheda, che Obsidian non conta.
    const nellaScheda = JSON.stringify(n.fm).match(/\[\[[^\]]+\]\]/g) ?? [];
    const nelTesto = (this.app.metadataCache.getFileCache(n.file)?.links ?? []).map((l) => `[[${l.link}]]`);
    for (const l of [...nelTesto, ...nellaScheda]) {
      const f = this.app.metadataCache.getFirstLinkpathDest(destinazione(l), n.file.path);
      const altra = f && this.nota(f.path);
      if (altra && altra.file.path !== n.file.path && !legate.has(altra.file.path)) out.set(altra.file.path, altra);
    }
    return [...out.values()];
  }

  /** I nomi citati che non hanno una nota, dal più citato. */
  daScrivere(): { nome: string; volte: number }[] {
    const conta = new Map<string, number>(),
      { note } = this.leggi();
    for (const [da, verso] of Object.entries(this.app.metadataCache.unresolvedLinks)) {
      if (!note.has(da)) continue;
      // «[[Magda]] mente, nella [[Casa]]» per Obsidian è un link solo: i due nomi si contano più sotto.
      for (const [nome, n] of Object.entries(verso))
        if (nome && !nome.includes("]]")) conta.set(nome, (conta.get(nome) ?? 0) + n);
    }
    // Una scheda può citare un nome dentro una frase: Obsidian quei link non li conta.
    for (const n of note.values())
      for (const l of new Set(JSON.stringify(n.fm).match(/\[\[[^\]]+\]\]/g) ?? [])) {
        const nome = destinazione(l);
        if (nome && !conta.has(nome) && !this.app.metadataCache.getFirstLinkpathDest(nome, n.file.path))
          conta.set(nome, 1);
      }
    return [...conta].map(([nome, volte]) => ({ nome, volte })).sort((a, b) => b.volte - a.volte || perNome(a, b));
  }

  /** Le note con un orologio, prima quelle più vicine alla fine. */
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
  /** Gli indizi che una frase cita, contati una volta ciascuno. */
  indiziIn(frase: string, da: string): Nota[] {
    const trovati = citati(frase).flatMap((l) => {
      const f = this.app.metadataCache.getFirstLinkpathDest(destinazione(l), da),
        n = f && this.nota(f.path);
      return n?.tipo === "indizio" ? [n] : [];
    });
    return [...new Set(trovati)];
  }
  /** Che cosa manca al mondo per poterci giocare. */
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
  /** I personaggi dei giocatori. */
  gruppo(): Nota[] {
    return this.alTavolo("personaggio")
      .filter((n) => n.fm.genere === "giocante")
      .sort(perNome);
  }
  /** Chi ha un atteggiamento verso il gruppo, dal più ostile. Chi è neutrale o morto non è una notizia. */
  versoIlGruppo(): { come: string; note: Nota[] }[] {
    const scelta = this.modello()
      .tipi.find((t) => t.id === "personaggio")
      ?.campi.find((c) => c.chiave === "verso_di_voi");
    return (scelta?.opzioni ?? [])
      .filter((o) => o.valore !== "neutrale")
      .map((o) => ({
        come: o.nome,
        note: this.tutte().filter((n) => n.fm.verso_di_voi === o.valore && !nonCePiu(n.fm.stato)),
      }))
      .filter((x) => x.note.length > 0);
  }
  /** Le note che stanno nel tempo: il loro tipo ha una proprietà che dice quando. */
  nelTempo(): (Nota & { data: string; scade: boolean; anni: number })[] {
    const quando = new Map(this.modello().tipi.map((t) => [t.id, t.data]));
    return this.tutte().flatMap((n) => {
      const campo = quando.get(n.tipo);
      const anni = n.tipo === "evento" && n.fm.genere === "ricorrenza" ? ogniQuantiAnni(n.fm.ritorno) : 0;
      return campo ? [{ ...n, data: testo(n.fm[campo]), scade: n.tipo === "missione", anni }] : [];
    });
  }

  ultimaSessione(): Nota | null {
    return this.alTavolo("sessione").sort((a, b) => (numero(b.fm.numero) ?? 0) - (numero(a.fm.numero) ?? 0))[0] ?? null;
  }
}
