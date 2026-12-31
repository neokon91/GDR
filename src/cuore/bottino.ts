/** @file Analisi di un bottino scritto in linguaggio naturale: «200 mo, una spada d'argento». */
import { conMigliaia, moneta, type Somma } from "./cassa";
import { destinazione } from "./modello";
import { testo } from "./valori";

export type Pezzo = {
  nome: string;
  /** Quantità indicata nel testo: «2 pozioni». */
  quanti: number;
  /** Somma di denaro: quantità e moneta. È divisa tra i personaggi e non genera oggetti. */
  monete?: Somma;
};

const MONETE = /^(?:circa\s+)?(\d[\d.]*)\s+(m[oaerp]|monet[ae](?:\s+(?:d['’]\s*|di\s+)\p{L}+)?)$/iu;
/** Esperienza, non oggetti: «300 PE», «150 PE a testa». */
const ESPERIENZA = /(\d[\d.]*)\s*(?:pe|px|punti\s+esperienza)(?![\p{L}\d])(\s+(?:a\s+testa|ciascuno|per\s+uno))?/iu;
export function esperienza(t: string): { quanti: number; aTesta: boolean } | null {
  const m = ESPERIENZA.exec(t),
    quanti = m ? Number(m[1]!.replaceAll(".", "")) : 0;
  return quanti > 0 ? { quanti, aTesta: !!m![2] } : null;
}
/** Il testo che segue una somma è una voce distinta: «100 mo e gioielli». */
const NUMERI = ["due", "tre", "quattro", "cinque", "sei", "sette", "otto", "nove", "dieci"];
const QUANTI = new RegExp(`^(\\d{1,3}|${NUMERI.join("|")})\\s+(?=\\p{L})`, "iu");
const DOPO_LE_MONETE = /(\d\s+(?:m[oaerp]|monet[ae](?:\s+(?:d['’]\s*|di\s+)\p{L}+)?))\s+e(?=\s)/giu;
const ARTICOLO = /^(?:un['’]\s*|un[oa]?\s+|il\s+|l['’]\s*|l[oae]\s+|i\s+|gli\s+)/iu;

export const togliArticolo = (t: string): string => t.replace(ARTICOLO, "").trim();
/** Quantità e nome: «due pozioni», «2 pozioni». */
export function conta(t: string): { quanti: number; nome: string } {
  const n = QUANTI.exec(t);
  return n
    ? { quanti: Number(n[1]) || NUMERI.indexOf(n[1]!.toLowerCase()) + 2, nome: t.slice(n[0].length) }
    : { quanti: 1, nome: t };
}

export function pezziDiBottino(t: string): Pezzo[] {
  const cose = new Map<string, Pezzo>(),
    monete = new Map<string, number>();
  // Le virgole interne a un collegamento fanno parte del nome. «Corda e rampino» resta un'unica voce, «una spada e un
  // elmo» no.
  for (const x of t
    .replace(new RegExp(ESPERIENZA, "giu"), ",")
    .replace(DOPO_LE_MONETE, "$1,")
    .split(/[,;\n](?![^[]*\]\])|\.(?=\s|$)|\s+e\s+(?=\d|un[oa]?\s|(?:un|l)['’]|(?:il|lo|la|i|gli|le)\s|\[\[)/iu)) {
    const scritto = x.trim().replace(/^e\s+/i, "");
    const link = /^[^[]*(\[\[[^\]]+\]\])/.exec(scritto)?.[1];
    const nome = link ? destinazione(link).split("/").pop()! : togliArticolo(scritto);
    if (!nome) continue;
    const m = MONETE.exec(nome);
    if (m) {
      // Somma le quantità della stessa moneta.
      const che = moneta(m[2]!);
      monete.set(che, (monete.get(che) ?? 0) + Number(m[1]!.replaceAll(".", "")));
      continue;
    }
    const { nome: cosa, quanti } = link ? { nome, quanti: 1 } : conta(nome);
    if (!cose.has(cosa.toLowerCase()))
      cose.set(cosa.toLowerCase(), { nome: cosa.charAt(0).toUpperCase() + cosa.slice(1), quanti });
  }
  return [
    ...[...monete].map(([che, quante]) => ({
      nome: `${conMigliaia(quante)} ${che}`,
      quanti: 1,
      monete: { quante, che },
    })),
    ...cose.values(),
  ];
}

/** Esempio: «200 mo in tre: 66 a testa, ne restano 2.» */
export function aTesta(quante: number, quanti: number): string {
  if (quanti < 2) return "";
  const parte = Math.floor(quante / quanti),
    resto = quante % quanti;
  if (!parte) return "";
  return `${conMigliaia(parte)} a testa${resto ? `, ${resto === 1 ? "ne resta 1" : `ne restano ${resto}`}` : ""}`;
}

/** Registro delle assegnazioni nella nota di origine: «[[Leandro]] 1 × Pozione di guarigione (Ruota rotta)». */
export type Presa = { chi: string; quanti: number; che: string };
export function leggiPresa(v: unknown): Presa | null {
  const m = /^(\[\[[^\]]+\]\])\s+(\d+)\s*×\s*(.+)$/u.exec(testo(v));
  return m && { chi: m[1]!, quanti: Number(m[2]), che: m[3]!.trim() };
}
export const scriviPresa = (x: Presa): string => `${x.chi} ${x.quanti} × ${x.che}`;

/**
 * Quantità nel dettaglio di una relazione: «×3» vale tre, l'assenza vale uno. `null` se il dettaglio ha altro
 * significato.
 */
export function quantiNe(detto: string): number | null {
  if (!detto) return 1;
  const m = /^×\s*(\d+)$/.exec(detto);
  return m ? Number(m[1]) : null;
}
/** Quantità assegnata con un clic: una unità, o la quota individuale per quantità elevate. */
export const perVolta = (quanti: number, gruppo: number): number => (quanti <= 6 ? 1 : Math.ceil(quanti / gruppo));
