// ESAGONI: una regione divisa in caselle da esplorare. Il terreno è scritto a lettere, una riga per ogni fila, così si legge e
// si corregge anche a mano; il resto è solo dove c'è qualcosa. Puro: disegna e fa i conti, non sa niente di Obsidian.
import type { Document } from "yaml";
import { intera } from "./percorsi";
import { esc } from "./sito";
import { lista, numero, oggetto, testo, type Dati } from "./valori";

/** Gli stessi terreni del campo «Terreno» di un luogo. */
export const TERRENI = {
  p: "pianura",
  c: "colline",
  m: "montagna",
  f: "foresta",
  u: "palude",
  d: "deserto",
  g: "ghiacci",
  k: "costa",
  a: "mare",
  r: "fiume",
  s: "sotterraneo",
} as const;
/** Come si racconta un viaggio: «per la foresta». */
const PER: Record<string, string> = {
  pianura: "per la pianura",
  colline: "per le colline",
  montagna: "fra le montagne",
  foresta: "per la foresta",
  palude: "per la palude",
  deserto: "per il deserto",
  ghiacci: "fra i ghiacci",
  costa: "lungo la costa",
  mare: "per mare",
  fiume: "lungo il fiume",
  sotterraneo: "sottoterra",
};
export const racconta = (i: string, terreno: string): string =>
  `In viaggio${PER[terreno] ? ` ${PER[terreno]}` : ""} (esagono ${i})`;
export type Lettera = keyof typeof TERRENI;
export const VUOTA = ".";
export const LETTERE = Object.keys(TERRENI) as Lettera[];
export const terrenoDi = (l: string): string => TERRENI[l as Lettera] ?? "";

export type Casella = { luogo: string; testo: string };
/** Quello che è di un gruppo solo: che cosa ha esplorato, dov'è, quanto ha già camminato oggi. */
export type Gruppo = { visti: Set<string>; qui: string; ore: number; strada: string[]; passo: Passo };
export type Esagoni = Gruppo & {
  colonne: number;
  righe: number;
  /** Chilometri da un lato all'altro di un esagono. */
  km: number;
  terreno: Map<string, Lettera>;
  caselle: Map<string, Casella>;
  /** Linee da un esagono al vicino. */
  fiumi: string[][];
  vie: string[][];
};
export const MASSIMO = 40;

const due = (n: number) => String(n).padStart(2, "0");
/** «0304»: terza colonna, quarta riga. */
export const id = (c: number, r: number): string => due(c + 1) + due(r + 1);
export const posto = (i: string): [number, number] => [Number(i.slice(0, 2)) - 1, Number(i.slice(2)) - 1];
const dentro = (g: { colonne: number; righe: number }, c: number, r: number) =>
  c >= 0 && r >= 0 && c < g.colonne && r < g.righe;
export const cE = (g: { colonne: number; righe: number }, i: string): boolean =>
  /^\d{4}$/.test(i) && dentro(g, ...posto(i));

// --- Leggere e scrivere ---
export const PASSI = ["lento", "normale", "veloce"] as const;
export type Passo = (typeof PASSI)[number];
const misura = (v: unknown, se: number) => Math.max(1, Math.min(MASSIMO, Math.floor(numero(v) ?? se)));

/** `campagna`: il link di quella che si gioca; vuoto se non ce ne sono. */
export function leggiEsagoni(d: Dati, campagna = ""): Esagoni | null {
  const file = lista(d.terreno).map(testo);
  if (!file.length) return null;
  const colonne = misura(Math.max(...file.map((x) => x.length)), 1),
    righe = misura(file.length, 1),
    g = { colonne, righe },
    terreno = new Map<string, Lettera>();
  for (let r = 0; r < righe; r++)
    for (let c = 0; c < colonne; c++) {
      const l = file[r]![c] ?? VUOTA;
      if (l in TERRENI) terreno.set(id(c, r), l as Lettera);
    }
  const suo = delGruppo(d, campagna),
    visti = new Set<string>();
  lista(suo.visti)
    .map(testo)
    .forEach((x, r) => [...x].forEach((v, c) => v === "x" && dentro(g, c, r) && visti.add(id(c, r))));
  const qui = testo(suo.qui).padStart(4, "0"),
    passo = testo(suo.passo) as Passo;
  return {
    ...g,
    km: Math.max(0.1, numero(d.km) ?? 10),
    terreno,
    caselle: new Map(
      Object.entries(oggetto(d.caselle)).flatMap(([k, v]): [string, Casella][] => {
        const i = k.padStart(4, "0"),
          x = oggetto(v);
        return cE(g, i) ? [[i, { luogo: testo(x.luogo), testo: testo(x.testo) }]] : [];
      }),
    ),
    fiumi: linee(g, d.fiumi),
    vie: linee(g, d.vie),
    visti,
    qui: cE(g, qui) ? qui : "",
    ore: Math.max(0, numero(suo.ore) ?? 0),
    strada: lista(suo.strada)
      .map((x) => testo(x).padStart(4, "0"))
      .filter((x) => cE(g, x)),
    passo: PASSI.includes(passo) ? passo : "normale",
  };
}
/** «0102 0203 0304», una riga per ogni fiume o strada. */
const linee = (g: { colonne: number; righe: number }, v: unknown): string[][] =>
  lista(v)
    .map((x) =>
      intera(
        g,
        testo(x)
          .split(/[\s,;>-]+/)
          .map((i) => i.padStart(4, "0")),
      ),
    )
    .filter((l) => l.length > 1);
/** Con più campagne ognuna ha la sua esplorazione; finché nessuna ne ha una sua, vale quella scritta prima. */
function delGruppo(d: Dati, campagna: string): Dati {
  const gruppi = lista(d.gruppi).map(oggetto);
  if (!campagna || !gruppi.length) return d;
  return gruppi.find((x) => testo(x.campagna) === campagna) ?? {};
}
export const fileTerreno = (g: Pick<Esagoni, "colonne" | "righe" | "terreno">): string[] =>
  Array.from({ length: g.righe }, (_, r) =>
    Array.from({ length: g.colonne }, (_, c) => g.terreno.get(id(c, r)) ?? VUOTA).join(""),
  );
/** Scrive tutto quello che è cambiato, e niente altro. */
export function scriviEsagoni(doc: Document, g: Esagoni, campagna = ""): void {
  const metti = (k: string, v: unknown) => {
    if (v === undefined) doc.delete(k);
    else if (JSON.stringify(oggetto(doc.toJS())[k]) !== JSON.stringify(v)) doc.set(k, doc.createNode(v));
  };
  metti("km", g.km);
  metti("terreno", fileTerreno(g));
  for (const k of ["fiumi", "vie"] as const) metti(k, g[k].length ? g[k].map((l) => l.join(" ")) : undefined);
  const caselle = [...g.caselle]
    .filter(([i, x]) => cE(g, i) && (x.luogo || x.testo))
    .sort(([a], [b]) => a.localeCompare(b));
  metti(
    "caselle",
    caselle.length
      ? Object.fromEntries(
          caselle.map(([i, x]) => [i, { ...(x.luogo && { luogo: x.luogo }), ...(x.testo && { testo: x.testo }) }]),
        )
      : undefined,
  );
  const suo: Dati = {
    ...(g.visti.size && {
      visti: Array.from({ length: g.righe }, (_, r) =>
        Array.from({ length: g.colonne }, (_, c) => (g.visti.has(id(c, r)) ? "x" : VUOTA)).join(""),
      ),
    }),
    ...(g.qui && { qui: g.qui }),
    ...(g.ore && { ore: g.ore }),
    ...(g.strada.length > 1 && { strada: g.strada }),
    ...(g.passo !== "normale" && { passo: g.passo }),
  };
  if (!campagna) return void ["visti", "qui", "ore", "strada", "passo"].forEach((k) => metti(k, suo[k]));
  const d = oggetto(doc.toJS()),
    gruppi = lista(d.gruppi).map(oggetto),
    // La prima campagna che si muove eredita quello che era di tutti.
    altri = gruppi.filter((x) => testo(x.campagna) !== campagna);
  for (const k of ["visti", "qui", "ore", "strada", "passo"]) metti(k, undefined);
  metti("gruppi", [...altri, { campagna, ...suo }]);
}

// --- Distanze ---
type Cubo = [number, number, number];
const cubo = (i: string): Cubo => {
  const [c, r] = posto(i),
    z = r - (c - (c & 1)) / 2;
  return [c, -c - z, z];
};
const daCubo = ([x, , z]: Cubo): string => id(x, z + (x - (x & 1)) / 2);
export const distanza = (a: string, b: string): number => {
  const [p, q] = [cubo(a), cubo(b)];
  return Math.max(...p.map((v, k) => Math.abs(v - q[k]!)));
};
export function vicini(g: { colonne: number; righe: number }, i: string): string[] {
  const [x, y, z] = cubo(i);
  return (
    [
      [1, -1, 0],
      [1, 0, -1],
      [0, 1, -1],
      [-1, 1, 0],
      [-1, 0, 1],
      [0, -1, 1],
    ] as Cubo[]
  )
    .map(([a, b, c]): Cubo => [x + a, y + b, z + c])
    .flatMap((q) => {
      const [c, r] = [q[0], q[2] + (q[0] - (q[0] & 1)) / 2];
      return dentro(g, c, r) ? [daCubo(q)] : [];
    });
}
/** Gli esagoni attraversati per andare dritti da uno all'altro, senza quello di partenza. */
export function percorso(a: string, b: string): string[] {
  const n = distanza(a, b),
    p = cubo(a),
    q = cubo(b);
  return Array.from({ length: n }, (_, k) => {
    const t = (k + 1) / n,
      // Un filo di lato: sul confine fra due esagoni si sceglie sempre lo stesso.
      v = p.map((x, j) => x + (q[j]! - x) * t + [1e-6, 2e-6, -3e-6][j]!) as Cubo,
      i = v.map(Math.round) as Cubo,
      s = v.map((x, j) => Math.abs(x - i[j]!));
    if (s[0]! > s[1]! && s[0]! > s[2]!) i[0] = -i[1] - i[2];
    else if (s[1]! > s[2]!) i[1] = -i[0] - i[2];
    else i[2] = -i[0] - i[1];
    return daCubo(i);
  });
}
/** Quante ore di marcia fanno una giornata. */
export const GIORNATA = 8;
const VELOCE: Record<Passo, number> = { lento: 3, normale: 4.5, veloce: 6 },
  PIU_LENTO: Record<string, Passo> = {
    montagna: "lento",
    palude: "lento",
    colline: "normale",
    foresta: "normale",
    deserto: "normale",
    sotterraneo: "normale",
    fiume: "lento",
  };
/** Ore per attraversare un esagono. `massimo` è il passo più svelto che il gioco ammette su quel terreno. */
export function ore(km: number, terreno: string, passo: Passo, massimo = ""): number {
  const tetto = PASSI.find((x) => massimo.toLowerCase().startsWith(x)) ?? PIU_LENTO[terreno] ?? "veloce",
    va = PASSI[Math.min(PASSI.indexOf(passo), PASSI.indexOf(tetto))]!;
  return Math.max(0.5, Math.round((km / VELOCE[va]) * 2) / 2);
}

// --- Territori ---
/** Fin dove arriva chi controlla un posto: gli esagoni più vicini a una sua sede che a quelle di altri. Il mare li ferma. */
export function territori(
  g: Pick<Esagoni, "colonne" | "righe" | "terreno">,
  sedi: Map<string, string>,
  raggio: number,
): Map<string, string> {
  const out = new Map(sedi);
  let giro = [...sedi.keys()].sort();
  for (let k = 0; k < raggio && giro.length; k++) {
    const dopo: string[] = [];
    for (const i of giro)
      for (const x of vicini(g, i)) {
        if (out.has(x) || g.terreno.get(x) === "a") continue;
        out.set(x, out.get(i)!);
        dopo.push(x);
      }
    giro = dopo;
  }
  return out;
}

// --- Riempire ---
export const caso = (seme: number) => {
  let a = seme >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
export type Clima = "temperato" | "freddo" | "arido";
export const climaDi = (t: string): Clima =>
  /\b(arid|desert|torrid|sabbi)/i.test(t)
    ? "arido"
    : /\b(gelid|gelat|ghiacc|polar|artic|freddo|rigid.* tutto)/i.test(t)
      ? "freddo"
      : "temperato";
/** Quanto mare: niente, una costa da un lato, un'isola, un arcipelago. */
export const MARI = ["niente", "costa", "isola", "arcipelago"] as const;
export type Mare = (typeof MARI)[number];
const QUANTO_MARE = { costa: 0.3, isola: 0.45, arcipelago: 0.55 };
/** Il terreno dove non c'è ancora: a macchie, e d'accordo con quello già messo accanto. */
export function inventa(g: Esagoni, clima: Clima, seme: number, mare: Mare = "niente"): Map<string, Lettera> {
  const tira = caso(seme),
    /** Un rumore a macchie: la media di qualche punto sparso, pesata da quanto è vicino. */
    macchie = (quante: number) => {
      const punti = Array.from({ length: quante }, () => [tira() * g.colonne, tira() * g.righe, tira()] as const);
      return (c: number, r: number) => {
        let somma = 0,
          peso = 0;
        for (const [x, y, v] of punti) {
          const w = 1 / ((x - c) ** 2 + (y - r) ** 2 + 0.6) ** 1.6;
          somma += v * w;
          peso += w;
        }
        return somma / peso;
      };
    },
    quante = Math.max(5, Math.round((g.colonne * g.righe) / 9)),
    alto = macchie(quante),
    umido = macchie(quante),
    out = new Map(g.terreno);
  // Il mare prende la sua parte dai posti più bassi: verso un lato, ai bordi, o un po' dappertutto.
  if (mare !== "niente") {
    const giro = tira() * 2 * Math.PI,
      largo = macchie(quante),
      acqua = (c: number, r: number): number => {
        const x = (c / Math.max(1, g.colonne - 1)) * 2 - 1,
          y = (r / Math.max(1, g.righe - 1)) * 2 - 1,
          n = largo(c, r);
        if (mare === "costa") return x * Math.cos(giro) + y * Math.sin(giro) + n * 1.2;
        return mare === "isola" ? Math.hypot(x, y) + n * 0.9 : n + Math.hypot(x, y) * 0.12;
      },
      liberi: [string, number][] = [];
    for (let r = 0; r < g.righe; r++)
      for (let c = 0; c < g.colonne; c++) if (!out.has(id(c, r))) liberi.push([id(c, r), acqua(c, r)]);
    liberi.sort((a, b) => b[1] - a[1]);
    for (const [i] of liberi.slice(0, Math.round(liberi.length * QUANTO_MARE[mare]))) out.set(i, "a");
  }
  for (let r = 0; r < g.righe; r++)
    for (let c = 0; c < g.colonne; c++) {
      const i = id(c, r);
      if (out.has(i)) continue;
      // Un esagono su tre circa segue chi ha accanto: una foresta cominciata a mano continua.
      const accanto = vicini(g, i).flatMap((x) => g.terreno.get(x) ?? []);
      if (accanto.length && tira() < 0.6) {
        out.set(i, accanto[Math.floor(tira() * accanto.length)]!);
        continue;
      }
      const a = alto(c, r),
        u = umido(c, r);
      out.set(
        i,
        a > 0.72
          ? "m"
          : a > 0.6
            ? "c"
            : clima === "arido"
              ? u > 0.75
                ? "p"
                : "d"
              : clima === "freddo" && u < 0.45
                ? "g"
                : a < 0.36 && u > 0.55
                  ? "u"
                  : u > 0.5
                    ? "f"
                    : "p",
      );
    }
  if (mare !== "niente") rive(g, out, (i) => !g.terreno.has(i));
  return out;
}

/** Una pianura o un deserto sul mare sono una costa. */
export function rive(g: { colonne: number; righe: number }, t: Map<string, Lettera>, si: (i: string) => boolean): void {
  const orlo = [...t].flatMap(([i, l]) =>
    (l === "p" || l === "d") && si(i) && vicini(g, i).some((v) => t.get(v) === "a") ? [i] : [],
  );
  for (const i of orlo) t.set(i, "k");
}

// --- Disegnare ---
const R = 30,
  H = R * Math.sqrt(3);
export const centro = (i: string): [number, number] => {
  const [c, r] = posto(i);
  return [R * (1 + 1.5 * c), H * (r + 0.5 + (c & 1 ? 0.5 : 0))];
};
/** Quanto è grande tutto il disegno, e l'altezza di un esagono: serve a chi ci mette sopra una griglia. */
export const misure = (g: { colonne: number; righe: number }) => ({
  larga: R * (1.5 * g.colonne + 0.5),
  alta: H * (g.righe + (g.colonne > 1 ? 0.5 : 0)),
  esagono: H,
});
/** L'esagono che sta più vicino a un punto, in frazioni del disegno. */
export function sotto(g: { colonne: number; righe: number }, x: number, y: number): string {
  const { larga, alta } = misure(g);
  let chi = "",
    quanto = Infinity;
  for (let c = 0; c < g.colonne; c++)
    for (let r = 0; r < g.righe; r++) {
      const [cx, cy] = centro(id(c, r)),
        d = (cx - x * larga) ** 2 + (cy - y * alta) ** 2;
      if (d < quanto) [chi, quanto] = [id(c, r), d];
    }
  return chi;
}
export const COLORI: Record<Lettera, string> = {
  p: "#d5dca0",
  c: "#cbbf83",
  m: "#b3a48e",
  f: "#8fb07a",
  u: "#9db09a",
  d: "#ecd598",
  g: "#eaf0f1",
  k: "#e6ddb0",
  a: "#93bccb",
  r: "#a9cbd0",
  s: "#9a9088",
};
/** Un segno per terreno, attorno allo zero: si riconosce anche senza colori. */
const SEGNI: Record<Lettera, string> = {
  p: "M-11 3l2-5 2 5M1 7l2-5 2 5M7-4l2-5 2 5",
  c: "M-15 5q6-10 12 0M-2 8q7-12 14 0",
  m: "M-16 8l9-16 8 14M-4 0l6-10 11 18",
  f: "M-10 2l5-10 5 10zM-5 2v4M2 8l5-10 5 10zM7 8v4M0-6l4-7 4 7z",
  u: "M-13 5h10M-8 5v-6M-11 5l-1-4M-5 5l1-4M1-2h10M6-2v-6M3-2l-1-4M9-2l1-4M0 9h9",
  d: "M-14 2q5-6 10 0t10 0M-6 9q5-6 10 0t10 0",
  g: "M0-11v22M-9-5l18 11M9-5l-18 11",
  k: "M-14 3q3.5-4 7 0t7 0 7 0 7 0M-8-5h12",
  a: "M-14-3q3.5-5 7 0t7 0 7 0M-7 6q3.5-5 7 0t7 0 7 0",
  r: "M-20-6q10-8 18 2t20 6M-20 0q10-8 18 2t20 6",
  s: "M-10 9v-8a10 10 0 0 1 20 0v8zM-4 9v-6a4 4 0 0 1 8 0v6",
};
const ANGOLI = Array.from({ length: 6 }, (_, k) => {
  const a = (Math.PI / 3) * k;
  return `${Math.round(R * Math.cos(a) * 100) / 100},${Math.round(R * Math.sin(a) * 100) / 100}`;
}).join(" ");

/** I sei angoli di un esagono, nel disegno. */
export const angoli = (i: string): [number, number][] => {
  const [x, y] = centro(i);
  return ANGOLI.split(" ").map((a) => {
    const [dx, dy] = a.split(",").map(Number) as [number, number];
    return [x + dx, y + dy];
  });
};

export type Vista = {
  /** `giocatori`: solo gli esagoni esplorati, e i nomi che conoscono. */
  per: "master" | "giocatori";
  /** Come si chiama il luogo di un esagono; vuoto se non si deve sapere. */
  nome?: (i: string) => string;
  /** Il link di un nome, per chi legge il sito. */
  dove?: (i: string) => string;
  scelto?: string;
  /** Solo questo esagono e quelli attorno, fino a tanti passi. */
  attorno?: { di: string; passi: number };
  titolo?: string;
  /** Il colore di chi controlla ogni esagono. */
  territori?: Map<string, string>;
};
const uno = (n: number) => Math.round(n * 10) / 10;
/** Una linea che passa per i centri, con le curve morbide. Il fiume si ferma dove il mare comincia. */
function curva(l: string[], alMare: boolean, serpeggia = false): string {
  // Un fiume non passa mai per il mezzo esatto: di quanto si scosta dipende dall'esagono, così due fiumi si incontrano.
  const p = l.map((i): [number, number] => {
      const [x, y] = centro(i),
        a = (Number(i) * 2.4) % (2 * Math.PI);
      return serpeggia ? [x + 9 * Math.cos(a), y + 9 * Math.sin(a)] : [x, y];
    }),
    mezzo = (a: [number, number], b: [number, number]) => `${uno((a[0] + b[0]) / 2)} ${uno((a[1] + b[1]) / 2)}`;
  let d = `M${p[0]!.map(uno).join(" ")}`;
  for (let i = 1; i < p.length - 1; i++) d += `Q${p[i]!.map(uno).join(" ")} ${mezzo(p[i]!, p[i + 1]!)}`;
  if (p.length === 2 && alMare) return `${d}L${mezzo(p[0]!, p[1]!)}`;
  return alMare ? d : `${d}L${p.at(-1)!.map(uno).join(" ")}`;
}

/** La tinta di un esagono, e il confine sui lati dove comincia qualcun altro. */
function suolo(chi: Map<string, string>, g: Esagoni, i: string): string {
  const colore = chi.get(i)!,
    [x, y] = centro(i),
    lati = vicini(g, i)
      .filter((j) => chi.get(j) !== colore)
      .map((j) => {
        const [a, b] = centro(j),
          n = Math.hypot(a - x, b - y),
          // Il lato in comune sta a metà fra i due centri; un filo più dentro, così due confini non si coprono.
          [mx, my] = [(a - x) * 0.46, (b - y) * 0.46],
          [px, py] = [(-(b - y) / n) * R * 0.47, ((a - x) / n) * R * 0.47];
        return `M${uno(mx - px)} ${uno(my - py)}L${uno(mx + px)} ${uno(my + py)}`;
      });
  return `<polygon points="${ANGOLI}" fill="${colore}" fill-opacity=".38"/>${lati.length ? `<path d="${lati.join("")}" stroke="${colore}" stroke-width="3" stroke-linecap="round"/>` : ""}`;
}

export function disegna(g: Esagoni, v: Vista): string {
  const giocatori = v.per === "giocatori",
    tutti: string[] = [];
  for (let r = 0; r < g.righe; r++) for (let c = 0; c < g.colonne; c++) tutti.push(id(c, r));
  // Ai giocatori si mostra dove sono stati, con un giro di bianco attorno: quanto è grande il resto non lo sanno.
  const loro = giocatori ? new Set([...g.visti].flatMap((i) => [i, ...vicini(g, i)])) : null,
    si = tutti.filter((i) => (!loro || loro.has(i)) && (!v.attorno || distanza(i, v.attorno.di) <= v.attorno.passi));
  if (!si.length) return "";
  const cc = si.map(centro),
    x0 = Math.min(...cc.map(([x]) => x)) - R - 1,
    y0 = Math.min(...cc.map(([, y]) => y)) - H / 2 - 1,
    x1 = Math.max(...cc.map(([x]) => x)) + R + 1,
    y1 = Math.max(...cc.map(([, y]) => y)) + H / 2 + 1,
    larga = uno(x1 - x0),
    alta = uno(y1 - y0);
  // Un nome vicino al bordo si sposta verso l'interno: tagliato non si legge.
  const rientra = (x: number, nome: string): number => {
    const mezzo = Math.min(nome.length * 2.7, larga / 2);
    return Math.max(x0 + mezzo - x, Math.min(0, x1 - mezzo - x));
  };
  const caselle: string[] = [],
    nomi: string[] = [];
  for (const i of si) {
    const [x, y] = centro(i),
      visto = g.visti.has(i),
      l = g.terreno.get(i),
      nascosto = giocatori && !visto,
      cosa = g.caselle.get(i),
      nome = nascosto ? "" : (v.nome?.(i) ?? "");
    caselle.push(
      `<g data-id="${i}" transform="translate(${uno(x)} ${uno(y)})"><polygon points="${ANGOLI}" fill="${nascosto || !l ? "#f4eedd" : COLORI[l]}" stroke="#6d6250" stroke-width=".7"/>${
        l && !nascosto
          ? `<path d="${SEGNI[l]}" fill="none" stroke="#4d4636" stroke-opacity=".5" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>`
          : ""
      }${!giocatori && !visto ? `<polygon points="${ANGOLI}" fill="#f7f2e4" fill-opacity=".45"/>` : ""}${v.territori?.has(i) ? suolo(v.territori, g, i) : ""}${
        giocatori
          ? ""
          : `<text y="-17" text-anchor="middle" font-size="7" fill="#4d4636" fill-opacity=".75">${i}</text>`
      }${
        !giocatori && cosa && !nome ? `<circle cy="14" r="3.2" fill="#8c2f1b" stroke="#fbf6e8" stroke-width="1"/>` : ""
      }</g>`,
    );
    if (nome) {
      const t = `<g transform="translate(${uno(x)} ${uno(y)})"><circle r="4.5" fill="#8c2f1b" stroke="#fbf6e8" stroke-width="1.4"/><text x="${uno(rientra(x, nome))}" y="17" text-anchor="middle" font-size="9.5" font-weight="600" fill="#2b2018" stroke="#fbf6e8" stroke-width="3" stroke-linejoin="round" paint-order="stroke">${esc(nome)}</text></g>`,
        dove = v.dove?.(i);
      // Un nome che non porta da nessuna parte lascia passare il tocco al suo esagono.
      nomi.push(dove ? `<a href="${esc(dove)}">${t}</a>` : t.replace("<g ", '<g pointer-events="none" '));
    }
  }
  // Di una linea ai giocatori si mostra il pezzo fra due esagoni esplorati.
  const pezzi = (tutte: string[][]) => {
      const conosciuto = (i: string) => si.includes(i) && (!giocatori || g.visti.has(i));
      return tutte.flatMap((l) =>
        l
          .reduce<string[][]>((o, i) => (conosciuto(i) ? o.at(-1)!.push(i) : o.push([]), o), [[]])
          .filter((x) => x.length > 1),
      );
    },
    segno = (d: string, colore: string, largo: number, altro = "") =>
      `<path d="${d}" pointer-events="none" fill="none" stroke="${colore}" stroke-width="${largo}" stroke-linecap="round" stroke-linejoin="round"${altro}/>`,
    percorsi =
      pezzi(g.fiumi)
        .map((l) => segno(curva(l, g.terreno.get(l.at(-1)!) === "a", true), "#4f8fa8", 3.4))
        .join("") +
      pezzi(g.vie)
        .map(
          (l) =>
            segno(curva(l, false), "#fbf6e8", 4.2) + segno(curva(l, false), "#7a5a3a", 2, ` stroke-dasharray="6 3.5"`),
        )
        .join("");
  const visibili = new Set(si),
    // La strada si ferma dove il disegno finisce, e riprende dove rientra.
    orme = g.strada
      .reduce<string[][]>(
        (o, i) => {
          if (visibili.has(i)) o.at(-1)!.push(i);
          else if (o.at(-1)!.length) o.push([]);
          return o;
        },
        [[]],
      )
      .filter((t) => t.length > 1),
    attorno = (i: string, colore: string, largo: number) => {
      const [x, y] = centro(i);
      return `<polygon points="${ANGOLI}" transform="translate(${uno(x)} ${uno(y)}) scale(.95)" pointer-events="none" fill="none" stroke="${colore}" stroke-width="${largo}"/>`;
    };
  return `<svg class="esagoni" xmlns="http://www.w3.org/2000/svg" viewBox="${uno(x0)} ${uno(y0)} ${larga} ${alta}" width="${larga}" height="${alta}" style="--larga:${larga}px" role="img" aria-label="${esc(v.titolo ?? "Mappa a esagoni")}" font-family="Georgia, serif">${caselle.join("")}${percorsi}${orme
    .map(
      (t) =>
        `<polyline points="${t.map((i) => centro(i).map(uno).join(",")).join(" ")}" pointer-events="none" fill="none" stroke="#8c2f1b" stroke-width="2.2" stroke-dasharray="1 5" stroke-linecap="round"/>`,
    )
    .join(
      "",
    )}${v.scelto && visibili.has(v.scelto) ? attorno(v.scelto, "#1f5fbf", 2.6) : ""}${g.qui && visibili.has(g.qui) ? attorno(g.qui, "#8c2f1b", 3.4) : ""}${nomi.join("")}</svg>`;
}

/** Dentro Obsidian il nome lo dice chi la contiene: su un SVG `aria-label` manda in errore i suoi suggerimenti. */
export const muto = (svg: string): string => svg.replace(/ role="img" aria-label="[^"]*"/, ' aria-hidden="true"');

// --- Il blocco nella nota ---
/** Mette la mappa a esagoni sotto la scheda. Se c'è già, la nota resta com'è. */
export function conEsagoni(nota: string, corpo: string): string {
  if (/^```gdr-esagoni/m.test(nota)) return nota;
  const blocco = `\`\`\`gdr-esagoni\n${corpo.trimEnd()}\n\`\`\`\n`,
    m = /^```gdr-scheda[^\n]*\n[\s\S]*?^```[ \t]*(?:\n|$)/m.exec(nota);
  if (!m) return `${nota.trimEnd()}\n\n${blocco}`;
  const fine = m.index + m[0].length;
  return `${nota.slice(0, fine).trimEnd()}\n\n${blocco}${nota.slice(fine)}`;
}
export const senzaEsagoni = (nota: string): string =>
  nota.replace(/\n?^```gdr-esagoni[^\n]*\n[\s\S]*?^```[ \t]*(?:\n|$)/m, "");
