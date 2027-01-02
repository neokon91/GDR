/** @file Campi di una nota: pertinenza al genere, visibilità e forma leggibile dei valori. */
import { leggiRighe } from "../meccaniche";
import { lista, testo, type Dati } from "../valori";
import type { Campo, Tipo } from "./tipi";

/** Campo descrittivo principale del tipo, se previsto. */
export const campoFrase = (t: Tipo): string =>
  t.voce?.domande[0]?.campo ?? (t.campi.some((c) => c.chiave === "in_breve") ? "in_breve" : "");
/** Campo indipendente dai tipi. */
export const campoLibero = (chiave: string, etichetta: string, aiuto = ""): Campo => ({
  chiave,
  etichetta,
  aiuto,
  tipo: "testo",
  opzioni: [],
  libera: false,
  segreto: false,
  gruppo: "",
  base: false,
  per: [],
  da: "",
  poli: [],
  asse: false,
  generi: {},
  segno: "",
  pannello: "",
});

/** Campo escluso dall'elenco: asse o campo gestito da un pannello. */
export const aParte = (c: Campo): boolean => c.asse || !!c.pannello;
/** Asse con le descrizioni specifiche del genere, se presenti. */
export const perGenere = (c: Campo, genere: string): Campo => {
  const sue = c.generi[genere];
  return sue ? { ...c, poli: sue.poli, opzioni: c.opzioni.map((o, i) => ({ ...o, nome: sue.gradi[i]! })) } : c;
};

/**
 * Indica se un campo è visibile ai giocatori. Oltre ai campi riservati è escluso il ruolo nella storia, che rivelerebbe
 * la natura del personaggio.
 */
export const pubblico = (tipo: string, c: Campo): boolean =>
  !c.segreto && !(tipo === "personaggio" && c.chiave === "genere");
/** Generi ammessi o, con `-`, esclusi. Un elenco vuoto li ammette tutti. */
export const ammette = (per: string[], che: string[]): boolean => {
  const no = per.filter((x) => x.startsWith("-")),
    si = per.filter((x) => !x.startsWith("-"));
  return !no.some((x) => che.includes(x.slice(1))) && (!si.length || si.some((x) => che.includes(x)));
};

/** Indica se un campo è pertinente al genere. In assenza del genere valgono solo i campi comuni. */
export const riguarda = (c: Campo, che: string[]): boolean => ammette(c.per, che);
/** Caratteristiche della nota che determinano i campi: genere e campi sì/no attivi. */
export const cheCose = (campi: Campo[], fm: Dati): string[] =>
  [testo(fm.genere), ...campi.flatMap((c) => (c.tipo === "si_no" && fm[c.chiave] === true ? [c.chiave] : []))].filter(
    Boolean,
  );
/** Indica se un campo è visibile anche vuoto. */
export const diBase = (c: Campo, che: string[]): boolean =>
  riguarda(c, che) && (Array.isArray(c.base) ? c.base.some((x) => che.includes(x)) : c.base);
const POCHI = 3;
/**
 * Campi vuoti da mostrare in una sezione: di base o già usati in altre note del tipo. Se i rimanenti sono pochi sono
 * mostrati tutti; in assenza di campi abituali sono mostrati i primi.
 */
export function inVista(campi: Campo[], che: string[], usati: ReadonlySet<string>): Campo[] {
  const consueti = campi.filter((c) => diBase(c, che) || usati.has(c.chiave));
  if (campi.length - consueti.length < POCHI) return campi;
  return consueti.length ? consueti : campi.slice(0, 2);
}

/** Indica se il valore del campo è un elenco. */
export const eElenco = (c: Campo): boolean => c.tipo === "lista" || c.tipo === "scelte";
/**
 * Converte un testo in elenco. Nelle scelte multiple il testo è diviso solo se contiene un'opzione prevista o almeno
 * tre voci brevi, per conservare le frasi con virgole.
 */
export function aElenco(c: Campo, t: string): string[] {
  const voci = t.split(/\s*,\s*/).filter(Boolean);
  const divide =
    c.tipo === "lista" ||
    voci.some((v) => c.opzioni.some((o) => o.valore === v)) ||
    (voci.length > 2 && voci.every((v) => v.split(/\s+/).length < 4));
  return divide ? voci : t ? [t] : [];
}

/** Valore in forma leggibile; per le scelte, l'etichetta. */
export const leggibile = (c: Campo, v: unknown): string =>
  c.tipo === "righe"
    ? leggiRighe(v)
        .map((r) => r.testo)
        .join("; ")
    : eElenco(c)
      ? lista(v).map(testo).filter(Boolean).join(", ")
      : (c.opzioni.find((o) => o.valore === testo(v))?.nome ?? testo(v));
