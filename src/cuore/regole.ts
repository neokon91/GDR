/**
 * @file Lettura e validazione delle regole numeriche di un modulo. Gli errori sono segnalati e non sostituiti
 * silenziosamente dai valori predefiniti.
 */
import type { Creazione } from "./creazione";
import { tira } from "./dadi";
import { EFFETTI, type Effetto } from "./meteo";
import type { Tipico } from "./misura";
import type { Livelli, Magia } from "./progressione";
import { lista, numero, oggetto, testo, type Dati } from "./valori";

export type Bottega = {
  id: string;
  nome: string;
  /** Radici delle parole che identificano la bottega: «fucin» per la Fucina di Gaspare. */
  parole: string[];
  /** Categorie del catalogo in vendita. */
  righe: string[];
  /** Singoli articoli, individuati dall'inizio del nome. */
  nomi: string[];
  quante: number;
  magici: { righe: string[]; rarita: string[]; quanti: number };
};
export type Terreno = { passo: string; foraggiare?: number; orientarsi?: number; cercare?: number };
export type Regole = {
  /** Scheda del personaggio giocante: campi, ordine e abbreviazioni. */
  giocante: {
    righe: string[][];
    sigle: Record<string, string>;
    modificatori: string[];
    dado_vita: Record<string, number>;
  };
  /** Valore delle monete rispetto alla più piccola. Se vuoto, le monete non sono convertibili. */
  monete: Record<string, number>;
  botteghe: Bottega[];
  mai_in_vendita: string[];
  /** Categorie o voci consumate sul posto. */
  a_consumo: string[];
  /** Valore in monete d'oro degli oggetti magici, per rarità. */
  rarita: Record<string, number>;
  /** Categorie di oggetti magici a uso singolo, con valore dimezzato. */
  monouso: string[];
  /** Quota del prezzo riconosciuta alla rivendita; 0 se non prevista. */
  rivendita: number;
  /** Quota del prezzo pagata da un ricettatore; in assenza di un valore, metà della rivendita. */
  ricettazione: number;
  /** Creature per terreno, individuate dall'inizio del nome. */
  habitat: Record<string, string[]>;
  /** Terreno associato al genere di un luogo. */
  terreno_di: Record<string, string>;
  /** Punti esperienza per livello, dal primo. */
  crescita: number[];
  /** Difficoltà degli scontri: soglie per livello e valore degli avversari per grado di sfida. */
  sfida: {
    nomi: string[];
    oltre: string;
    livelli: Record<string, number[]>;
    gradi: Record<string, number>;
    tipici: Record<string, Tipico>;
  } | null;
  danni: string[];
  concentrazione: { minimo: number; massimo: number };
  influenza: { cd: number; o_la_sua: string; prove: string; atteggiamento: Record<string, string> } | null;
  viaggio: { fatica: string; terreni: Record<string, Terreno>; meteo: Partial<Record<Effetto, string>> };
  /** Prove di conoscenza per `tipo` o `tipo.genere`. */
  sapere: { cd: number; prove: Record<string, string> };
  /** Regole di creazione del personaggio; `null` se non definite. */
  creazione: Creazione | null;
  livelli: Livelli | null;
  magia: Magia | null;
};

/** Interpreta i formati numerici dei manuali: `5.900`, `1/4`. */
export function punti(v: unknown): number | undefined {
  const s = testo(v).trim();
  return /^\d{1,3}(\.\d{3})+$/.test(s) ? Number(s.replace(/\./g, "")) : numero(s);
}

const parole = (v: unknown) => lista(v).map(testo).filter(Boolean);
const testi = (v: unknown) => Object.fromEntries(Object.entries(oggetto(v)).map(([k, x]) => [k, testo(x)]));
/** Suggerisce la parola corretta in caso di errore di battitura. */
export function forse(scritta: string, note: string[]): string {
  const vicine = (a: string, b: string) => {
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0,
      j = 0;
    while (a[i] !== undefined && a[i] === b[i]) i++;
    while (j < Math.min(a.length, b.length) - i && a.at(-1 - j) === b.at(-1 - j)) j++;
    return Math.max(a.length, b.length) - i - j <= 1;
  };
  return note.find((x) => vicine(scritta, x)) ?? "";
}

const DI_CREAZIONE = [
  "caratteristiche",
  "serie",
  "punti",
  "tiro",
  "consigliate",
  "aumenti",
  "massimo",
  "abilita",
  "pf",
  "pf_in_piu",
  "ca",
] as const satisfies readonly (keyof Creazione)[];
const CHIAVI = [
  "giocante",
  "monete",
  "botteghe",
  "mai_in_vendita",
  "a_consumo",
  "rarita",
  "monouso",
  "rivendita",
  "ricettazione",
  "habitat",
  "terreno_di",
  "crescita",
  "sfida",
  "danni",
  "concentrazione",
  "influenza",
  "viaggio",
  "sapere",
  "creazione",
  "livelli",
  "magia",
] as const satisfies readonly (keyof Regole)[];

/** Lettura dei valori con segnalazione delle chiavi e dei numeri non validi. */
function lettore(dove: string, guai: string[]) {
  const male = (x: string) => void guai.push(dove ? `${dove}, regole: ${x}` : x);
  const solo = <K extends string>(d: Dati, chiavi: readonly K[], in_ = ""): Record<K, unknown> => {
    for (const k of Object.keys(d))
      if (!(chiavi as readonly string[]).includes(k)) {
        const suo = forse(k, [...chiavi]);
        male(`${in_ && `${in_}: `}«${k}» non è riconosciuto${suo && `. Forse «${suo}»?`}`);
      }
    return d as Record<K, unknown>;
  };
  const conta = (x: unknown, che: string, altrimenti: number): number => {
    if (x === undefined || x === null) return altrimenti;
    const n = punti(x);
    if (n === undefined) male(`${che}: «${testo(x)}» non è un numero`);
    return n ?? altrimenti;
  };
  const numeri = (x: unknown, che: string): Record<string, number> =>
    Object.fromEntries(
      Object.entries(oggetto(x)).flatMap(([k, y]) => {
        const n = conta(y, `${che}, «${k}»`, NaN);
        return Number.isNaN(n) ? [] : [[k, n]];
      }),
    );
  const elenco = (x: unknown, che: string) => lista(x).map((y, i) => conta(y, `${che}, il numero ${i + 1}`, 0));
  return { male, solo, conta, numeri, elenco };
}
type Lettore = ReturnType<typeof lettore>;

function leggiBotteghe({ solo, conta, male }: Lettore, x: unknown): Bottega[] {
  return Object.entries(oggetto(x)).flatMap(([id, y]) => {
    // Nelle regole della casa, `fabbro: ~` rimuove la voce.
    if (y === null) return [];
    const b = solo(oggetto(y), ["nome", "parole", "righe", "nomi", "quante", "magici"], `botteghe, ${id}`),
      magici = solo(oggetto(b.magici), ["righe", "rarita", "quanti"], `botteghe, ${id}, magici`),
      righe = parole(b.righe),
      nomi = parole(b.nomi);
    if (!righe.length && !nomi.length) male(`botteghe, ${id}: mancano le «righe» o i «nomi» di quello che vende`);
    return [
      {
        id,
        nome: testo(b.nome) || id,
        parole: parole(b.parole),
        righe,
        nomi,
        quante: conta(b.quante, `botteghe, ${id}, quante`, 8),
        magici: {
          righe: parole(magici.righe),
          rarita: parole(magici.rarita),
          quanti: conta(magici.quanti, `botteghe, ${id}, magici, quanti`, 0),
        },
      },
    ];
  });
}

function leggiViaggio({ solo, conta }: Lettore, x: unknown): Regole["viaggio"] {
  const viaggio = solo(oggetto(x), ["fatica", "terreni", "meteo"], "viaggio");
  return {
    fatica: testo(viaggio.fatica),
    meteo: testi(solo(oggetto(viaggio.meteo), Object.keys(EFFETTI) as Effetto[], "viaggio, meteo")),
    terreni: Object.fromEntries(
      Object.entries(oggetto(viaggio.terreni)).map(([k, y]) => {
        const t = solo(oggetto(y), ["passo", "foraggiare", "orientarsi", "cercare"], `viaggio, ${k}`);
        const cd = (c: "foraggiare" | "orientarsi" | "cercare") =>
          t[c] === undefined ? {} : { [c]: conta(t[c], `viaggio, ${k}, ${c}`, 0) };
        return [k, { passo: testo(t.passo), ...cd("foraggiare"), ...cd("orientarsi"), ...cd("cercare") }];
      }),
    ),
  };
}

function leggiCreazione({ solo, conta, numeri, elenco, male }: Lettore, x: unknown): Creazione | null {
  if (!Object.keys(oggetto(x)).length) return null;
  const c = solo(oggetto(x), DI_CREAZIONE, "creazione"),
    punti = solo(oggetto(c.punti), ["totale", "costi"], "creazione, punti"),
    caratteristiche = parole(c.caratteristiche),
    tiro = testo(c.tiro),
    pf = testo(c.pf);
  if (!caratteristiche.length) male("creazione: mancano le «caratteristiche»");
  for (const t of [tiro, pf]) if (t && !tira(t)) male(`creazione: «${t}» non è un tiro di dadi`);
  const serie = elenco(c.serie, "creazione, serie");
  if (serie.length && serie.length !== caratteristiche.length)
    male("creazione, serie: serve un punteggio per ogni caratteristica");
  return {
    caratteristiche,
    serie,
    punti: Object.keys(oggetto(punti.costi)).length
      ? { totale: conta(punti.totale, "creazione, punti", 0), costi: numeri(punti.costi, "creazione, costi") }
      : null,
    tiro: tira(tiro) ? tiro : "",
    consigliate: Object.fromEntries(Object.entries(oggetto(c.consigliate)).map(([k, y]) => [k, parole(y)])),
    aumenti: lista(c.aumenti).map((y) => elenco(y, "creazione, aumenti")),
    massimo: conta(c.massimo, "creazione, massimo", 20),
    abilita: testi(c.abilita),
    pf: tira(pf) ? pf : "",
    pf_in_piu: numeri(c.pf_in_piu, "creazione, pf_in_piu"),
    ca: testi(c.ca),
  };
}

function leggiLivelli({ solo, conta, elenco }: Lettore, x: unknown): Livelli | null {
  if (!Object.keys(oggetto(x)).length) return null;
  const l = solo(oggetto(x), ["aumenti", "sottoclasse", "dono", "massimo"], "livelli");
  return {
    aumenti: elenco(l.aumenti, "livelli, aumenti"),
    sottoclasse: conta(l.sottoclasse, "livelli, sottoclasse", 0),
    dono: conta(l.dono, "livelli, dono", 0),
    massimo: conta(l.massimo, "livelli, massimo", 20),
  };
}

function leggiMagia({ solo }: Lettore, x: unknown): Magia | null {
  if (!Object.keys(oggetto(x)).length) return null;
  const m = solo(oggetto(x), ["caratteristica", "breve", "come"], "magia");
  return { caratteristica: testi(m.caratteristica), breve: parole(m.breve), come: testi(m.come) };
}

function leggiSfida({ solo, numeri, elenco, male }: Lettore, x: unknown): Regole["sfida"] {
  if (!Object.keys(oggetto(x)).length) return null;
  const s = solo(oggetto(x), ["nomi", "oltre", "livelli", "gradi", "tipici"], "sfida"),
    nomi = parole(s.nomi);
  const livelli = Object.fromEntries(
    Object.entries(oggetto(s.livelli)).flatMap(([l, soglie]) => {
      const riga = elenco(soglie, `sfida, livello ${l}`);
      if (riga.length >= nomi.length) return [[l, riga]];
      male(`sfida, livello ${l}: servono ${nomi.length} numeri, uno per ${nomi.join(", ")}`);
      return [];
    }),
  );
  const tipici = Object.fromEntries(
    Object.entries(oggetto(s.tipici)).flatMap(([gs, riga]) => {
      const [ca, pf, colpire, cd, danni] = elenco(riga, `sfida, tipici, GS ${gs}`);
      if (ca && pf && colpire !== undefined && cd && danni) return [[gs, { ca, pf, colpire, cd, danni }]];
      male(`sfida, tipici, GS ${gs}: servono cinque numeri, CA, PF, per colpire, CD e danni`);
      return [];
    }),
  );
  return {
    nomi,
    oltre: testo(s.oltre) || "oltre ogni soglia",
    livelli,
    gradi: numeri(s.gradi, "sfida, gradi"),
    tipici,
  };
}

function leggiInfluenza({ solo, conta }: Lettore, x: unknown): Regole["influenza"] {
  if (!Object.keys(oggetto(x)).length) return null;
  const s = solo(oggetto(x), ["cd", "o_la_sua", "prove", "atteggiamento"], "influenza"),
    cd = conta(s.cd, "influenza, cd", NaN);
  if (Number.isNaN(cd)) return null;
  return { cd, o_la_sua: testo(s.o_la_sua), prove: testo(s.prove), atteggiamento: testi(s.atteggiamento) };
}

/** Regole di un modulo. Le voci non valide sono ignorate e segnalate in `guai`. */
export function leggiRegole(v: unknown, dove = "", guai: string[] = []): Regole {
  const l = lettore(dove, guai),
    { male, solo, conta, numeri, elenco } = l;
  const r = solo(oggetto(v), CHIAVI),
    giocante = solo(oggetto(r.giocante), ["righe", "sigle", "modificatori", "dado_vita"], "giocante"),
    concentrazione = solo(oggetto(r.concentrazione), ["minimo", "massimo"], "concentrazione"),
    sapere = solo(oggetto(r.sapere), ["cd", "prove"], "sapere");

  const crescita = elenco(r.crescita, "crescita");
  if (crescita.some((n, i) => i && n <= crescita[i - 1]!))
    male("crescita: i punti devono salire da un livello all'altro");
  const rivendita = conta(r.rivendita, "rivendita", 0);
  if (rivendita < 0 || rivendita > 1) male("rivendita: è una parte del prezzo, da 0 a 1");
  const ricettazione = conta(r.ricettazione, "ricettazione", Math.min(1, Math.max(0, rivendita)) / 2);
  if (ricettazione < 0 || ricettazione > 1) male("ricettazione: è una parte del prezzo, da 0 a 1");

  return {
    creazione: leggiCreazione(l, r.creazione),
    livelli: leggiLivelli(l, r.livelli),
    magia: leggiMagia(l, r.magia),
    giocante: {
      righe: lista(giocante.righe).map(parole),
      sigle: testi(giocante.sigle),
      modificatori: parole(giocante.modificatori),
      dado_vita: numeri(giocante.dado_vita, "dado_vita"),
    },
    monete: numeri(r.monete, "monete"),
    botteghe: leggiBotteghe(l, r.botteghe),
    mai_in_vendita: parole(r.mai_in_vendita),
    a_consumo: parole(r.a_consumo),
    rarita: numeri(r.rarita, "rarita"),
    monouso: parole(r.monouso),
    rivendita: Math.min(1, Math.max(0, rivendita)),
    ricettazione: Math.min(1, Math.max(0, ricettazione)),
    habitat: Object.fromEntries(Object.entries(oggetto(r.habitat)).map(([k, x]) => [k, parole(x)])),
    terreno_di: testi(r.terreno_di),
    crescita,
    sfida: leggiSfida(l, r.sfida),
    danni: parole(r.danni),
    concentrazione: {
      minimo: conta(concentrazione.minimo, "concentrazione, minimo", 10),
      massimo: conta(concentrazione.massimo, "concentrazione, massimo", Infinity),
    },
    influenza: leggiInfluenza(l, r.influenza),
    sapere: { cd: conta(sapere.cd, "sapere, cd", 0), prove: testi(sapere.prove) },
    viaggio: leggiViaggio(l, r.viaggio),
  };
}

/** Regole vuote, in assenza di un modulo. */
export const SENZA_REGOLE: Regole = leggiRegole({});
