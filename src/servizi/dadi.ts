// DADI al tavolo: tira, racconta e tiene gli ultimi tiri (solo in memoria).
import { Notice } from "obsidian";
import { racconta, riesce, tira, type Tiro } from "../cuore/dadi";
import type Nucleo from "../main";

type TiroFatto = Tiro & { id: number; nome: string; esito: boolean | null; detto?: string };
export const diceEsito = (esito: boolean | null) => (esito === null ? "" : esito ? " · riesce" : " · fallisce");

export class Dadi {
  ultimi: TiroFatto[] = [];
  private conta = 0;
  constructor(private p: Nucleo) {}

  tira(formula: string, nome = "", condizione = "") {
    // Un tiro che riesce o fallisce lo giudica il modulo: Atlas non dice il risultato a noi.
    if (!condizione && this.p.atlas.tira(formula, nome)) return;
    const t = tira(formula);
    if (!t) {
      new Notice(`Non capisco «${formula}». Prova con 2d6+3.`);
      return;
    }
    const esito = riesce(t.totale, condizione);
    this.ultimi = [{ ...t, id: ++this.conta, nome, esito }, ...this.ultimi].slice(0, 8);
    new Notice(`${nome || formula}: ${t.totale}${diceEsito(esito)}\n${racconta(t)}`, 6000);
    this.p.avvisa();
  }
  /** Un tiro che ha un significato: lo dice chi lo chiede, dal totale e dai dadi usciti. */
  giudica(formula: string, nome: string, dice: (totale: number, dadi: number[]) => string) {
    const t = tira(formula);
    if (!t) return;
    const detto = dice(
      t.totale,
      t.dadi.map((d) => d.valore),
    );
    this.ultimi = [{ ...t, id: ++this.conta, nome, esito: null, detto }, ...this.ultimi].slice(0, 8);
    new Notice(`${nome}: ${detto}\n${racconta(t)} = ${t.totale}`, 8000);
    this.p.avvisa();
  }
  /** `dado: 2d6+3` nel testo diventa un bottone. */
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
