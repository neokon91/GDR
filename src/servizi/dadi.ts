/** @file Esecuzione dei tiri e cronologia in memoria. */
import { Notice } from "obsidian";
import { conta, racconta, riesce, tira, type Tiro } from "../cuore/dadi";
import { grado } from "../cuore/gradi";
import { numero } from "../cuore/valori";
import type Nucleo from "../main";

type TiroFatto = Tiro & { id: number; nome: string; esito: boolean | null; detto?: string };
export const diceEsito = (esito: boolean | null) => (esito === null ? "" : esito ? " · riesce" : " · fallisce");

export class Dadi {
  ultimi: TiroFatto[] = [];
  private conta = 0;
  constructor(private p: Nucleo) {}

  tira(formula: string, nome = "", condizione = "") {
    // L'esito è determinato dal modulo, perché Atlas non restituisce il risultato.
    if (!condizione && !conta(formula) && this.p.atlas.tira(formula, nome)) return;
    const t = tira(formula);
    if (!t) {
      new Notice(`Formula «${formula}» non valida. Esempio: 2d6+3.`);
      return;
    }
    const esito = riesce(t.totale, condizione);
    this.ultimi = [{ ...t, id: ++this.conta, nome, esito }, ...this.ultimi].slice(0, 8);
    new Notice(`${nome || formula}: ${t.totale}${diceEsito(esito)}\n${racconta(t)}`, 6000);
    this.p.avvisa();
  }
  /** Tiro interpretato con i gradi del gioco. `condizione`: `<= 55` per i tiri a non superare. */
  prova(formula: string, nome: string, condizione: string) {
    const gradi = this.p.config.modulo?.gradi,
      valore = numero(/-?\d+$/.exec(condizione)?.[0]) ?? null,
      t = tira(formula),
      esito = t && gradi ? grado(t, gradi, valore) : "";
    if (!t || !esito) return this.tira(formula, nome, condizione);
    const quanti = conta(formula)
      ? ` (${t.totale === 1 ? "un successo" : `${t.totale || "nessun"} success${t.totale ? "i" : "o"}`})`
      : "";
    this.giudica(formula, nome, () => esito + quanti, t);
  }
  /** Tiro con interpretazione fornita dal chiamante, in base al totale e ai singoli dadi. */
  giudica(formula: string, nome: string, dice: (totale: number, dadi: number[]) => string, gia?: Tiro) {
    const t = gia ?? tira(formula);
    if (!t) return;
    const detto = dice(
      t.totale,
      t.dadi.map((d) => d.valore),
    );
    this.ultimi = [{ ...t, id: ++this.conta, nome, esito: null, detto }, ...this.ultimi].slice(0, 8);
    new Notice(`${nome}: ${detto}\n${racconta(t)} = ${t.totale}`, 8000);
    this.p.avvisa();
  }
  /** Converte `dado: 2d6+3` in un pulsante. */
  bottoni(el: HTMLElement) {
    for (const c of Array.from(el.querySelectorAll("code"))) {
      const f = /^dado:\s*(.+)$/i.exec(c.textContent ?? "")?.[1]?.trim();
      if (!f || c.closest("pre") || !tira(f)) continue;
      const b = createEl("button", { cls: "gdr-dado", text: f, attr: { "aria-label": `Tira ${f}` } });
      b.onclick = () => this.tira(f);
      c.replaceWith(b);
    }
  }
}
