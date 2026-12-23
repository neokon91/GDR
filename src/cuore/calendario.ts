// CALENDARIO del mondo: date scritte a parole, contate in giorni. Un giorno è un numero intero.
import { parse } from "yaml";
import { piano } from "./catalogo";
import { lista, numero, oggetto, testo, type Dati } from "./valori";

export type Calendario = {
  settimana: string[];
  mesi: { nome: string; giorni: number }[];
  /** Giorno dell'anno (da 0) -> nome della festa. */
  feste: Map<number, string>;
  anno: number;
};
/** Una data può essere solo un mese o solo un anno: `giorno` è il primo di quel periodo. */
export type Data = { giorno: number; precisione: "giorno" | "mese" | "anno" };

/** Legge un calendario; quello dell'utente, se non si può usare, lascia il posto a quello di serie. */
export function leggiCalendario(base: string, utente: string | null, guai: string[]): Calendario {
  if (utente !== null) {
    const c = prova(utente, guai);
    if (c) return c;
  }
  return prova(base, guai)!;
}
function prova(yaml: string, guai: string[]): Calendario | null {
  let g: Dati;
  try {
    g = oggetto(parse(yaml));
  } catch (e) {
    guai.push(`calendario.yaml: ${(e as Error).message.split("\n")[0]}`);
    return null;
  }
  const mesi = lista(g.mesi).map((x) => ({ nome: testo(oggetto(x).nome), giorni: numero(oggetto(x).giorni) ?? 0 }));
  const nomi = new Set(mesi.map((m) => piano(m.nome)));
  if (
    !mesi.length ||
    nomi.size < mesi.length ||
    mesi.some((m) => !/^\D+$/.test(m.nome) || m.giorni < 1 || m.giorni % 1)
  ) {
    guai.push("calendario.yaml: ogni mese vuole un nome suo, senza cifre, e un numero intero di giorni");
    return null;
  }
  const c: Calendario = {
    settimana: lista(g.settimana).map(testo).filter(Boolean),
    mesi,
    feste: new Map(),
    anno: mesi.reduce((n, m) => n + m.giorni, 0),
  };
  for (const [quando, nome] of Object.entries(oggetto(g.feste))) {
    const d = leggiData(c, `${quando} 0`);
    if (d?.precisione === "giorno") c.feste.set(d.giorno, testo(nome));
    else guai.push(`calendario.yaml: la festa «${quando}» non è un giorno di questo calendario`);
  }
  return c;
}

/** `12 marzo 1021`, `lunedì 12 marzo 1021`, `marzo 1021`, `1021`. Null se non è una data di questo calendario. */
export function leggiData(c: Calendario, scritta: unknown): Data | null {
  const t = piano(testo(scritta)).replace(/\s+/g, " ");
  const m = /^(?:(.*?) )?(-?\d{1,6})$/.exec(t);
  if (!m) return null;
  const inizio = Number(m[2]) * c.anno;
  if (!m[1]) return { giorno: inizio, precisione: "anno" };
  // Il nome del mese può essere di più parole, e prima del giorno può esserci quello della settimana.
  const i = c.mesi.findIndex((x) => m[1] === piano(x.nome) || m[1]!.endsWith(` ${piano(x.nome)}`));
  if (i < 0) return null;
  const prima = c.mesi.slice(0, i).reduce((n, x) => n + x.giorni, 0);
  const resto = m[1].slice(0, -piano(c.mesi[i]!.nome).length).trim();
  if (!resto) return { giorno: inizio + prima, precisione: "mese" };
  const g = /^(?:\D+ )?(\d{1,3})(?:°|º)?$/.exec(resto);
  const n = Number(g?.[1]);
  if (!g || n < 1 || n > c.mesi[i]!.giorni) return null;
  return { giorno: inizio + prima + n - 1, precisione: "giorno" };
}

const resto = (a: number, b: number) => ((a % b) + b) % b;
/** Un giorno a parole, senza quello della settimana: così com'è si può rileggere. */
export function scriviData(c: Calendario, giorno: number): string {
  let n = resto(giorno, c.anno);
  for (const m of c.mesi) {
    if (n < m.giorni) return `${n + 1} ${m.nome} ${Math.floor(giorno / c.anno)}`;
    n -= m.giorni;
  }
  throw new Error("un anno ha più giorni dei suoi mesi");
}
export const nomeGiorno = (c: Calendario, giorno: number): string =>
  c.settimana.length ? c.settimana[resto(giorno, c.settimana.length)]! : "";
export const festa = (c: Calendario, giorno: number): string => c.feste.get(resto(giorno, c.anno)) ?? "";

/** Quanto manca, o quanto è passato. Di un mese o di un anno intero non si conta il giorno. */
export function distanza(c: Calendario, d: Data, oggi: number): string {
  const n = d.giorno - oggi;
  if (d.precisione !== "giorno") {
    const lungo = d.precisione === "anno" ? c.anno : 28;
    if (n <= 0 && n > -lungo) return d.precisione === "anno" ? "quest'anno" : "questo mese";
  }
  if (n === 0) return "oggi";
  const q = Math.abs(n);
  const quanto =
    q >= c.anno * 2
      ? `${Math.floor(q / c.anno)} anni`
      : q >= 60
        ? `${Math.round(q / 30)} mesi`
        : q === 1
          ? "1 giorno"
          : `${q} giorni`;
  return n > 0 ? `fra ${quanto}` : `${quanto} fa`;
}
