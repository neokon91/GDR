/** @file Aggiornamento delle schede di gioco con i valori ricavati dal mondo. */
import { MarkdownView, Notice } from "obsidian";
import {
  aMano,
  eredita,
  impronta,
  insieme,
  leggiSegno,
  pezzi,
  scriviSegno,
  siUnisce,
  unisci,
  type Fonte,
  type Insieme,
  type Segno,
} from "../cuore/agganci";
import type { Voce } from "../cuore/catalogo";
import { leggiGioco, modelloAtlas, scriviGioco } from "../cuore/gioco";
import type { Aggancio, Modulo } from "../cuore/modello";
import { oggetto, pieno, testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "./indice";

export type Origine = Nota | Voce;
type Lettura = Insieme<Origine> & {
  mano: Dati;
  /** `true` se tutte le fonti sono disponibili; in caso contrario la nota non viene aggiornata. */
  intera: boolean;
};
const VUOTA: Lettura = { valori: {}, segno: new Map(), visti: new Map(), mano: {}, intera: true };

export class Agganci {
  private memoria = new Map<string, Lettura>();
  private attesa = 0;
  /** Ultimo valore scritto in ogni nota, per interrompere eventuali cicli di aggiornamento. */
  private scritte = new Map<string, string>();
  constructor(private p: Nucleo) {}

  scaduto() {
    this.memoria.clear();
  }
  private suo(fm: Dati, m: Modulo): Dati {
    return oggetto(oggetto(fm.agganci)[m.id]);
  }
  /** Voce del catalogo associata alla nota; `manca` se indicata ma non disponibile. */
  come(n: Nota): { voce: Voce | null; manca: boolean } {
    const m = this.p.config.modulo,
      id = m ? testo(this.suo(n.fm, m).come) : "",
      voce = id ? this.p.contenuti.voce(id) : null;
    return { voce, manca: !!id && !voce };
  }

  /** Valori di gioco della nota, propri e derivati. */
  di(n: Nota, catena: string[] = []): Lettura {
    const m = this.p.config.modulo,
      { path } = n.file;
    if (!m?.campi[n.tipo]) return VUOTA;
    const memo = !catena.length && this.p.indice.nota(path) === n;
    const gia = memo && this.memoria.get(path);
    if (gia) return gia;
    const scritti = leggiGioco(n.fm, m, n.tipo),
      segno: Segno = leggiSegno(this.suo(n.fm, m).segno),
      mano = aMano(m, n.tipo, scritti, segno);
    let intera = true;
    const dai = (a: Aggancio): Fonte<Origine>[] => {
      if (!a.via.length) return [{ nome: n.nome, gioco: mano, chi: n }];
      let qui = [n];
      for (const id of a.via)
        qui = qui.flatMap((x) =>
          this.p.indice.legami(x).flatMap((l) => {
            if (l.relazione.id !== id || l.inversa || l.finito) return [];
            if (!l.altra) intera = false;
            const detto = l.motivo.toLowerCase();
            return l.altra && !a.tranne.some((t) => detto.includes(t)) ? [l.altra] : [];
          }),
        );
      return qui
        .filter((x) => (!a.tipo || x.tipo === a.tipo) && x.file.path !== path && !catena.includes(x.file.path))
        .map((x) => {
          const suoi = this.di(x, [...catena, path]);
          if (!suoi.intera) intera = false;
          return { nome: x.nome, gioco: suoi.valori, chi: x };
        });
    };
    const { voce, manca } = this.come(n);
    if (manca) intera = false;
    const ereditati = eredita(m, n.tipo, mano, dai, voce && { nome: voce.nome, gioco: voce.gioco, chi: voce });
    const out = { ...insieme(m, n.tipo, scritti, mano, segno, ereditati), mano, intera };
    if (memo) this.memoria.set(path, out);
    return out;
  }
  valori(n: Nota): Dati {
    return this.di(n).valori;
  }

  /**
   * Scrive nella nota i valori derivati. Solo gli statblock ne conservano una copia; negli altri casi sono calcolati
   * alla lettura.
   */
  private riempi(n: Nota, fm: Dati, m: Modulo) {
    const { valori, segno, intera } = this.di({ ...n, fm }, []);
    if (!intera) return;
    const ora = leggiGioco(fm, m, n.tipo);
    const nuovi: Dati = {};
    for (const { chiave: k } of m.campi[n.tipo] ?? [])
      if (impronta(ora[k]) !== impronta(valori[k])) nuovi[k] = valori[k] ?? null;
    if (Object.keys(nuovi).length || fm.statblock !== true) scriviGioco(fm, m, n.tipo, nuovi, n.nome);
    this.segna(fm, m, { segno: scriviSegno(segno) });
  }
  private segna(fm: Dati, m: Modulo, cosa: Dati) {
    const suo = { ...this.suo(fm, m), ...cosa },
      tutti = { ...oggetto(fm.agganci) };
    for (const k of Object.keys(suo)) if (!pieno(suo[k])) delete suo[k];
    if (Object.keys(suo).length) tutti[m.id] = suo;
    else delete tutti[m.id];
    if (Object.keys(tutti).length) fm.agganci = tutti;
    else delete fm.agganci;
  }
  /** Ripristina la posizione di scorrimento, persa quando Atlas ridisegna la nota. */
  private async fermo<T>(n: Nota, fai: () => Promise<T>): Promise<T> {
    const vista = this.p.app.workspace.getActiveViewOfType(MarkdownView);
    if (n.fm.statblock === true || vista?.file !== n.file) return fai();
    // Individua l'elemento effettivamente scorrevole, che varia con lo statblock di Atlas.
    const fogli = () => [
      vista.contentEl,
      ...vista.contentEl.querySelectorAll<HTMLElement>(".cm-scroller, .markdown-preview-view"),
    ];
    const prima = Math.max(...fogli().map((el) => el.scrollTop)),
      fatto = await fai();
    for (const dopo of [60, 200, 450])
      window.setTimeout(() => {
        if (vista.file !== n.file || fogli().some((el) => el.scrollTop > prima / 2)) return;
        for (const el of fogli()) if (el.scrollHeight > el.clientHeight) el.scrollTop = prima;
      }, dopo);
    return fatto;
  }
  /** Crea o riallinea lo statblock di una nota. */
  async scrivi(n: Nota) {
    const m = this.p.config.modulo;
    if (m && modelloAtlas(n.fm, m, n.tipo))
      await this.fermo(n, () => this.p.note.aggiorna(n.file, (fm) => this.riempi(n, fm, m)));
  }
  /** Indica se i valori scritti differiscono da quelli derivati. */
  private indietro(n: Nota, m: Modulo): boolean {
    if (n.fm.statblock !== true || !modelloAtlas(n.fm, m, n.tipo)) return false;
    const { valori, segno, intera } = this.di(n);
    if (!intera) return false;
    const ora = leggiGioco(n.fm, m, n.tipo);
    return (
      scriviSegno(segno) !== testo(this.suo(n.fm, m).segno) ||
      (m.campi[n.tipo] ?? []).some((c) => impronta(ora[c.chiave]) !== impronta(valori[c.chiave]))
    );
  }
  /** Pianifica l'aggiornamento delle schede dipendenti al termine delle modifiche. */
  presto() {
    window.clearTimeout(this.attesa);
    this.attesa = window.setTimeout(() => void this.rivedi(), 900);
  }
  ferma() {
    window.clearTimeout(this.attesa);
  }
  async rivedi() {
    const m = this.p.config.modulo;
    if (!m) return;
    for (const n of this.p.indice.tutte()) {
      if (!this.indietro(n, m)) continue;
      const cosa = JSON.stringify([this.di(n).valori, scriviSegno(this.di(n).segno), n.fm]);
      if (this.scritte.get(n.file.path) === cosa) continue;
      this.scritte.set(n.file.path, cosa);
      await this.scrivi(n);
    }
  }

  /** Associa la nota a una voce del catalogo, di cui eredita le statistiche. `null` rimuove l'associazione. */
  async collega(n: Nota, v: Voce | null) {
    const m = this.p.config.modulo;
    if (!m) return;
    const restano = Object.keys(this.di(n).mano).length;
    await this.fermo(n, () =>
      this.p.note.cambiaFm(n.file, (fm) => {
        this.segna(fm, m, { come: v?.id ?? null });
        // Compila il tipo di creatura dalla voce associata, se assente.
        if (v?.tipo === n.tipo && !testo(fm.genere) && testo(v.campi.genere)) fm.genere = v.campi.genere;
        if (modelloAtlas(fm, m, n.tipo)) this.riempi(n, fm, m);
      }),
    );
    if (v)
      new Notice(
        `«${n.nome}» usa le statistiche di ${v.nome}.${restano ? " I valori inseriti a mano sono stati conservati." : ""}`,
      );
  }
  /** Rimuove i valori manuali, mantenendo quelli derivati. */
  async soloDalMondo(n: Nota) {
    const m = this.p.config.modulo;
    if (!m) return;
    await this.p.note.cambiaFm(n.file, (fm) => {
      const vuoti = Object.fromEntries((m.campi[n.tipo] ?? []).map((c) => [c.chiave, null]));
      scriviGioco(fm, m, n.tipo, vuoti, n.nome);
      this.segna(fm, m, { segno: null });
      const g = oggetto(oggetto(fm.gioco)[m.id]);
      if (Object.keys(g).length && !Object.values(g).some(pieno)) {
        const { [m.id]: _vuoto, ...altri } = oggetto(fm.gioco);
        if (Object.keys(altri).length) fm.gioco = altri;
        else delete fm.gioco;
      }
      if (modelloAtlas(fm, m, n.tipo)) this.riempi(n, fm, m);
    });
  }
  /** Scrive un valore manuale. Nei campi cumulativi i valori derivati sono mantenuti. */
  aMano(n: Nota, chiave: string, v: unknown) {
    const m = this.p.config.modulo,
      c = m?.campi[n.tipo]?.find((c) => c.chiave === chiave);
    if (!m || !c) return;
    let valore = v;
    if (modelloAtlas(n.fm, m, n.tipo) && siUnisce(m, c)) {
      const altri = (this.di(n).visti.get(chiave) ?? []).map((x) => x.valore),
        tutti = [...pezzi(c, v), ...altri];
      valore = tutti.length ? unisci(c, tutti) : null;
    }
    return this.p.note.cambiaFm(n.file, (fm) => scriviGioco(fm, m, n.tipo, { [chiave]: valore }, n.nome));
  }
  /** Scrive più valori in un'unica operazione. Quelli non indicati restano invariati. */
  tutti(n: Nota, valori: Dati) {
    const m = this.p.config.modulo;
    if (!m) return;
    const noti = new Set((m.campi[n.tipo] ?? []).map((c) => c.chiave)),
      buoni = Object.fromEntries(Object.entries(valori).filter(([k]) => noti.has(k)));
    return this.p.note.cambiaFm(n.file, (fm) => scriviGioco(fm, m, n.tipo, buoni, n.nome));
  }
  /** Aggiunge una voce a un elenco separato da virgole. */
  async aggiungi(n: Nota, campo: string, nome: string) {
    const m = this.p.config.modulo,
      c = m?.campi[n.tipo]?.find((c) => c.chiave === campo);
    if (!m || !c) return;
    await this.p.note.cambiaFm(n.file, (fm) => {
      const gia = testo(leggiGioco(fm, m, n.tipo)[campo])
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean);
      if (gia.some((x) => x.toLowerCase() === nome.toLowerCase())) return;
      scriviGioco(fm, m, n.tipo, { [campo]: [...gia, nome].join(", ") }, n.nome);
    });
  }
}
