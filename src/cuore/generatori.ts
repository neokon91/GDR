// GENERATORI: una cosa nuova pronta da giocare, coi campi della sua scheda già riempiti. Le colonne sono in
// `dati/generatori.yaml`; quello che pescano dal mondo lo dà chi li chiama.
import type { IdTipo } from "./entita";
import { parse } from "yaml";
import { lista, oggetto, testo } from "./valori";

export type Generatore = {
  id: string;
  nome: string;
  icona: string;
  /** Che nota nasce, se la tieni. Vuoto, resta un appunto. */
  tipo: IdTipo | "";
  genere: string;
  /** Come si chiama: un modello coi nomi delle colonne. */
  titolo: string;
  /** Campo della scheda, e il modello con cui si scrive. */
  campi: Record<string, string>;
  colonne: Record<string, string[]>;
};
/** `usciti`: che cosa è venuto da ogni colonna. Un modulo di gioco ci riconosce una sua voce. */
export type Generato = {
  di: Generatore;
  titolo: string;
  campi: Record<string, string>;
  usciti: Record<string, string>;
};

export function leggiGeneratori(yaml: string): Generatore[] {
  return Object.entries(oggetto(parse(yaml))).map(([id, x]) => {
    const g = oggetto(x),
      testi = (v: unknown) => Object.fromEntries(Object.entries(oggetto(v)).map(([k, t]) => [k, testo(t)]));
    return {
      id,
      nome: testo(g.nome),
      icona: testo(g.icona),
      tipo: testo(g.tipo) as IdTipo | "",
      genere: testo(g.genere),
      titolo: testo(g.titolo),
      campi: testi(g.campi),
      colonne: Object.fromEntries(Object.entries(oggetto(g.colonne)).map(([k, v]) => [k, lista(v).map(testo)])),
    };
  });
}
const link = (t: string): string[] => t.match(/\[\[[^\]]+\]\]/g) ?? [];
/** Mette in un modello `{colonna}` quello che è uscito; quello che nessuno conosce lo si chiede al mondo. */
const riempi = (modello: string, usciti: Record<string, string>, dal: (k: string) => string) =>
  modello.replace(/\{([^{}]+)\}/g, (_, k: string) => usciti[k] ?? dal(k)).trim();

const maiuscola = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Una voce da una colonna, diversa da quella di prima. Può citare a sua volta il mondo: «deve dei soldi a {personaggio}». */
function esce(
  g: Generatore,
  k: string,
  usciti: Record<string, string>,
  dal: (chiave: string) => string,
  caso: () => number,
): string {
  const { [k]: prima, ...altri } = usciti,
    v = g.colonne[k]!,
    pesca = () => riempi(v[Math.floor(caso() * v.length)] ?? "", altri, dal);
  // Chi vuole entrare nelle grazie di una fazione non si irrita a sentirla nominare: una nota esce una volta sola.
  const gia = link(Object.values(altri).join(" "));
  let x = pesca();
  for (let i = 0; i < 20 && (x === prima || link(x).some((l) => gia.includes(l))); i++) x = pesca();
  return x;
}

/** Ritira un pezzo solo, `titolo` o un campo, e lascia il resto com'era. */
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
  for (const k of nuove) usciti[k] = esce(di, k, usciti, dal, caso);
  // Due campi possono dire la stessa cosa con parole diverse: cambiano insieme.
  const cambia = (chi: string, m: string) => chi === quale || nuove.some((k) => cita(m, k));
  return {
    di,
    usciti,
    titolo: cambia("titolo", di.titolo) ? maiuscola(riempi(di.titolo, usciti, dal)) : g.titolo,
    campi: Object.fromEntries(
      Object.entries(di.campi).map(([k, m]) => [k, cambia(k, m) ? maiuscola(riempi(m, usciti, dal)) : g.campi[k]!]),
    ),
  };
}

export function genera(g: Generatore, dal: (chiave: string) => string, caso: () => number = Math.random): Generato {
  const usciti: Record<string, string> = {};
  for (const k of Object.keys(g.colonne)) usciti[k] = esce(g, k, usciti, dal, caso);
  return {
    di: g,
    titolo: maiuscola(riempi(g.titolo, usciti, dal)),
    campi: Object.fromEntries(Object.entries(g.campi).map(([k, m]) => [k, maiuscola(riempi(m, usciti, dal))])),
    usciti,
  };
}
/** I nomi scritti in una cultura: «Es. Marek, Ilse; di famiglia Torvald» diventa un elenco da cui pescare. */
export const nomiDa = (t: string): string[] =>
  t
    .split(/[,;:.\n]|\be\b/)
    .map((x) => x.trim())
    .filter((x) => /^\p{Lu}[\p{L}'’-]{1,20}(\s\p{Lu}[\p{L}'’-]{1,20})?$/u.test(x) && x !== "Es");
