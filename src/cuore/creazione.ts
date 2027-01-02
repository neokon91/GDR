/**
 * @file Creazione di un personaggio: metodi per i punteggi e valori determinati da classe, specie e background. I
 * metodi sono definiti dal modulo in `regole.creazione`.
 */
import type { Voce } from "./catalogo";
import { tira } from "./dadi";
import { modificatore, ricava } from "./giocante";
import type { Regole } from "./regole";
import { lista, numero, oggetto, testo, type Dati } from "./valori";

export type Creazione = {
  caratteristiche: string[];
  /** Serie predefinita di punteggi. */
  serie: number[];
  /** Costo di ogni punteggio e totale dei punti disponibili. */
  punti: { totale: number; costi: Record<string, number> } | null;
  /** Formula di tiro di un punteggio: `4d6kh3`. */
  tiro: string;
  /** Priorità delle caratteristiche per classe. */
  consigliate: Record<string, string[]>;
  /** Distribuzioni degli aumenti da background: `[2, 1]` o `[1, 1, 1]`. */
  aumenti: number[][];
  massimo: number;
  /** Abilità e caratteristica associata. */
  abilita: Record<string, string>;
  /** Punti ferita indipendenti dalla classe: `1d6`. */
  pf: string;
  /** Punti ferita aggiuntivi per livello, per specie. */
  pf_in_piu: Record<string, number>;
  /** Caratteristica sommata alla Destrezza senza armatura, per classe. */
  ca: Record<string, string>;
};
export type Metodo = "serie" | "punti" | "tiro";
export const metodi = (c: Creazione): Metodo[] => [
  ...(c.serie.length ? (["serie"] as const) : []),
  ...(c.punti ? (["punti"] as const) : []),
  ...(c.tiro ? (["tiro"] as const) : []),
];

export type Tirato = { valore: number; dadi: { valore: number; tenuto: boolean }[] };
export const tiraPunteggi = (c: Creazione, caso: () => number = Math.random): Tirato[] =>
  c.caratteristiche.map(() => {
    const t = tira(c.tiro, caso);
    return { valore: t?.totale ?? 10, dadi: t?.dadi.map(({ valore, tenuto }) => ({ valore, tenuto })) ?? [] };
  });
/** Assegna i punteggi in base alla priorità della classe o, in sua assenza, nell'ordine ottenuto. */
export function distribuisci(
  c: Creazione,
  valori: number[],
  classe = "",
  voce: Voce | null = null,
): Record<string, number> {
  const primarie = parole(riga(voce, "Caratteristica primaria")).filter((k) => c.caratteristiche.includes(k)),
    ordine =
      c.consigliate[classe.toLowerCase()] ??
      // Per le classi personalizzate usa la caratteristica primaria, seguita dalla Costituzione.
      (primarie.length
        ? [...new Set([...primarie, "costituzione"])].filter((k) => c.caratteristiche.includes(k))
        : null);
  if (!ordine) return Object.fromEntries(c.caratteristiche.map((k, i) => [k, valori[i] ?? 10]));
  const alti = [...valori].sort((a, b) => b - a),
    prima = [...ordine, ...c.caratteristiche.filter((k) => !ordine.includes(k))];
  return Object.fromEntries(c.caratteristiche.map((k) => [k, alti[prima.indexOf(k)] ?? 10]));
}
/** Assegnare il valore di un'altra caratteristica equivale a scambiarle. */
export function scambia(ora: Record<string, number>, k: string, valore: number): Record<string, number> {
  const altra = Object.keys(ora).find((x) => x !== k && ora[x] === valore);
  return altra ? { ...ora, [altra]: ora[k]!, [k]: valore } : ora;
}
/** Punti residui, negativi se superati. `null` se un punteggio non è acquistabile. */
export function restano(c: Creazione, ora: Record<string, number>): number | null {
  let r = c.punti?.totale ?? 0;
  for (const k of c.caratteristiche) {
    const costo = c.punti?.costi[String(ora[k])];
    if (costo === undefined) return null;
    r -= costo;
  }
  return r;
}
export const compra = (c: Creazione): Record<string, number> => {
  const minimo = Math.min(...Object.keys(c.punti?.costi ?? { 8: 0 }).map(Number));
  return Object.fromEntries(c.caratteristiche.map((k) => [k, minimo]));
};

// --- Dati del catalogo ---
export const riga = (v: Voce | null, che: string): string =>
  new RegExp(`^\\*\\*${che}\\*\\* (.+)$`, "m").exec(v?.testo ?? "")?.[1]?.trim() ?? "";
const parole = (t: string) =>
  t
    .split(/,| e /)
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean);
/** Numero di abilità selezionabili ed elenco; senza elenco sono ammesse tutte. */
export function daScegliere(c: Creazione, classe: Voce | null): { quante: number; fra: string[] } {
  const m = /^(\d+) a scelta(?: fra (.+))?$/.exec(riga(classe, "Abilità")),
    tutte = Object.keys(c.abilita),
    fra = m?.[2] ? parole(m[2]).filter((x) => tutte.includes(x)) : tutte;
  return { quante: Number(m?.[1] ?? 0), fra };
}
export const delBackground = (c: Creazione, b: Voce | null) => ({
  caratteristiche: parole(riga(b, "Caratteristiche")).filter((x) => c.caratteristiche.includes(x)),
  abilita: parole(riga(b, "Abilità")).filter((x) => x in c.abilita),
  talento: riga(b, "Talento"),
  strumenti: riga(b, "Strumenti"),
});
/** Nomi dei privilegi ottenuti fino al livello indicato. */
export const privilegi = (classe: Voce | null, livello: number): string[] =>
  [...(classe?.testo ?? "").matchAll(/^\*\*(\d+)º livello: ([^*]+?)\.?\*\*/gm)]
    .filter((m) => Number(m[1]) <= livello)
    .map((m) => m[2]!);

export type Scelte = {
  classe: string;
  specie: string;
  background: string;
  livello: number;
  /** Punteggi prima degli aumenti; vuoto se non assegnati. */
  base: Record<string, number>;
  aumenti: Record<string, number>;
  abilita: string[];
  voci: { classe: Voce | null; specie: Voce | null; background: Voce | null };
};
const maiuscola = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const finali = (c: Creazione, s: Pick<Scelte, "base" | "aumenti">): Record<string, number> =>
  Object.fromEntries(
    Object.entries(s.base).map(([k, v]) => [k, Math.max(v, Math.min(c.massimo, v + (s.aumenti[k] ?? 0)))]),
  );

/** Valori della scheda. Le scelte mancanti non sono compilate. */
export function componi(regole: Regole, s: Scelte, caso: () => number = Math.random): Dati {
  const c = regole.creazione;
  if (!c) return {};
  const punteggi = finali(c, s),
    { classe, specie, background } = s.voci,
    livello = Math.max(1, Math.floor(s.livello || 1)),
    b = delBackground(c, background),
    conClasse = Object.keys(regole.giocante.dado_vita).length > 0,
    bc = 2 + Math.floor((livello - 1) / 4),
    mod = (k: string) => modificatore(punteggi[k]);
  const out: Dati = { ...punteggi };
  if (conClasse) {
    out.livello = livello;
    if (s.classe) out.classe = s.classe;
    if (s.background) out.background = s.background;
  }
  const di = oggetto(specie?.gioco);
  if (s.specie && conClasse)
    out.creatura = specie ? `${testo(di.creatura) || "umanoide"} (${s.specie.toLowerCase()})` : s.specie;
  for (const k of ["velocita", "sensi", "resistenze"]) if (testo(di[k])) out[k] = testo(di[k]);
  // Con più taglie ammesse («media o piccola») propone la prima.
  if (testo(di.taglia)) out.taglia = testo(di.taglia).split(" o ")[0]!;
  const tratti = lista(di.tratti).map(oggetto),
    suoi = privilegi(classe, livello);
  if (suoi.length) tratti.push({ nome: `Privilegi (${s.classe})`, testo: `${suoi.join(", ")}.` });
  if (b.talento) tratti.push({ nome: "Talento", testo: `${b.talento}.` });
  if (b.strumenti) tratti.push({ nome: "Strumenti", testo: `${maiuscola(b.strumenti.toLowerCase())}.` });
  if (tratti.length) out.tratti = tratti;
  if (Object.keys(punteggi).length) {
    const salvezze = parole(riga(classe, "Tiri salvezza")).filter((k) => k in punteggi);
    if (salvezze.length) out.tiri_salvezza = Object.fromEntries(salvezze.map((k) => [maiuscola(k), mod(k)! + bc]));
    const sa = [...new Set([...b.abilita, ...s.abilita])].filter((k) => k in c.abilita);
    if (sa.length)
      out.abilita = Object.fromEntries(sa.sort().map((k) => [maiuscola(k), (mod(c.abilita[k]!) ?? 0) + bc]));
    Object.assign(out, ricava(regole, out));
    const chiave = Object.keys(c.ca).find((k) => s.classe.toLowerCase().includes(k)),
      in_piu = Object.entries(c.pf_in_piu).find(([k]) => s.specie.toLowerCase().includes(k))?.[1] ?? 0;
    if (chiave && out.ca !== undefined) out.ca = numero(out.ca)! + Math.max(0, mod(c.ca[chiave]!) ?? 0);
    if (out.pf_max !== undefined) out.pf = out.pf_max = numero(out.pf_max)! + in_piu * livello;
    if (c.pf) out.pf = out.pf_max = tira(c.pf, caso)?.totale ?? 1;
  }
  return out;
}
