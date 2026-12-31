/**
 * @file Lettura dei file di Azgaar's Fantasy Map Generator, `.map` o JSON. Le sezioni mancanti o non valide sono
 * ignorate senza interrompere la lettura.
 */
import { lista, numero, oggetto, testo, type Dati } from "../valori";
import { celle, type Celle, type Punto } from "./celle";

type Cosa = { i: number; nome: string; nota: string };
export type Regno = Cosa & {
  /** Forma di governo: «Duchy», «Kingdom». */
  forma: string;
  intero: string;
  capitale: number;
  cultura: number;
  colore: string;
  stemma: Dati;
  /** Popolazione e numero di celle. */
  gente: number;
  celle: number;
  centro: Punto | null;
  /** Relazioni diplomatiche, per numero di regno. */
  verso: Record<number, string>;
};
export type Citta = Cosa &
  Record<"x" | "y" | "gente" | "regno" | "cultura" | "cella", number> & {
    capitale: boolean;
    porto: boolean;
    mura: boolean;
    cittadella: boolean;
    tempio: boolean;
    mercato: boolean;
  };
export type Cultura = Cosa & { tipo: string };
export type Fede = Cosa & { tipo: string; forma: string; dio: string; cultura: number };
export type Provincia = Cosa & { regno: number; forma: string; intero: string; citta: number; centro: Punto | null };
export type Segno = Cosa & { tipo: string; x: number; y: number; cella: number };
export type Fiume = { celle: number[]; largo: number };
export type Mappa = {
  nome: string;
  versione: string;
  larga: number;
  alta: number;
  /** Scala della mappa: «3 km». */
  passo: { unita: string; quanto: number };
  regni: Regno[];
  citta: Citta[];
  culture: Cultura[];
  fedi: Fede[];
  province: Provincia[];
  segni: Segno[];
  fiumi: Fiume[];
  strade: { tipo: string; punti: Punto[] }[];
  /** Celle con i relativi dati; `null` se il file non consente di ricostruirle. */
  terra: (Celle & { bioma: number[]; regno: number[]; fede: number[] }) | null;
};

/** Indici delle righe utilizzate del file `.map`. */
export const RIGHE = {
  testa: 0,
  impostazioni: 1,
  note: 4,
  disegno: 5,
  griglia: 6,
  altezza: 7,
  forma: 9,
  costa: 10,
  culture: 13,
  regni: 14,
  citta: 15,
  bioma: 16,
  celleRegno: 25,
  celleFede: 26,
  fedi: 29,
  province: 30,
  fiumi: 32,
  segni: 35,
  strade: 37,
} as const;

export const eMap = (t: string): boolean => /^\d+\.\d+[^\n]*\|/.test(t.slice(0, 200)) && t.split("\n", 40).length > 35;
export const inRighe = (t: string): string[] => t.split(t.includes("\r\n") ? "\r\n" : "\n");
const json = (t: string | undefined): unknown => {
  try {
    return t ? JSON.parse(t) : null;
  } catch {
    return null;
  }
};
const numeri = (t: string | undefined): number[] => (t ? t.split(",").map(Number) : []);
const n = (v: unknown): number => numero(v) ?? 0;
const punto = (v: unknown): Punto | null => {
  const [x, y] = lista(v).map(numero);
  return x !== undefined && y !== undefined ? [x, y] : null;
};
/** Converte in testo semplice le note HTML di Azgaar. */
export const senzaHtml = (t: string): string =>
  t
    .replace(/<(script|style|iframe)[\s\S]*?<\/\1>/gi, "")
    // Le frasi inserite dal plugin sono già presenti nelle note.
    .replace(/<p data-gdr="[a-z]*">[\s\S]*?<\/p>/g, "")
    .replace(/<\/(p|div|li|h\d)>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

/** Sezioni grezze, indipendenti dal formato di origine. */
type Grezzo = {
  versione: string;
  larga: number;
  alta: number;
  nome: string;
  passo: Mappa["passo"];
  abitanti: number;
  inCitta: number;
  note: Map<string, { nome: string; testo: string }>;
  pack: Dati;
  terra: Mappa["terra"];
};
function daRighe(r: string[]): Grezzo {
  const testa = (r[RIGHE.testa] ?? "").split("|"),
    imp = r[RIGHE.impostazioni] ?? "",
    nuove = oggetto(imp.startsWith("{") ? json(imp) : null),
    vecchie = imp.startsWith("{") ? [] : imp.split("|"),
    gente = oggetto(oggetto(nuove.units).population),
    distanza = oggetto(oggetto(nuove.units).distance),
    g = oggetto(json(r[RIGHE.griglia])),
    forme = lista(g.features).map(oggetto),
    bioma = numeri(r[RIGHE.bioma]);
  const fatte = celle(
    {
      punti: lista(g.points) as Punto[],
      bordo: lista(g.boundary) as Punto[],
      altezza: numeri(r[RIGHE.altezza]),
      costa: numeri(r[RIGHE.costa]),
      forma: numeri(r[RIGHE.forma]),
      laghi: new Set(forme.flatMap((f, i) => (f.type === "lake" ? [i] : []))),
      passo: n(g.spacing),
    },
    bioma.length,
  );
  return {
    versione: testa[0] ?? "",
    larga: n(testa[4]),
    alta: n(testa[5]),
    // Nei file meno recenti il nome della mappa si trova tra le impostazioni, dopo quelle che terminano con le
    // parentesi.
    nome: testo(oggetto(nuove.lore).name) || (vecchie[20] && !/^[\d{]/.test(vecchie[20]) ? vecchie[20] : ""),
    passo: {
      unita: testo(distanza.unit) || (/^[a-z]+$/i.test(vecchie[0] ?? "") ? vecchie[0]! : "km"),
      quanto: numero(distanza.scale) ?? numero(vecchie[1]) ?? 1,
    },
    abitanti: numero(gente.scale) ?? numero(vecchie[12]) ?? 1000,
    inCitta: numero(oggetto(gente.urbanization).rate) ?? numero(vecchie[13]) ?? 1,
    note: new Map(
      lista(json(r[RIGHE.note])).map((x) => {
        const o = oggetto(x);
        return [testo(o.id), { nome: testo(o.name), testo: testo(o.legend) }];
      }),
    ),
    pack: {
      states: json(r[RIGHE.regni]),
      burgs: json(r[RIGHE.citta]),
      cultures: json(r[RIGHE.culture]),
      religions: json(r[RIGHE.fedi]),
      provinces: json(r[RIGHE.province]),
      markers: json(r[RIGHE.segni]),
      rivers: json(r[RIGHE.fiumi]),
      routes: json(r[RIGHE.strade]),
    },
    terra: fatte && { ...fatte, bioma, regno: numeri(r[RIGHE.celleRegno]), fede: numeri(r[RIGHE.celleFede]) },
  };
}
function daJson(t: Dati): Grezzo {
  const info = oggetto(t.info),
    imp = oggetto(t.settings),
    pack = oggetto(t.pack),
    cc = lista(pack.cells).map(oggetto);
  return {
    versione: testo(info.version),
    larga: n(info.width),
    alta: n(info.height),
    nome: testo(info.mapName),
    passo: { unita: testo(imp.distanceUnit) || "km", quanto: numero(imp.distanceScale) ?? 1 },
    abitanti: numero(imp.populationRate) ?? 1000,
    inCitta: numero(imp.urbanization) ?? 1,
    note: new Map(
      lista(t.notes).map((x) => {
        const o = oggetto(x);
        return [testo(o.id), { nome: testo(o.name), testo: testo(o.legend) }];
      }),
    ),
    pack,
    terra:
      cc.length && cc.every((c) => punto(c.p))
        ? {
            p: cc.map((c) => punto(c.p)!),
            altezza: cc.map((c) => n(c.h)),
            bioma: cc.map((c) => n(c.biome)),
            regno: cc.map((c) => n(c.state)),
            fede: cc.map((c) => n(c.religion)),
          }
        : null,
  };
}

/** `null` se il file non è una mappa di Azgaar. */
export function leggiMappa(contenuto: string): Mappa | null {
  let g: Grezzo;
  if (eMap(contenuto)) g = daRighe(inRighe(contenuto));
  else {
    const t = oggetto(json(contenuto));
    if (!oggetto(t.pack).states && !oggetto(t.pack).burgs) return null;
    g = daJson(t);
  }
  /** Elementi validi di un elenco: il primo è un segnaposto e quelli rimossi restano nel file. */
  const vive = (k: string, dallaPrima = false) =>
    lista(g.pack[k])
      .map(oggetto)
      .filter((x) => (dallaPrima ? x.i !== undefined : n(x.i) > 0) && x.removed !== true);
  const cosa = (x: Dati, id: string): Cosa => ({
    i: n(x.i),
    nome: testo(x.name).trim(),
    // Le versioni recenti associano la nota all'elemento, le precedenti usano un elenco separato.
    nota: senzaHtml(testo(x.note) || g.note.get(`${id}${n(x.i)}`)?.testo || ""),
  });
  const abitanti = (x: Dati) => Math.round((n(x.rural) + n(x.urban) * g.inCitta) * g.abitanti);
  return {
    nome: g.nome,
    versione: g.versione,
    larga: g.larga,
    alta: g.alta,
    passo: g.passo,
    regni: vive("states").map((x) => ({
      ...cosa(x, "state"),
      forma: testo(x.formName) || testo(x.form),
      intero: testo(x.fullName) || testo(x.name),
      capitale: n(x.capital),
      cultura: n(x.culture),
      colore: /^#[\da-f]{6}$/i.test(testo(x.color)) ? testo(x.color) : "",
      stemma: oggetto(x.coa),
      gente: abitanti(x),
      celle: n(x.cells),
      centro: punto(x.pole),
      verso: Object.fromEntries(lista(x.diplomacy).flatMap((d, i) => (typeof d === "string" ? [[i, d]] : []))),
    })),
    citta: vive("burgs").map((x) => ({
      ...cosa(x, "burg"),
      x: n(x.x),
      y: n(x.y),
      cella: n(x.cell),
      regno: n(x.state),
      cultura: n(x.culture),
      gente: Math.round(n(x.population) * g.abitanti * g.inCitta),
      capitale: n(x.capital) > 0,
      porto: n(x.port) > 0,
      mura: n(x.walls) > 0,
      cittadella: n(x.citadel) > 0,
      tempio: n(x.temple) > 0,
      mercato: n(x.plaza) > 0,
    })),
    culture: vive("cultures").map((x) => ({ ...cosa(x, "culture"), tipo: testo(x.type) })),
    fedi: vive("religions").map((x) => ({
      ...cosa(x, "religion"),
      tipo: testo(x.type),
      forma: testo(x.form),
      dio: testo(x.deity),
      cultura: n(x.culture),
    })),
    province: vive("provinces").map((x) => ({
      ...cosa(x, "province"),
      regno: n(x.state),
      forma: testo(x.formName),
      intero: testo(x.fullName) || testo(x.name),
      citta: n(x.burg),
      centro: punto(x.pole),
    })),
    segni: vive("markers", true).map((x) => {
      const c = cosa(x, "marker"),
        sua = g.note.get(`marker${c.i}`);
      return { ...c, nome: sua?.nome || c.nome, tipo: testo(x.type), x: n(x.x), y: n(x.y), cella: n(x.cell) };
    }),
    fiumi: vive("rivers").map((x) => ({ celle: lista(x.cells).map(n), largo: n(x.width) })),
    strade: lista(g.pack.routes)
      .map(oggetto)
      .map((x) => ({
        tipo: testo(x.group),
        punti: lista(x.points).flatMap((q): Punto[] => {
          const p = punto(q);
          return p ? [p] : [];
        }),
      }))
      .filter((x) => x.punti.length > 1),
    terra: g.terra,
  };
}
