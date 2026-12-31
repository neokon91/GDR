/** @file Merce in vendita, una riga per articolo: «3 × Pozione di guarigione, 50 mo». */
import { conta, togliArticolo } from "./bottino";
import { conMigliaia, moneta, type Somma } from "./cassa";
import { piano, type Voce } from "./catalogo";
import type { Bottega, Regole } from "./regole";
import { testo } from "./valori";

type Valori = Regole["monete"];

/** `quanti` è assente per gli articoli a disponibilità illimitata. */
export type Merce = { nome: string; quanti?: number; prezzo?: Somma };

const PREZZO =
  /(?:,\s*|\s+(?:a|per|da)\s+)(\d[\d.]*(?:,\d+)?)\s+(m[oaerp]|monet[ae]\s+(?:d['’]\s*|di\s+)\p{L}+|\p{L}+)$/iu;

/** Converte le frazioni nella moneta inferiore: «0,1 mo» equivale a una moneta d'argento. */
export function leggiPrezzo(v: unknown, valori: Valori): Somma | null {
  const m = /^(\d[\d.]*(?:,\d+)?)\s+(\p{L}.*)$/u.exec(testo(v));
  if (!m) return null;
  const n = Number(m[1]!.replaceAll(".", "").replace(",", ".")),
    che = moneta(m[2]!);
  if (!n) return null;
  if (Number.isInteger(n)) return { quante: n, che };
  const vale = valori[che];
  return vale ? inMonete(n * vale, valori) : { quante: Math.max(1, Math.round(n)), che };
}
const TAGLI = ["mo", "ma", "mr"];
/** Esprime un valore nelle monete d'uso comune, con arrotondamento commerciale. */
export function inMonete(base: number, valori: Valori): Somma {
  const vale = (che: string) => valori[che] ?? 0;
  for (const che of TAGLI) {
    const v = vale(che);
    if (v && (base >= 2 * v || (base >= v && base % v === 0))) return { quante: Math.round(base / v), che };
  }
  return { quante: Math.max(1, Math.round(base)), che: "mr" };
}
/** Applica una variazione al prezzo: 0,9 corrisponde a uno sconto del 10%. */
export function ritocca(s: Somma, quanto: number, valori: Valori): Somma {
  if (quanto === 1) return s;
  const vale = valori[s.che];
  return vale
    ? inMonete(s.quante * vale * quanto, valori)
    : { ...s, quante: Math.max(1, Math.round(s.quante * quanto)) };
}

export function leggiMerce(v: unknown): Merce | null {
  const t = testo(v),
    m = /^(?:(\d+)\s*×\s*)?(.+)$/u.exec(t);
  if (!m) return null;
  const p = PREZZO.exec(m[2]!),
    nome = (p ? m[2]!.slice(0, p.index) : m[2]!).trim();
  if (!nome) return null;
  const quante = p && Number(p[1]!.replaceAll(".", ""));
  return {
    nome,
    ...(m[1] !== undefined && { quanti: Number(m[1]) }),
    ...(quante && { prezzo: { quante, che: moneta(p[2]!) } }),
  };
}
export const scriviMerce = (x: Merce): string =>
  `${x.quanti === undefined ? "" : `${x.quanti} × `}${x.nome}${x.prezzo ? `, ${conMigliaia(x.prezzo.quante)} ${x.prezzo.che}` : ""}`;

/** Interpreta un articolo inserito manualmente: «3 pozioni di guarigione a 50 mo». */
export function dalBanco(t: string): Merce | null {
  const x = leggiMerce(t);
  if (!x || x.quanti !== undefined) return x;
  const { quanti, nome } = conta(x.nome),
    pulito = togliArticolo(nome);
  return { ...x, nome: pulito.charAt(0).toUpperCase() + pulito.slice(1), quanti };
}

/** Riconosce il tipo di bottega dal nome: «Fucina di Gaspare» è un fabbro. */
export function cheBottega(tutte: Bottega[], ...detti: string[]): Bottega | undefined {
  const parole = detti.map((d) => piano(d).split(/[^\p{L}]+/u));
  // Esamina prima il nome, poi gli altri campi.
  for (const pp of parole) {
    const b = tutte.find((b) => b.parole.some((r) => pp.some((p) => p.startsWith(piano(r)))));
    if (b) return b;
  }
  return undefined;
}

const categoria = (v: Pick<Voce, "riga">) => v.riga.split(",")[0]!.trim();
/** Articolo consumato sul posto, non assegnato a un personaggio. */
export const siConsuma = (regole: Regole, v: Voce | null): boolean =>
  !!v && regole.a_consumo.some((x) => x === categoria(v) || x === v.nome);
/** Prezzo di una voce o, in sua assenza, quello previsto per la rarità. */
export function costo(regole: Regole, v: Pick<Voce, "riga" | "gioco">): Somma | null {
  const suo = leggiPrezzo(v.gioco.costo, regole.monete);
  if (suo) return suo;
  const quante = regole.rarita[testo(v.gioco.rarita)];
  if (!quante) return null;
  const meta = regole.monouso.includes(categoria(v));
  return { quante: meta ? quante / 2 : quante, che: "mo" };
}

/**
 * Probabilità su 6 che la merce rubata sia riconosciuta: cresce con la notorietà dell'oggetto, da 1 a 5, ed è minima
 * presso un ricettatore.
 */
export const rischioFurto = (notorieta: number | undefined, ricettatore: boolean): number => {
  const nota = Math.max(1, Math.min(5, notorieta ?? 2));
  return ricettatore ? Math.max(0, nota - 3) : nota;
};

/** Verifica la disponibilità della somma. Se le monete non sono confrontabili, l'acquisto è ammesso. */
export function basta(resta: Somma[], prezzo: Somma, valori: Valori): boolean {
  const vale = (s: Somma) => s.quante * (valori[s.che] ?? NaN),
    ha = resta.reduce((n, s) => n + vale(s), 0);
  return !(ha < vale(prezzo));
}

function pescane<T>(tra: T[], quante: number, caso: () => number): T[] {
  const resto = [...tra],
    out: T[] = [];
  while (resto.length && out.length < quante) out.push(resto.splice(Math.floor(caso() * resto.length), 1)[0]!);
  return out;
}
/** Genera l'assortimento: quantità elevate per gli articoli economici, unità singole per quelli costosi. */
export function rifornisci(b: Bottega, voci: Voce[], regole: Regole, caso: () => number = Math.random): Merce[] {
  const valori = regole.monete,
    nomi = b.nomi.map(piano);
  const base = (s: Somma | null) => (s ? s.quante * (valori[s.che] ?? 1) : 0),
    d = (n: number) => 1 + Math.floor(caso() * n);
  const sue = voci.filter(
    (v) =>
      testo(v.gioco.costo) &&
      !regole.mai_in_vendita.includes(v.nome) &&
      (b.righe.includes(categoria(v)) || nomi.some((n) => piano(v.nome).startsWith(n))),
  );
  const rari = voci.filter(
    (v) => b.magici.righe.includes(categoria(v)) && b.magici.rarita.includes(testo(v.gioco.rarita)),
  );
  const una = (v: Voce): Merce => {
    const prezzo = costo(regole, v),
      quanto = base(prezzo);
    const quanti = siConsuma(regole, v)
      ? undefined
      : quanto <= 100
        ? 2 + d(10)
        : quanto <= 2500
          ? d(4)
          : quanto <= 20000
            ? d(2)
            : 1;
    return { nome: v.nome, ...(quanti !== undefined && { quanti }), ...(prezzo && { prezzo }) };
  };
  return [...pescane(sue, b.quante, caso), ...pescane(rari, b.magici.quanti, caso)]
    .map((v) => ({ m: una(v), v: base(costo(regole, v)) }))
    .sort((a, b) => a.v - b.v)
    .map((x) => x.m);
}
