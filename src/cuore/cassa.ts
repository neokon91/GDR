// CASSA DEL GRUPPO: entrate e spese, una riga l'una, nella nota della campagna: «+200 mo, bottino ([[Alla cala]])». Il totale
// non si scrive: si somma, così non può contraddire le righe. Che cosa vale una moneta lo dice il gioco, se ne ha.
import { numero, oggetto, testo, type Dati } from "./valori";

export type Somma = { quante: number; che: string };
export type Movimento = Somma & { per: string };

const METALLI: Record<string, string> = { oro: "mo", argento: "ma", rame: "mr", electrum: "me", platino: "mp" };
const CORRENTI = ["mo", "ma", "mr"];
const SOMMA = /^([-+−]?)\s*(\d[\d.]*)\s+(monet[ae]\s+(?:d['’]\s*|di\s+)\p{L}+|\p{L}+)(?=$|[\s,;:.)])/iu;

/** «monete d'oro» e «mo» sono la stessa moneta. */
export function moneta(che: string): string {
  const x = che.trim().toLowerCase(),
    metallo = /^monet[ae]\s+(?:d['’]\s*|di\s+)(\p{L}+)$/u.exec(x)?.[1];
  return (metallo && METALLI[metallo]) || (metallo ? x : x.replace(/^moneta$/, "monete"));
}
/** «-30 mo, per la barca». Niente, se non comincia con una somma. */
export function leggiMovimento(v: unknown): Movimento | null {
  const t = testo(v),
    m = SOMMA.exec(t);
  const quante = m && Number(m[2]!.replaceAll(".", ""));
  if (!m || !quante) return null;
  return {
    quante: m[1] === "-" || m[1] === "−" ? -quante : quante,
    che: moneta(m[3]!),
    per: t
      .slice(m[0].length)
      .replace(/^[\s,;:.]+/, "")
      .trim(),
  };
}
export const conMigliaia = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
export const scriviSomme = (ss: Somma[]): string => ss.map((s) => `${conMigliaia(s.quante)} ${s.che}`).join(", ");
export const scriviMovimento = (m: Movimento): string =>
  `${m.quante < 0 ? "-" : "+"}${conMigliaia(Math.abs(m.quante))} ${m.che}${m.per ? `, ${m.per}` : ""}`;

/** Quanto resta, dalla moneta che vale di più. Se una sola va sotto zero si cambiano le altre, quando il gioco dice quanto valgono. */
export function saldo(righe: unknown[], valori: Dati): Somma[] {
  const conto = new Map<string, number>();
  for (const r of righe) {
    const m = leggiMovimento(r);
    if (m) conto.set(m.che, (conto.get(m.che) ?? 0) + m.quante);
  }
  const vale = (che: string) => numero(oggetto(valori)[che]) ?? 0;
  const note = [...conto].filter(([che]) => vale(che) > 0);
  if (note.some(([, n]) => n < 0) && note.some(([, n]) => n > 0)) {
    let resto = note.reduce((n, [che, q]) => n + q * vale(che), 0);
    const segno = resto < 0 ? -1 : 1;
    resto = Math.abs(resto);
    for (const [che] of note) conto.delete(che);
    // Il resto si dà in oro, argento e rame; platino ed electrum solo se il gruppo ne ha.
    const viste = new Set(note.map(([che]) => che)),
      massima = Math.max(...note.map(([che]) => vale(che)));
    const tagli = Object.keys(valori)
      .filter((che) => vale(che) > 0 && (viste.has(che) || (CORRENTI.includes(che) && vale(che) < massima)))
      .sort((a, b) => vale(b) - vale(a));
    for (const che of tagli) {
      const n = Math.floor(resto / vale(che));
      if (n) conto.set(che, segno * n);
      resto -= n * vale(che);
    }
  }
  return [...conto]
    .filter(([, n]) => n)
    .sort((a, b) => vale(b[0]) - vale(a[0]))
    .map(([che, quante]) => ({ quante, che }));
}
