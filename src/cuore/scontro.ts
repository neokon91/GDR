// SCONTRO: chi c'è e quanti sono. Turni, punti e condizioni sono di Atlas VTT, sulla mappa.
import { lista, oggetto, testo, type Dati } from "./valori";

/** `quanti` è un numero o dei dadi (`2d4`), come sui manuali. */
export type Combattente = { nome: string; quanti: string; nota: string; voce: string; i: number };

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

/** Uno in più o in meno: conta solo dove c'è un numero, i dadi restano come sono. Sotto l'uno non scende. */
export function cambiaQuanti(quanti: string, di: 1 | -1): string {
  return /^\d+$/.test(quanti) ? String(Math.min(99, Math.max(1, Number(quanti) + di))) : quanti;
}
