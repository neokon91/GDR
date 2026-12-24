// INDICE: il mondo letto dalla cache di Obsidian. Niente plugin di query: note per tipo, legami nei
// due versi, citazioni senza relazione, nomi scritti fra [[ ]] che non hanno ancora una nota.
import type { App, TFile } from "obsidian";
import { destinazione, motivo, type Modello, type Relazione } from "../cuore/modello";
import { piano } from "../cuore/catalogo";
import { leggiOrologio, type Orologio } from "../cuore/tempo";
import { lista, numero, testo, type Dati } from "../cuore/valori";

export type Nota = { file: TFile; nome: string; tipo: string; fm: Dati };
export type Legame = {
  relazione: Relazione;
  inversa: boolean;
  etichetta: string;
  altra: Nota | null;
  link: string;
  /** Perché c'è, se qualcuno lo ha scritto. */
  motivo: string;
  da: TFile;
};

export class Indice {
  private memoria: { note: Map<string, Nota>; entranti: Map<string, Legame[]> } | null = null;
  constructor(
    private app: App,
    private modello: () => Modello,
  ) {}
  scaduto() {
    this.memoria = null;
  }

  private leggi() {
    if (this.memoria) return this.memoria;
    const tipi = new Set(this.modello().tipi.map((t) => t.id));
    const note = new Map<string, Nota>();
    for (const file of this.app.vault.getMarkdownFiles()) {
      if (file.path.startsWith("_gdr/")) continue;
      const fm = this.app.metadataCache.getFileCache(file)?.frontmatter as Dati | undefined;
      const tipo = testo(fm?.tipo);
      if (fm && tipi.has(tipo)) note.set(file.path, { file, nome: file.basename, tipo, fm });
    }
    const entranti = new Map<string, Legame[]>();
    for (const n of note.values())
      for (const l of this.uscenti(n, note)) {
        if (!l.altra) continue;
        const di = entranti.get(l.altra.file.path) ?? [];
        di.push({ ...l, inversa: true, etichetta: l.relazione.inversa, altra: n });
        entranti.set(l.altra.file.path, di);
      }
    return (this.memoria = { note, entranti });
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
          etichetta: relazione.etichetta,
          altra: (f && note.get(f.path)) || null,
          link,
          motivo: motivo(v),
          da: n.file,
        });
      }
    return out;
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
      if (i >= 0) out.push([nomi.some((x) => x === c) ? 0 : nomi.some((x) => x.startsWith(c)) ? 1 : 2, n]);
    }
    return out.sort((a, b) => a[0] - b[0] || a[1].nome.localeCompare(b[1].nome)).map(([, n]) => n);
  }
  /** La nota del mondo, se qualcuno l'ha scritta. */
  mondo(): Nota | null {
    return this.diTipo("mondo")[0] ?? null;
  }
  diTipo(tipo: string): Nota[] {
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
    for (const l of this.app.metadataCache.getFileCache(n.file)?.links ?? []) {
      const f = this.app.metadataCache.getFirstLinkpathDest(destinazione(`[[${l.link}]]`), n.file.path);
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
      for (const [nome, n] of Object.entries(verso)) if (nome) conta.set(nome, (conta.get(nome) ?? 0) + n);
    }
    return [...conta]
      .map(([nome, volte]) => ({ nome, volte }))
      .sort((a, b) => b.volte - a.volte || a.nome.localeCompare(b.nome));
  }

  /** Le note con un orologio, prima quelle più vicine alla fine. */
  orologi(): { nota: Nota; orologio: Orologio }[] {
    const possono = new Set(
      this.modello()
        .tipi.filter((t) => t.orologio)
        .map((t) => t.id),
    );
    return this.tutte()
      .flatMap((nota) => {
        const orologio = possono.has(nota.tipo) ? leggiOrologio(nota.fm) : null;
        return orologio ? [{ nota, orologio }] : [];
      })
      .sort((a, b) => b.orologio.passi / b.orologio.totali - a.orologio.passi / a.orologio.totali);
  }
  /** I personaggi dei giocatori. */
  gruppo(): Nota[] {
    return this.diTipo("personaggio").filter(
      (n) => n.fm.genere === "giocante" || (!n.fm.genere && n.fm.giocante === true),
    );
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
        note: this.tutte().filter(
          (n) => n.fm.verso_di_voi === o.valore && !["morto", "morta"].includes(testo(n.fm.stato)),
        ),
      }))
      .filter((x) => x.note.length > 0);
  }
  /** Le note che stanno nel tempo: il loro tipo ha una proprietà che dice quando. */
  nelTempo(): (Nota & { data: string; scade: boolean })[] {
    const quando = new Map(this.modello().tipi.map((t) => [t.id, t.data]));
    return this.tutte().flatMap((n) => {
      const campo = quando.get(n.tipo);
      return campo ? [{ ...n, data: testo(n.fm[campo]), scade: n.tipo === "missione" }] : [];
    });
  }

  ultimaSessione(): Nota | null {
    return this.diTipo("sessione").sort((a, b) => (numero(b.fm.numero) ?? 0) - (numero(a.fm.numero) ?? 0))[0] ?? null;
  }
}
