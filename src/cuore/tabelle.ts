/**
 * @file Tabelle casuali. Sintassi: peso (`3x testo`), intervalli (`1-4 testo`), dadi (`{1d4}`), rimandi (`[[Altra
 * tabella]]`), elementi del mondo (`{personaggio}`) e condizioni sul profilo (`[durezza>3]`).
 */
import { riempi } from "./articoli";
import { adatte } from "./assi";
import { tira } from "./dadi";
import type { Dati } from "./valori";

/** `riga` e `scritta`: posizione e testo originale nel blocco. */
export type RigaTabella = { testo: string; peso: number; da: number; a: number; riga: number; scritta: string };
const NUMERATA = /^(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?(?:\s*[.):|]\s*|\s+(?=\D))(.+)$/;
/** Nei dadi percentuali `00` vale 100. */
const facciata = (t: string) => (t === "00" || t === "000" ? 100 : Number(t));
export function leggiTabella(corpo: string): RigaTabella[] {
  const righe = corpo.split(/\r?\n/).flatMap((r, riga) => {
    const scritta = r.replace(/^\s*[-*]\s+/, "").trim();
    return scritta && !scritta.startsWith("#") ? [{ riga, scritta }] : [];
  });
  // I numeri iniziali sono interpretati come intervalli solo se completi e crescenti, con almeno un intervallo o un
  // separatore: «2 lupi» resta una voce.
  const numeri = righe.map(({ scritta }) => {
    const m = NUMERATA.exec(scritta);
    return m ? { da: facciata(m[1]!), a: facciata(m[2] ?? m[1]!), testo: m[3]! } : null;
  });
  const segnata = righe.some(({ scritta }) => /^\d{1,3}(\s*[-–—]\s*\d{1,3}|\s*[.):|])/.test(scritta));
  let prima = -1;
  const inOrdine =
    segnata && numeri.every((x) => !!x && x.da > prima && x.a >= x.da && ((prima = x.a), true)) && righe.length > 1;
  if (inOrdine)
    return righe.map((r, i) => {
      const { da, a, testo } = numeri[i]!;
      return { ...r, testo, da, a, peso: a - da + 1 };
    });
  let n = 0;
  return righe.map((r) => {
    const m = /^(\d{1,3})\s*[x×|]\s*(.+)$/i.exec(r.scritta),
      peso = Math.max(1, Number(m?.[1] ?? 1)),
      da = n + 1;
    n += peso;
    return { ...r, testo: m?.[2] ?? r.scritta, peso, da, a: n };
  });
}
/** Voci di un elenco incollato: tabella Markdown, elenco puntato o righe semplici. */
export const daElenco = (t: string): string[] => {
  const righe = t.split(/\r?\n/).map((r) => r.trim()),
    taglio = righe.findIndex((r) => /^\|?\s*:?-{2,}/.test(r) && r.includes("-"));
  return righe
    .filter(
      (r, i) =>
        r && !/^`{3,}/.test(r) && !(taglio >= 0 && righe[taglio]!.includes("|") && i <= taglio && i >= taglio - 1),
    )
    .map((r) =>
      r.startsWith("|") || / \| /.test(r)
        ? r
            .replace(/^\||\|$/g, "")
            .split("|")
            .map((x) => x.trim())
            .filter(Boolean)
            .join(" ")
        : r.replace(/^[-*•]\s+/, ""),
    )
    .filter(Boolean);
};
export type EsitoTabella = { numero: number; totale: number; testo: string; catena: string[] };

/** Tabella citata: contenuto ed eventuale dado specifico. */
export type Corpo = { corpo: string; dado?: string };
type Opzioni = {
  /** Restituisce il contenuto di una tabella citata. */
  altra?: (nome: string) => Corpo | null;
  /** Restituisce il valore di un segnaposto del mondo. */
  dal?: (chiave: string) => string;
  caso?: () => number;
  profilo?: Dati;
};
const PROFONDA = 5;

/** Esegue un tiro su una tabella; i riferimenti circolari sono interrotti. */
export function tiraTabella({ corpo, dado = "" }: Corpo, opz: Opzioni = {}, visti: string[] = []): EsitoTabella | null {
  const { altra = () => null, dal = () => "", caso = Math.random, profilo = {} } = opz;
  const righe = leggiTabella(corpo).filter((r) => adatte([r.testo, ""], profilo).some(Boolean)),
    ultima = righe.at(-1);
  if (!ultima) return null;
  const totale = ultima.a;
  // Con un dado specifico usa quello; altrimenti applica i pesi ed esclude gli intervalli vuoti.
  const lancio = dado ? tira(dado, caso)?.totale : undefined;
  let r: RigaTabella, numero: number;
  if (lancio !== undefined) {
    numero = Math.min(totale, Math.max(righe[0]!.da, lancio));
    r = righe.find((x) => numero <= x.a) ?? ultima;
  } else {
    let k = Math.floor(caso() * righe.reduce((n, x) => n + x.peso, 0));
    r = righe.find((x) => (k -= x.peso) < 0) ?? ultima;
    numero = r.a + 1 + k;
  }
  const sulla = (nome: string) => {
    if (visti.includes(nome) || visti.length >= PROFONDA) return null;
    const c = altra(nome);
    return c && tiraTabella(c, opz, [...visti, nome]);
  };
  const testo = adatte([r.testo], profilo)[0]!,
    link = /^\[\[([^\]|#]+)(?:[^\]]*)\]\]$/.exec(testo)?.[1]?.trim(),
    e = link ? sulla(link) : null;
  if (e) return { numero, totale, testo: e.testo, catena: [link!, ...e.catena] };
  return {
    numero,
    totale,
    testo: riempi(testo, (f) => {
      const nome = /^\s*\[\[([^\]|#]+)[^\]]*\]\]\s*$/.exec(f)?.[1]?.trim();
      if (nome) return sulla(nome)?.testo ?? `{${f}}`;
      return String(tira(f, caso)?.totale ?? (dal(f.trim().toLowerCase()) || `{${f}}`));
    }),
    catena: [],
  };
}
