/** @file Registrazione automatica delle variazioni dei personaggi giocanti e ricostruzione del loro percorso. */
import { bloccoSano } from "../cuore/blocchi";
import { leggiPresa } from "../cuore/bottino";
import type { IdRelazione } from "../cuore/entita";
import { leggiGioco } from "../cuore/gioco";
import { nomeDa, senzaLink } from "../cuore/modello";
import { cambi, capisci, leggi, registra } from "../cuore/percorso";
import { lista, numero, testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "./indice";

/** Le relazioni che raccontano una storia. Dove si trova e chi frequenta cambia di continuo, e lo dicono gli appunti. */
const DI_RILIEVO: IdRelazione[] = ["fa_parte_di", "serve", "guida", "deve_a", "ama", "nemico_di", "ha_tradito"];

export type Tappa = {
  /** Nessuna: è successo prima delle sessioni, o la sua sessione non c'è più. */
  sessione: Nota | null;
  /** Null quando per quella sessione non si è segnato chi c'era. */
  presente: boolean | null;
  cambi: string[];
  /** Gli appunti e le scene che lo nominano. */
  righe: string[];
};
export type Percorso = { tappe: Tappa[]; presenze: number; segnate: number };

export class Percorsi {
  constructor(private p: Nucleo) {}

  /** Se di questa nota si tiene il conto: un giocante, da quando esiste una sessione. */
  private segue = (fm: Dati): boolean => fm.tipo === "personaggio" && fm.genere === "giocante";

  /**
   * La sessione a cui appartiene ciò che succede adesso. Quella appena preparata, in cui non è ancora successo niente, non
   * lo è: chi sale di livello fra una serata e l'altra lo deve alla precedente.
   */
  private async adesso(): Promise<Nota | null> {
    const ss = this.p.indice
      .alTavolo("sessione")
      .sort((a, b) => (numero(b.fm.numero) ?? 0) - (numero(a.fm.numero) ?? 0));
    const [ultima, prima] = ss;
    if (!ultima || !prima) return ultima ?? null;
    const { note, scene, prove } = bloccoSano(await this.p.app.vault.cachedRead(ultima.file), "sessione");
    const cominciata =
      lista(note).length > 0 ||
      lista(prove).length > 0 ||
      lista(ultima.fm.presenti).length > 0 ||
      lista(scene).some((s) => (s as Dati | null)?.fatta === true);
    return cominciata ? ultima : prima;
  }

  /** Da chiamare prima di scrivere in una nota: torna chi aggiunge le righe, o null se non ce n'è bisogno. */
  async osserva(path: string): Promise<((prima: Dati, dopo: Dati) => void) | null> {
    const n = this.p.indice.nota(path);
    if (!n || !this.segue({ ...n.fm, tipo: n.tipo })) return null;
    const s = await this.adesso();
    if (!s) return null;
    const { modulo, modello } = this.p.config,
      link = this.p.note.link(s.file, path),
      livello = (fm: Dati) => (modulo ? leggiGioco(fm, modulo, "personaggio").livello : undefined),
      legami = modello.relazioni
        .filter((r) => DI_RILIEVO.includes(r.id))
        .map((r) => ({ id: r.id, nome: nomeDa(r, "personaggio", false) }));
    return (prima, dopo) => {
      if (!this.segue(prima) || !this.segue(dopo)) return;
      // Chi corregge lo storico a mano ha già detto che cosa vuole.
      if (JSON.stringify(prima.storico) !== JSON.stringify(dopo.storico)) return;
      const nuovi = cambi(prima, dopo, livello, legami);
      if (!nuovi.length) return;
      const righe = registra(dopo.storico, link, nuovi);
      if (righe.length) dopo.storico = righe;
      else delete dopo.storico;
    };
  }
  /** Una cosa da ricordare, scritta da chi conduce, nella sessione di adesso. */
  async annota(n: Nota, t: string) {
    const s = await this.adesso(),
      riga = t.trim();
    if (!riga) return;
    await this.p.note.cambiaFm(n.file, (fm) => {
      fm.storico = [...lista(fm.storico), s ? `${this.p.note.link(s.file, n.file.path)}: ${riga}` : riga];
    });
  }

  /** Il bottino diviso prima che si tenesse lo storico: lo dicono lo scontro o la missione, con chi l'ha preso. */
  private bottino(n: Nota): { sessione: Nota; testo: string }[] {
    const { indice, note, qui } = this.p,
      out: { sessione: Nota; testo: string }[] = [];
    for (const da of indice.tutte()) {
      const presi = lista(da.fm.spartito)
        .flatMap((v) => leggiPresa(v) ?? [])
        .filter((x) => note.risolvi(x.chi, da.file.path)?.path === n.file.path);
      const [sessione] = presi.length ? qui.verso(da, "in_gioco", true).filter((x) => x.tipo === "sessione") : [];
      if (sessione)
        for (const x of presi) out.push({ sessione, testo: `ottiene ${x.che}${x.quanti > 1 ? ` ×${x.quanti}` : ""}` });
    }
    return out;
  }

  /** Quello che il giocatore sa già: i suoi livelli e i suoi oggetti. Stato, legami e ricordi restano a chi conduce. */
  async perChiLoGioca(n: Nota): Promise<{ sessione: string; cambi: string[] }[]> {
    const suoi = (await this.di(n)).tappe.map((t) => ({
      sessione: t.sessione?.nome ?? "",
      cambi: t.cambi.filter((x) => ["livello", "oggetto"].includes(capisci(x)?.che ?? "")).map(senzaLink),
    }));
    return suoi.filter((t) => t.sessione && t.cambi.length);
  }

  /** Tutto il percorso, dalla sessione più recente. */
  async di(n: Nota): Promise<Percorso> {
    const { indice, note, sessioni, chiusure } = this.p;
    const ss = indice.alTavolo("sessione").sort((a, b) => (numero(b.fm.numero) ?? 0) - (numero(a.fm.numero) ?? 0));
    const righe = lista(n.fm.storico).map((r) => leggi(testo(r))),
      ricordi = new Map((await sessioni.ricordi(n)).map((r) => [r.sessione.file.path, r.righe])),
      dette = righe.flatMap((r) => {
        const c = capisci(r.testo);
        return c?.che === "oggetto" ? [c.link.replace(/^\[\[(?:.*\/)?|\]\]$/g, "").toLowerCase()] : [];
      }),
      vecchi = this.bottino(n).filter((x) => !dette.some((d) => x.testo.toLowerCase().includes(d)));
    const sua = new Map(righe.map((r) => [r, r.sessione ? (note.risolvi(r.sessione, n.file.path)?.path ?? "") : ""]));
    const tappe: Tappa[] = ss.map((s) => {
      const segnate = lista(s.fm.presenti).length > 0;
      return {
        sessione: s,
        presente: segnate ? chiusure.presenti(s).some((x) => x.file === n.file) : null,
        cambi: [
          ...righe.filter((r) => sua.get(r) === s.file.path).map((r) => r.testo),
          ...vecchi.filter((x) => x.sessione.file === s.file).map((x) => x.testo),
        ],
        righe: ricordi.get(s.file.path) ?? [],
      };
    });
    const note_ = new Set(ss.map((s) => s.file.path)),
      altre = righe.filter((r) => !note_.has(sua.get(r)!)).map((r) => r.testo);
    if (altre.length) tappe.push({ sessione: null, presente: null, cambi: altre, righe: [] });
    return {
      presenze: tappe.filter((t) => t.presente).length,
      segnate: tappe.filter((t) => t.presente !== null).length,
      tappe: tappe.filter((t) => t.presente || t.cambi.length || t.righe.length),
    };
  }
}
