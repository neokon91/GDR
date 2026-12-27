// REGOLE: i numeri di un gioco che non sono di una nota. Si leggono una volta sola, qui, e da qui escono già controllati:
// chi scrive le regole della casa e sbaglia una parola lo viene a sapere, invece di giocare con quelle di serie.
import type { Creazione } from "./creazione";
import type { Livelli, Magia } from "./progressione";
import { tira } from "./dadi";
import { EFFETTI, type Effetto } from "./meteo";
import type { Tipico } from "./misura";
import { lista, numero, oggetto, testo, type Dati } from "./valori";

export type Bottega = {
  id: string;
  nome: string;
  /** Come cominciano le parole che la fanno riconoscere: «fucin» per la Fucina di Gaspare. */
  parole: string[];
  /** Le categorie del catalogo che vende. */
  righe: string[];
  /** O le singole cose, da come comincia il nome. */
  nomi: string[];
  quante: number;
  magici: { righe: string[]; rarita: string[]; quanti: number };
};
export type Terreno = { passo: string; foraggiare?: number; orientarsi?: number; cercare?: number };
export type Regole = {
  /** La scheda di chi gioca: che cosa si scrive, in che ordine, e come si abbrevia. */
  giocante: {
    righe: string[][];
    sigle: Record<string, string>;
    modificatori: string[];
    dado_vita: Record<string, number>;
  };
  /** Quanto vale ogni moneta, nella più piccola. Vuoto: le monete non si confrontano. */
  monete: Record<string, number>;
  botteghe: Bottega[];
  mai_in_vendita: string[];
  /** Si paga e si consuma lì: categorie o nomi del catalogo. */
  a_consumo: string[];
  /** Il valore in mo di un oggetto magico, per rarità. */
  rarita: Record<string, number>;
  /** Le categorie magiche che si usano una volta: valgono la metà. */
  monouso: string[];
  /** La parte del prezzo che prende chi rivende; 0, non si rivende. */
  rivendita: number;
  /** Chi si incontra in ogni terreno: come cominciano i nomi del catalogo. */
  habitat: Record<string, string[]>;
  /** Il terreno che si capisce dal genere di un luogo. */
  terreno_di: Record<string, string>;
  /** I PE che servono per ogni livello, dal primo. */
  crescita: number[];
  /** Quanto è duro uno scontro: per livello, i punti fino a cui arriva ogni grado; per GS, quanto vale un avversario. */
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
  /** Che cosa si tira per sapere qualcosa di una nota: per `tipo`, o per `tipo.genere`. */
  sapere: { cd: number; prove: Record<string, string> };
  /** Come nasce un personaggio; null se il gioco non lo dice. */
  creazione: Creazione | null;
  livelli: Livelli | null;
  magia: Magia | null;
};

/** `5.900` e `1/4` si leggono come si scrivono sui manuali. */
export function punti(v: unknown): number | undefined {
  const s = testo(v).trim();
  return /^\d{1,3}(\.\d{3})+$/.test(s) ? Number(s.replace(/\./g, "")) : numero(s);
}

const parole = (v: unknown) => lista(v).map(testo).filter(Boolean);
const testi = (v: unknown) => Object.fromEntries(Object.entries(oggetto(v)).map(([k, x]) => [k, testo(x)]));
/** Quale di queste parole voleva scrivere, se una le somiglia: una lettera di troppo, di meno, o sbagliata. */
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

/** Le regole di un modulo. Una voce sbagliata si salta e si dice in `guai`; il resto vale. */
export function leggiRegole(v: unknown, dove = "", guai: string[] = []): Regole {
  const g = oggetto(v),
    male = (x: string) => void guai.push(dove ? `${dove}, regole: ${x}` : x);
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

  const r = solo(g, CHIAVI),
    giocante = solo(oggetto(r.giocante), ["righe", "sigle", "modificatori", "dado_vita"], "giocante"),
    concentrazione = solo(oggetto(r.concentrazione), ["minimo", "massimo"], "concentrazione"),
    sapere = solo(oggetto(r.sapere), ["cd", "prove"], "sapere"),
    viaggio = solo(oggetto(r.viaggio), ["fatica", "terreni", "meteo"], "viaggio");

  const crescita = elenco(r.crescita, "crescita");
  if (crescita.some((n, i) => i && n <= crescita[i - 1]!))
    male("crescita: i punti devono salire da un livello all'altro");
  const rivendita = conta(r.rivendita, "rivendita", 0);
  if (rivendita < 0 || rivendita > 1) male("rivendita: è una parte del prezzo, da 0 a 1");

  return {
    creazione: leggiCreazione(r.creazione),
    livelli: leggiLivelli(r.livelli),
    magia: leggiMagia(r.magia),
    giocante: {
      righe: lista(giocante.righe).map(parole),
      sigle: testi(giocante.sigle),
      modificatori: parole(giocante.modificatori),
      dado_vita: numeri(giocante.dado_vita, "dado_vita"),
    },
    monete: numeri(r.monete, "monete"),
    botteghe: Object.entries(oggetto(r.botteghe)).flatMap(([id, x]) => {
      // `fabbro: ~` nelle regole della casa la toglie.
      if (x === null) return [];
      const b = solo(oggetto(x), ["nome", "parole", "righe", "nomi", "quante", "magici"], `botteghe, ${id}`),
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
    }),
    mai_in_vendita: parole(r.mai_in_vendita),
    a_consumo: parole(r.a_consumo),
    rarita: numeri(r.rarita, "rarita"),
    monouso: parole(r.monouso),
    rivendita: Math.min(1, Math.max(0, rivendita)),
    habitat: Object.fromEntries(Object.entries(oggetto(r.habitat)).map(([k, x]) => [k, parole(x)])),
    terreno_di: testi(r.terreno_di),
    crescita,
    sfida: leggiSfida(r.sfida),
    danni: parole(r.danni),
    concentrazione: {
      minimo: conta(concentrazione.minimo, "concentrazione, minimo", 10),
      massimo: conta(concentrazione.massimo, "concentrazione, massimo", Infinity),
    },
    influenza: leggiInfluenza(r.influenza),
    sapere: { cd: conta(sapere.cd, "sapere, cd", 0), prove: testi(sapere.prove) },
    viaggio: {
      fatica: testo(viaggio.fatica),
      meteo: testi(solo(oggetto(viaggio.meteo), Object.keys(EFFETTI) as Effetto[], "viaggio, meteo")),
      terreni: Object.fromEntries(
        Object.entries(oggetto(viaggio.terreni)).map(([k, x]) => {
          const t = solo(oggetto(x), ["passo", "foraggiare", "orientarsi", "cercare"], `viaggio, ${k}`);
          const cd = (c: "foraggiare" | "orientarsi" | "cercare") =>
            t[c] === undefined ? {} : { [c]: conta(t[c], `viaggio, ${k}, ${c}`, 0) };
          return [k, { passo: testo(t.passo), ...cd("foraggiare"), ...cd("orientarsi"), ...cd("cercare") }];
        }),
      ),
    },
  };

  function leggiCreazione(x: unknown): Creazione | null {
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
  function leggiLivelli(x: unknown): Livelli | null {
    if (!Object.keys(oggetto(x)).length) return null;
    const l = solo(oggetto(x), ["aumenti", "sottoclasse", "dono", "massimo"], "livelli");
    return {
      aumenti: elenco(l.aumenti, "livelli, aumenti"),
      sottoclasse: conta(l.sottoclasse, "livelli, sottoclasse", 0),
      dono: conta(l.dono, "livelli, dono", 0),
      massimo: conta(l.massimo, "livelli, massimo", 20),
    };
  }
  function leggiMagia(x: unknown): Magia | null {
    if (!Object.keys(oggetto(x)).length) return null;
    const m = solo(oggetto(x), ["caratteristica", "breve", "come"], "magia");
    return { caratteristica: testi(m.caratteristica), breve: parole(m.breve), come: testi(m.come) };
  }
  function leggiSfida(x: unknown): Regole["sfida"] {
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
  function leggiInfluenza(x: unknown): Regole["influenza"] {
    if (!Object.keys(oggetto(x)).length) return null;
    const s = solo(oggetto(x), ["cd", "o_la_sua", "prove", "atteggiamento"], "influenza"),
      cd = conta(s.cd, "influenza, cd", NaN);
    if (Number.isNaN(cd)) return null;
    return { cd, o_la_sua: testo(s.o_la_sua), prove: testo(s.prove), atteggiamento: testi(s.atteggiamento) };
  }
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

/** Quelle di chi gioca senza un modulo: tutte vuote. */
export const SENZA_REGOLE: Regole = leggiRegole({});
