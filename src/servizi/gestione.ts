/** @file Stato di completezza del mondo per la vista «Gestione del mondo», conservato fino alla modifica successiva. */
import { quanto, tappe, type Tappa } from "../cuore/completezza";
import { nonCePiu } from "../cuore/conseguenze";
import type { IdTipo } from "../cuore/entita";
import type { Filtro } from "../cuore/filtro";
import type { Tipo } from "../cuore/modello";
import type Nucleo from "../main";
import type { Nota } from "./indice";

export const VISTA_GESTIONE = "gdr-gestione";
/** `citate`: note citate nel testo con una relazione possibile ma assente. */
export type Stato = { nota: Nota; tappe: Tappa[]; quanto: number; citate: boolean };
/** Tipi gestiti da funzioni dedicate: sessioni e tabelle. */
const ALTROVE: IdTipo[] = ["mondo", "campagna", "sessione", "tabella"];
/** Contenuto dell'elenco: tipo, tutte le note, controllo, note mancanti o date da verificare. */
export type Scelta =
  | { che: "tutte" }
  | { che: "tipo"; id: IdTipo }
  | { che: "controllo"; titolo: string }
  | { che: "nominate" }
  | { che: "citate" }
  | { che: "copie" }
  | { che: "rotte" }
  | { che: "date" }
  /** Filtro salvato; senza nome, quello in composizione. */
  | { che: "filtro"; nome: string };

export class Gestione {
  /** Stato della vista, conservato fino alla chiusura di Obsidian. */
  scelta: Scelta = { che: "tutte" };
  nota = "";
  /** Filtro in composizione, indicizzato per nome di quello di partenza. */
  bozze = new Map<string, Filtro>();
  /** Contatore delle aperture con una selezione predefinita, usato per spostare la vista. */
  arrivi = 0;
  /** Cache associata all'oggetto dell'indice e rilasciata con esso. */
  private stati = new WeakMap<Nota, Stato>();
  constructor(private p: Nucleo) {}

  tipi(): Tipo[] {
    return this.p.config.modello.tipi.filter((t) => !ALTROVE.includes(t.id));
  }
  di(nota: Nota): Stato {
    const gia = this.stati.get(nota);
    if (gia) return gia;
    const tipo = this.p.config.tipo(nota.tipo),
      tt = tipo
        ? tappe(tipo, nota.fm, {
            legami: this.p.indice.legami(nota).filter((l) => l.altra).length,
            lettere: this.p.indice.lettere(nota),
          })
        : [];
    const stato = { nota, tappe: tt, quanto: quanto(tt), citate: this.p.legami.daLegare(nota).length > 0 };
    this.stati.set(nota, stato);
    return stato;
  }
  /** Note gestite nella vista, escluse quelle di altre campagne. */
  tutte(): Stato[] {
    const buoni = new Set(this.tipi().map((t) => t.id));
    return this.p.indice
      .tutte()
      .filter((n) => buoni.has(n.tipo) && !n.altrui)
      .map((n) => this.di(n));
  }
  /** Note da completare, escluse quelle in uno stato definitivo. */
  daFinire = (s: Stato): boolean => s.quanto < 100 && !nonCePiu(s.nota.fm.stato);

  async apri(scelta?: Scelta, nota = "") {
    if (scelta) {
      this.scelta = scelta;
      this.arrivi++;
    }
    if (nota) this.nota = nota;
    const { workspace } = this.p.app;
    const gia = workspace.getLeavesOfType(VISTA_GESTIONE)[0];
    if (gia) {
      await workspace.revealLeaf(gia);
      workspace.setActiveLeaf(gia, { focus: true });
      this.p.avvisa();
      return;
    }
    await workspace.getLeaf("tab").setViewState({ type: VISTA_GESTIONE, active: true });
  }
}
