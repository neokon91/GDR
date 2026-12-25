// BOTTEGA: che cosa c'è in vendita e a quanto, una riga l'uno nella nota del posto: «3 × Pozione di guarigione, 50 mo».
import { conta, togliArticolo } from "./bottino";
import { conMigliaia, moneta, type Somma } from "./cassa";
import { piano, type Voce } from "./catalogo";
import { lista, numero, oggetto, testo, type Dati } from "./valori";

/** `quanti` manca quando ce n'è sempre: un pasto, un letto, un chiodo. */
export type Merce = { nome: string; quanti?: number; prezzo?: Somma };

const PREZZO =
  /(?:,\s*|\s+(?:a|per|da)\s+)(\d[\d.]*(?:,\d+)?)\s+(m[oaerp]|monet[ae]\s+(?:d['’]\s*|di\s+)\p{L}+|\p{L}+)$/iu;

/** «0,1 mo» è una moneta d'argento: mai mezze monete, se il gioco dice quanto valgono. */
export function leggiPrezzo(v: unknown, valori: Dati): Somma | null {
  const m = /^(\d[\d.]*(?:,\d+)?)\s+(\p{L}.*)$/u.exec(testo(v));
  if (!m) return null;
  const n = Number(m[1]!.replaceAll(".", "").replace(",", ".")),
    che = moneta(m[2]!);
  if (!n) return null;
  if (Number.isInteger(n)) return { quante: n, che };
  const vale = numero(oggetto(valori)[che]);
  return vale ? inMonete(n * vale, valori) : { quante: Math.max(1, Math.round(n)), che };
}
const TAGLI = ["mo", "ma", "mr"];
/** Un valore nelle monete che si usano al banco, arrotondato come farebbe chi vende. */
export function inMonete(base: number, valori: Dati): Somma {
  const vale = (che: string) => numero(oggetto(valori)[che]) ?? 0;
  for (const che of TAGLI) {
    const v = vale(che);
    if (v && (base >= 2 * v || (base >= v && base % v === 0))) return { quante: Math.round(base / v), che };
  }
  return { quante: Math.max(1, Math.round(base)), che: "mr" };
}
/** Contrattato: `quanto` è 0,9 per chi ha strappato il dieci per cento. */
export function ritocca(s: Somma, quanto: number, valori: Dati): Somma {
  if (quanto === 1) return s;
  const vale = numero(oggetto(valori)[s.che]);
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

/** Quello che scrive chi conduce: «3 pozioni di guarigione a 50 mo», «una mappa della costa, 5 mo». */
export function dalBanco(t: string): Merce | null {
  const x = leggiMerce(t);
  if (!x || x.quanti !== undefined) return x;
  const { quanti, nome } = conta(x.nome),
    pulito = togliArticolo(nome);
  return { ...x, nome: pulito.charAt(0).toUpperCase() + pulito.slice(1), quanti };
}

export type Bottega = { id: string; nome: string; regola: Dati };
export const botteghe = (regole: Dati): Bottega[] =>
  Object.entries(oggetto(regole.botteghe)).map(([id, r]) => ({
    id,
    nome: testo(oggetto(r).nome) || id,
    regola: oggetto(r),
  }));
/** Che bottega è, da come la si chiama: «Fucina di Gaspare» è un fabbro. */
export function cheBottega(tutte: Bottega[], ...detti: string[]): Bottega | undefined {
  const parole = detti.map((d) => piano(d).split(/[^\p{L}]+/u));
  // Prima il nome, poi il resto.
  for (const pp of parole) {
    const b = tutte.find((b) => lista(b.regola.parole).some((r) => pp.some((p) => p.startsWith(piano(testo(r))))));
    if (b) return b;
  }
  return undefined;
}

const categoria = (v: Voce) => v.riga.split(",")[0]!.trim();
/** Si paga e si consuma lì: non diventa un oggetto di nessuno. */
export const siConsuma = (regole: Dati, v: Voce | null): boolean =>
  !!v &&
  lista(regole.a_consumo)
    .map(testo)
    .some((x) => x === categoria(v) || x === v.nome);
/** Quanto costa una voce: il suo prezzo, o quello della sua rarità. */
export function costo(regole: Dati, v: Voce): Somma | null {
  const suo = leggiPrezzo(v.gioco.costo, oggetto(regole.monete));
  if (suo) return suo;
  const raro = oggetto(oggetto(regole.rarita)[testo(v.gioco.rarita)]),
    quante = numero(raro.valore);
  if (!quante) return null;
  const meta = lista(regole.monouso).map(testo).includes(categoria(v));
  return { quante: meta ? quante / 2 : quante, che: "mo" };
}

/** Se questi soldi bastano; quando le monete non si sanno confrontare, si crede a chi conduce. */
export function basta(resta: Somma[], prezzo: Somma, valori: Dati): boolean {
  const vale = (s: Somma) => s.quante * (numero(valori[s.che]) ?? NaN),
    ha = resta.reduce((n, s) => n + vale(s), 0);
  return !(ha < vale(prezzo));
}

function pescane<T>(tra: T[], quante: number, caso: () => number): T[] {
  const resto = [...tra],
    out: T[] = [];
  while (resto.length && out.length < quante) out.push(resto.splice(Math.floor(caso() * resto.length), 1)[0]!);
  return out;
}
/** Quello che c'è oggi sugli scaffali: le cose da poco in quantità, quelle care una per volta. */
export function rifornisci(b: Bottega, voci: Voce[], regole: Dati, caso: () => number = Math.random): Merce[] {
  const { regola } = b,
    valori = oggetto(regole.monete),
    righe = lista(regola.righe).map(testo),
    nomi = lista(regola.nomi).map((x) => piano(testo(x)));
  const mai = lista(regole.mai_in_vendita).map(testo);
  const base = (s: Somma | null) => (s ? s.quante * (numero(valori[s.che]) ?? 1) : 0),
    d = (n: number) => 1 + Math.floor(caso() * n);
  const sue = voci.filter(
    (v) =>
      testo(v.gioco.costo) &&
      !mai.includes(v.nome) &&
      (righe.includes(categoria(v)) || nomi.some((n) => piano(v.nome).startsWith(n))),
  );
  const magici = oggetto(regola.magici),
    rari = voci.filter(
      (v) => lista(magici.righe).map(testo).includes(categoria(v)) && lista(magici.rarita).includes(v.gioco.rarita),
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
  return [...pescane(sue, numero(regola.quante) ?? 8, caso), ...pescane(rari, numero(magici.quanti) ?? 0, caso)]
    .map((v) => ({ m: una(v), v: base(costo(regole, v)) }))
    .sort((a, b) => a.v - b.v)
    .map((x) => x.m);
}
