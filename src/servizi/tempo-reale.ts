/** @file Conti alla rovescia in tempo reale, conservati nelle impostazioni del plugin. */
import { Notice } from "obsidian";
import { pausa, quantoResta, type Rovescia } from "../cuore/conto-alla-rovescia";
import type Nucleo from "../main";

const AVVISO = 5 * 60_000;
export class TempoReale {
  /** Conti alla rovescia già notificati. */
  private detti = new Set<string>();
  constructor(private p: Nucleo) {}

  /** I conti scaduti a Obsidian chiuso sono mostrati nella sessione, senza notifica. */
  riprendi() {
    for (const r of this.tutti()) if (r.fino !== null && r.fino <= Date.now()) this.detti.add(`${r.id}!`);
  }
  tutti = (): Rovescia[] => this.p.dati.rovescia;
  private async metti(tutti: Rovescia[]) {
    this.p.dati.rovescia = tutti;
    await this.p.salva();
    this.p.avvisa();
  }
  async comincia(nome: string, minuti: number) {
    const ora = Date.now(),
      ms = minuti * 60_000;
    await this.metti([...this.tutti(), { id: `${ora}`, nome, minuti, fino: ora + ms, resta: ms }]);
  }
  pausa = (id: string) => this.metti(this.tutti().map((r) => (r.id === id ? pausa(r, Date.now()) : r)));
  togli = (id: string) => this.metti(this.tutti().filter((r) => r.id !== id));
  async daCapo(id: string) {
    this.detti.delete(id);
    this.detti.delete(`${id}!`);
    await this.metti(
      this.tutti().map((r) =>
        r.id === id ? { ...r, fino: Date.now() + r.minuti * 60_000, resta: r.minuti * 60_000 } : r,
      ),
    );
  }
  /** Verifica ogni secondo, con una notifica in prossimità della scadenza e una al termine. */
  guarda() {
    for (const r of this.tutti()) {
      if (r.fino === null) continue;
      const resta = quantoResta(r, Date.now());
      if (!resta) this.di(`${r.id}!`, `${r.nome}: tempo scaduto.`, 0);
      else if (resta <= AVVISO && r.minuti * 60_000 > 2 * AVVISO)
        this.di(r.id, `${r.nome}: mancano ${Math.ceil(resta / 60_000)} minuti.`, 8000);
    }
  }
  private di(chiave: string, frase: string, quanto: number) {
    if (this.detti.has(chiave)) return;
    this.detti.add(chiave);
    new Notice(frase, quanto);
    navigator.vibrate?.(300);
  }
}
