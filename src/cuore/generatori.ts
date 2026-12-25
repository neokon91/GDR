// GENERATORI: una cosa nuova pronta da giocare, coi campi della sua scheda già riempiti. Le colonne sono in
// `dati/generatori.yaml`; quello che pescano dal mondo lo dà chi li chiama.
import { parse } from "yaml";
import { lista, oggetto, testo } from "./valori";

export type Generatore = {
  id: string;
  nome: string;
  icona: string;
  /** Che nota nasce, se la tieni. Vuoto, resta un appunto. */
  tipo: string;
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
      tipo: testo(g.tipo),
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

export function genera(g: Generatore, dal: (chiave: string) => string, caso: () => number = Math.random): Generato {
  const usciti: Record<string, string> = {};
  // Una voce può citare a sua volta il mondo: «deve dei soldi a {personaggio}».
  for (const [k, v] of Object.entries(g.colonne)) {
    const pesca = () => riempi(v[Math.floor(caso() * v.length)] ?? "", usciti, dal);
    // Chi vuole entrare nelle grazie di una fazione non si irrita a sentirla nominare: una nota esce una volta sola.
    const gia = link(Object.values(usciti).join(" "));
    let x = pesca();
    for (let i = 0; i < 20 && link(x).some((l) => gia.includes(l)); i++) x = pesca();
    usciti[k] = x;
  }
  const maiuscola = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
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
