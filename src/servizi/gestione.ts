// GESTIONE: lo stato di tutto il mondo, per la sua vista. Si calcola quando serve e si tiene finché il mondo non cambia.
import { quanto, tappe, type Tappa } from "../cuore/completezza";
import { nonCePiu } from "../cuore/conseguenze";
import type { IdTipo } from "../cuore/entita";
import type { Filtro } from "../cuore/filtro";
import type { Tipo } from "../cuore/modello";
import type Nucleo from "../main";
import type { Nota } from "./indice";

export const VISTA_GESTIONE = "gdr-gestione";
/** `citate`: cita nel testo una nota con cui potrebbe avere un legame, e non ce l'ha. */
export type Stato = { nota: Nota; tappe: Tappa[]; quanto: number; citate: boolean };
/** Si creano e si seguono da un'altra parte: la sessione, le tabelle. */
const ALTROVE: IdTipo[] = ["mondo", "campagna", "sessione", "tabella"];
/** Che cosa mostra l'elenco: un tipo, tutte le note, un controllo, le note nominate e mai create, le date da verificare. */
export type Scelta =
  | { che: "tutte" }
  | { che: "tipo"; id: IdTipo }
  | { che: "controllo"; titolo: string }
  | { che: "nominate" }
  | { che: "citate" }
  | { che: "copie" }
  | { che: "rotte" }
  | { che: "date" }
  /** Un filtro salvato; senza nome, quello che si sta componendo. */
  | { che: "filtro"; nome: string };

export class Gestione {
  /** Quello che si stava guardando, finché Obsidian è acceso. */
  scelta: Scelta = { che: "tutte" };
  nota = "";
  /** Il filtro che si sta componendo, per nome di quello da cui si è partiti. */
  bozze = new Map<string, Filtro>();
  /** Quante volte ci si è arrivati da fuori con una scelta già fatta: la vista ci si porta. */
  arrivi = 0;
  /** L'oggetto cambia a ogni lettura dell'indice: quando non c'è più, il calcolo se ne va con lui. */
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
  /** Le note che si gestiscono qui, senza quelle di un'altra campagna. */
  tutte(): Stato[] {
    const buoni = new Set(this.tipi().map((t) => t.id));
    return this.p.indice
      .tutte()
      .filter((n) => buoni.has(n.tipo) && !n.altrui)
      .map((n) => this.di(n));
  }
  /** Quelle da finire: chi è morto o concluso non aspetta più niente. */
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
