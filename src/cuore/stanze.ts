// STANZE: le parti di un luogo, elencate nella sua nota. Una stanza che conta diventa un luogo a sé.
import { lista, oggetto, testo, type Dati } from "./valori";

/** `nome` può essere un `[[link]]`: allora quello che si vede e si nasconde sta in quella nota. */
export type Stanza = { i: number; nome: string; vista: string; nasconde: string; bottino: string; visitata: boolean };

export function stanze(d: Dati): Stanza[] {
  return lista(d.stanze).map((x, i) => {
    // Chi le scrive a mano può mettere solo il nome.
    const s = x && typeof x === "object" ? oggetto(x) : { nome: x };
    return {
      i,
      nome: testo(s.nome) || "Senza nome",
      vista: testo(s.vista),
      nasconde: testo(s.nasconde),
      bottino: testo(s.bottino),
      visitata: s.visitata === true,
    };
  });
}

const BLOCCO = "```gdr-stanze\n```\n";
/** Mette l'elenco delle stanze subito sotto la scheda. Se c'è già, la nota resta com'è. */
export function conStanze(nota: string): string {
  if (/^```gdr-stanze/m.test(nota)) return nota;
  const m = /^```gdr-scheda[^\n]*\n[\s\S]*?^```[ \t]*(?:\n|$)/m.exec(nota);
  if (!m) return `${nota.trimEnd()}\n\n${BLOCCO}`;
  const fine = m.index + m[0].length;
  return `${nota.slice(0, fine).trimEnd()}\n\n${BLOCCO}${nota.slice(fine)}`;
}
