/**
 * @file Generatori di elementi con i campi della scheda già compilati. Le colonne sono in `dati/generatori/`; i valori
 * presi dal mondo sono forniti dal chiamante.
 */
import { riempi as conNomi } from "./articoli";
import { adatte } from "./assi";
import { tira } from "./dadi";
import type { IdTipo } from "./entita";
import { parse } from "yaml";
import { lista, numero, oggetto, testo, type Dati } from "./valori";

export type Generatore = {
  id: string;
  nome: string;
  icona: string;
  /** Gruppo di appartenenza nell'elenco. */
  gruppo: string;
  /** Numero di risultati prodotti insieme. */
  quanti: number;
  /** Tipo della nota creata; vuoto se il risultato è un semplice appunto. */
  tipo: IdTipo | "";
  /** Generi possibili, selezionati prima del profilo. */
  generi: string[];
  /** Modello del nome, con i segnaposti delle colonne. */
  titolo: string;
  /** Campi della scheda e relativi modelli. */
  campi: Record<string, string>;
  colonne: Record<string, string[]>;
};
/** `usciti`: valore estratto da ogni colonna, usato dai moduli per associare una voce del catalogo. */
export type Generato = {
  di: Generatore;
  titolo: string;
  campi: Record<string, string>;
  usciti: Record<string, string>;
  /** Profilo generato per primo, che determina le voci ammesse. */
  assi: Dati;
};
export type Spunti = Record<string, Record<string, string[]>>;

/** Il valore `"*"` usa i suggerimenti predefiniti del campo. */
export function leggiGeneratori(yaml: string, spunti: Spunti = {}): Generatore[] {
  return Object.entries(oggetto(parse(yaml))).map(([id, x]) => {
    const g = oggetto(x),
      testi = (v: unknown) => Object.fromEntries(Object.entries(oggetto(v)).map(([k, t]) => [k, testo(t)]));
    const tipo = testo(g.tipo) as IdTipo | "",
      campi = testi(g.campi),
      colonne = Object.fromEntries(Object.entries(oggetto(g.colonne)).map(([k, v]) => [k, lista(v).map(testo)]));
    for (const [k, m] of Object.entries(campi))
      if (m === "*") {
        colonne[k] = spunti[tipo]?.[k] ?? [];
        campi[k] = `{${k}}`;
      }
    return {
      id,
      nome: testo(g.nome),
      icona: testo(g.icona),
      gruppo: testo(g.gruppo),
      quanti: numero(g.quanti) ?? 1,
      tipo,
      generi: lista(g.genere).map(testo).filter(Boolean),
      titolo: testo(g.titolo),
      campi,
      colonne,
    };
  });
}
/** Note citate, indipendentemente dall'articolo. */
const link = (t: string): string[] => (t.match(/\[\[[^\]|]+/g) ?? []).map((l) => l.slice(2));
/** Sostituisce `{colonna}` con il valore estratto; le chiavi sconosciute sono richieste al mondo. */
const riempi = (modello: string, usciti: Record<string, string>, dal: (k: string) => string) =>
  conNomi(modello, (k) => usciti[k] ?? tira(k)?.totale.toString() ?? dal(k)).trim();

const maiuscola = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Estrae una voce diversa dalla precedente. Può contenere riferimenti al mondo: «deve dei soldi a {personaggio}». */
function esce(
  g: Generatore,
  k: string,
  usciti: Record<string, string>,
  dal: (chiave: string) => string,
  caso: () => number,
  assi: Dati,
): string {
  const { [k]: prima, ...altri } = usciti,
    v = adatte(g.colonne[k]!, assi),
    pesca = () => riempi(v[Math.floor(caso() * v.length)] ?? "", altri, dal);
  // Ogni nota è citata una sola volta, per evitare contraddizioni.
  const gia = link(Object.values(altri).join(" "));
  let x = pesca();
  for (let i = 0; i < 20 && (x === prima || link(x).some((l) => gia.includes(l))); i++) x = pesca();
  return x;
}

/** Rigenera un solo elemento, `titolo` o un campo. */
export function ritira(
  g: Generato,
  quale: string,
  dal: (chiave: string) => string,
  caso: () => number = Math.random,
): Generato {
  const { di } = g,
    modello = quale === "titolo" ? di.titolo : (di.campi[quale] ?? ""),
    cita = (m: string, k: string) => m.includes(`{${k}}`),
    nuove = Object.keys(di.colonne).filter((k) => cita(modello, k)),
    usciti = { ...g.usciti };
  for (const k of nuove) usciti[k] = esce(di, k, usciti, dal, caso, g.assi);
  // I campi che usano la stessa colonna sono aggiornati insieme.
  const cambia = (chi: string, m: string) => chi === quale || nuove.some((k) => cita(m, k));
  return {
    di,
    usciti,
    assi: g.assi,
    titolo: cambia("titolo", di.titolo) ? maiuscola(riempi(di.titolo, usciti, dal)) : g.titolo,
    campi: Object.fromEntries(
      Object.entries(di.campi).map(([k, m]) => [k, cambia(k, m) ? maiuscola(riempi(m, usciti, dal)) : g.campi[k]!]),
    ),
  };
}

export function genera(
  g: Generatore,
  dal: (chiave: string) => string,
  caso: () => number = Math.random,
  assi: Dati = {},
): Generato {
  const usciti: Record<string, string> = {};
  for (const k of Object.keys(g.colonne)) usciti[k] = esce(g, k, usciti, dal, caso, assi);
  return {
    di: g,
    titolo: maiuscola(riempi(g.titolo, usciti, dal)),
    campi: Object.fromEntries(Object.entries(g.campi).map(([k, m]) => [k, maiuscola(riempi(m, usciti, dal))])),
    usciti,
    assi,
  };
}
/** Estrae i nomi dal campo di una cultura: «Es. Marek, Ilse; di famiglia Torvald». */
export const nomiDa = (t: string): string[] =>
  t
    .split(/[,;:.\n]|\be\b/)
    .map((x) => x.trim())
    .filter((x) => /^\p{Lu}[\p{L}'’-]{1,20}(\s\p{Lu}[\p{L}'’-]{1,20})?$/u.test(x) && x !== "Es");
