// CONTI ALLA ROVESCIA: stanno nelle impostazioni del plugin, non nelle note: finita la serata non servono più.
import { Notice } from "obsidian";
import { pausa, quantoResta, type Rovescia } from "../cuore/conto-alla-rovescia";
import type Nucleo from "../main";

const AVVISO = 5 * 60_000;
export class TempoReale {
  /** Di chi si è già detto che sta per finire, o che è finito. */
  private detti = new Set<string>();
  constructor(private p: Nucleo) {}

  /** Quello che è finito a Obsidian chiuso si legge nella sessione: non si ripete a ogni avvio. */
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
  /** Ogni secondo: avvisa una volta quando manca poco, e una quando è finito. */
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
