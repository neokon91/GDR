// INDICE: il mondo letto dalla cache di Obsidian. Niente plugin di query: note per tipo, legami nei
// due versi, citazioni senza relazione, nomi scritti fra [[ ]] che non hanno ancora una nota.
import type { App, TFile } from "obsidian";
import { destinazione, type Modello, type Relazione } from "../cuore/modello";
import { piano } from "../cuore/catalogo";
import { lista, numero, testo, type Dati } from "../cuore/valori";

export type Nota = { file: TFile; nome: string; tipo: string; fm: Dati };
export type Legame = {
  relazione: Relazione;
  inversa: boolean;
  etichetta: string;
  altra: Nota | null;
  link: string;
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
  diTipo(tipo: string): Nota[] {
    return this.tutte().filter((n) => n.tipo === tipo);
  }
  recenti(quante: number): Nota[] {
    return this.tutte()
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

  /** Le minacce in corso: gli eventi con dei passi non ancora compiuti. */
  minacce(): (Nota & { passi: number; totali: number })[] {
    return this.tutte()
      .flatMap((n) => {
        const totali = Math.min(12, Math.floor(numero(n.fm.passi_totali) ?? 0)),
          passi = Math.min(totali, Math.max(0, Math.floor(numero(n.fm.passi) ?? 0)));
        return n.tipo === "evento" && totali > 0 ? [{ ...n, passi, totali }] : [];
      })
      .sort((a, b) => b.passi / b.totali - a.passi / a.totali);
  }

  ultimaSessione(): Nota | null {
    return this.diTipo("sessione").sort((a, b) => (numero(b.fm.numero) ?? 0) - (numero(a.fm.numero) ?? 0))[0] ?? null;
  }
}
