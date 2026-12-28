// SCONTRO: chi c'è e quanti sono. Turni, punti e condizioni sono di Atlas VTT, sulla mappa. Senza Atlas, `pf` tiene
// i punti ferita di ognuno.
import { tira } from "./dadi";
import { lista, numero, oggetto, testo, type Dati } from "./valori";

/** `quanti` è un numero o dei dadi (`2d4`), come sui manuali. */
export type Combattente = {
  nome: string;
  quanti: string;
  nota: string;
  voce: string;
  i: number;
  pf: (number | undefined)[];
};

const QUANTI = /^(.*?)\s*[x×*]\s*(\d{1,2}|\d{0,2}d\d{1,3}(?:\s*[+-]\s*\d{1,2})?)$/i;

export function combattenti(d: Dati): Combattente[] {
  return lista(d.combattenti).map((x, i) => {
    const c = oggetto(x);
    return {
      nome: testo(c.nome) || "Senza nome",
      quanti: testo(c.quanti) || "1",
      nota: testo(c.nota),
      voce: testo(c.voce),
      i,
      pf: lista(c.pf).map(numero),
    };
  });
}

/** «Goblin x3» → Goblin, 3. Anche «Goblin x2d4». */
export function leggiQuanti(scritto: string): { nome: string; quanti: string } {
  const m = QUANTI.exec(scritto.trim());
  if (!m) return { nome: scritto.trim(), quanti: "1" };
  const quanti = m[2]!.replace(/\s+/g, "").toLowerCase();
  return { nome: m[1]!.trim(), quanti: /^0+$/.test(quanti) ? "1" : quanti };
}

/** I punti ferita dopo quello che si scrive: «12» è il valore nuovo, «-7» e «+5» sono danni e cure. */
export function nuoviPf(scritto: string, adesso?: number, max?: number): number | undefined {
  const t = scritto.trim().replace("−", "-"),
    n = numero(t);
  if (n === undefined) return undefined;
  const poi = /^[+-]/.test(t) ? (adesso ?? max ?? 0) + n : n;
  return Math.max(0, max === undefined ? poi : Math.min(poi, max));
}

/** Uno in più o in meno: conta solo dove c'è un numero, i dadi restano come sono. Sotto l'uno non scende. */
export function cambiaQuanti(quanti: string, di: 1 | -1): string {
  return /^\d+$/.test(quanti) ? String(Math.min(99, Math.max(1, Number(quanti) + di))) : quanti;
}

/** Quanti sono davvero: i dadi si tirano adesso. */
export const contaQuanti = (quanti: string, caso?: () => number): number =>
  Math.min(99, Math.max(1, /^\d+$/.test(quanti) ? Number(quanti) : (tira(quanti, caso)?.totale ?? 1)));

/** Un token della libreria di Atlas, come lo vuole un suo incontro. */
export type TokenAtlas = { id: string; name: string; imagePath: string; statblockPath?: string };
/** Un incontro di Atlas: ogni pedina una volta per quante sono, disposte in un quadrato. */
export function incontro(id: string, name: string, chi: { token: TokenAtlas; quanti: number }[]) {
  const pedine = chi.flatMap(({ token, quanti }) => Array.from({ length: quanti }, () => token));
  const lato = Math.max(1, Math.ceil(Math.sqrt(pedine.length)));
  return {
    id,
    name,
    formation: { gridType: "square", pitch: 70 },
    tokens: pedine.map(({ id, name, imagePath, statblockPath }, i) => {
      const x = i % lato,
        y = Math.floor(i / lato);
      return { id, name, imagePath, cell: { q: x, r: y }, offset: { x, y }, ...(statblockPath && { statblockPath }) };
    }),
  };
}
