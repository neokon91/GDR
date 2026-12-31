/** @file Stanze di un luogo, elencate nella sua nota. */
import { lista, oggetto, testo, type Dati } from "./valori";

/** `nome` può essere un `[[link]]`: in tal caso i dettagli appartengono alla nota collegata. */
export type Stanza = {
  i: number;
  /** Numero del segnaposto sulla mappa: «3», o «B3» in presenza di più piani. */
  numero: string;
  nome: string;
  /** Uscite e arredi generati da Atlas. */
  pianta: string;
  vista: string;
  nasconde: string;
  bottino: string;
  visitata: boolean;
};

export function stanze(d: Dati): Stanza[] {
  return lista(d.stanze).map((x, i) => {
    // Una stanza può essere indicata dal solo nome.
    const s = x && typeof x === "object" ? oggetto(x) : { nome: x };
    return {
      i,
      numero: testo(s.numero),
      nome: testo(s.nome) || "Senza nome",
      pianta: testo(s.pianta),
      vista: testo(s.vista),
      nasconde: testo(s.nasconde),
      bottino: testo(s.bottino),
      visitata: s.visitata === true,
    };
  });
}

const BLOCCO = "```gdr-stanze\n```\n";
/** Inserisce l'elenco delle stanze sotto la scheda. Se già presente, la nota resta invariata. */
export function conStanze(nota: string): string {
  if (/^```gdr-stanze/m.test(nota)) return nota;
  const m = /^```gdr-scheda[^\n]*\n[\s\S]*?^```[ \t]*(?:\n|$)/m.exec(nota);
  if (!m) return `${nota.trimEnd()}\n\n${BLOCCO}`;
  const fine = m.index + m[0].length;
  return `${nota.slice(0, fine).trimEnd()}\n\n${BLOCCO}${nota.slice(fine)}`;
}
