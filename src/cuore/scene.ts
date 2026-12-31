/** @file Dettagli delle scene nel blocco `gdr-scene`: testo da leggere, note del master, avversari e bottino. */
import { stessaScena } from "./trama";
import { lista, oggetto, testo, type Dati } from "./valori";

export type Dettaglio = {
  i: number;
  /** Testo della scena nell'elenco, usato come identificatore. */
  scena: string;
  leggi: string;
  master: string;
  /** Stesso formato degli scontri: `goblin x3, un capo dei banditi`. */
  avversari: string;
  bottino: string;
  /** Nota dello scontro generato dalla scena. */
  scontro: string;
};
export const CAMPI = ["leggi", "master", "avversari", "bottino"] as const;
export type CampoScena = (typeof CAMPI)[number];

export const dettagli = (d: Dati): Dettaglio[] =>
  lista(d.scene).map((x, i) => {
    const s = oggetto(x);
    return {
      i,
      scena: testo(s.scena),
      leggi: testo(s.leggi),
      master: testo(s.master),
      avversari: testo(s.avversari),
      bottino: testo(s.bottino),
      scontro: testo(s.scontro),
    };
  });
export const diScena = (dd: Dettaglio[], scena: string): Dettaglio | null =>
  dd.find((d) => stessaScena(d.scena, scena)) ?? null;
/** Dettagli di scene non più presenti nell'elenco, conservati in attesa di riassegnazione. */
export const orfani = (dd: Dettaglio[], scene: string[]): Dettaglio[] =>
  dd.filter((d) => !scene.some((s) => stessaScena(d.scena, s)));
/** Scene rinominate tra due letture dell'elenco, individuate dalla posizione. */
export function riscritte(prima: string[], dopo: string[]): [string, string][] {
  if (prima.length !== dopo.length) return [];
  const manca = (t: string, in_: string[]) => !in_.some((x) => stessaScena(x, t));
  return prima.flatMap((t, i): [string, string][] => (manca(t, dopo) && manca(dopo[i]!, prima) ? [[t, dopo[i]!]] : []));
}
/** Divide un elenco di avversari: `goblin x3, un orco e due lupi`. */
export const chiCe = (t: string): string[] =>
  t
    .split(/\s*[,;\n]\s*/)
    .map((x) => x.trim())
    .filter(Boolean);

const BLOCCO = "```gdr-scene\n```\n";
/** Il blocco è collocato tra il testo e i collegamenti. */
export function conScene(nota: string): string {
  if (/^```gdr-scene/m.test(nota)) return nota;
  const m = /^```gdr-legami/m.exec(nota);
  if (!m) return `${nota.trimEnd()}\n\n${BLOCCO}`;
  return `${nota.slice(0, m.index).trimEnd()}\n\n${BLOCCO}\n${nota.slice(m.index)}`;
}
