// SCENE: quello che serve per giocarne una. L'elenco delle scene sta fra le proprietà dell'avventura o della missione; qui,
// nel blocco `gdr-scene` della stessa nota, sta il testo da leggere, le note del master, gli avversari e il tesoro.
import { stessaScena } from "./trama";
import { lista, oggetto, testo, type Dati } from "./valori";

export type Dettaglio = {
  i: number;
  /** Il testo della scena com'è nell'elenco: è così che si ritrovano. */
  scena: string;
  leggi: string;
  master: string;
  /** Come in uno scontro: `goblin x3, un capo dei banditi`. */
  avversari: string;
  bottino: string;
  /** La nota dello scontro che ne è nata. */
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
/** Scritti per una scena che nell'elenco non c'è più: non si perdono, si chiede dove vanno. */
export const orfani = (dd: Dettaglio[], scene: string[]): Dettaglio[] =>
  dd.filter((d) => !scene.some((s) => stessaScena(d.scena, s)));
/** Le scene riscritte fra due letture dell'elenco: allo stesso posto un testo che non c'era, e il vecchio non c'è più. */
export function riscritte(prima: string[], dopo: string[]): [string, string][] {
  if (prima.length !== dopo.length) return [];
  const manca = (t: string, in_: string[]) => !in_.some((x) => stessaScena(x, t));
  return prima.flatMap((t, i): [string, string][] => (manca(t, dopo) && manca(dopo[i]!, prima) ? [[t, dopo[i]!]] : []));
}
/** `goblin x3, un orco e due lupi`: ognuno per conto suo. */
export const chiCe = (t: string): string[] =>
  t
    .split(/\s*[,;\n]\s*/)
    .map((x) => x.trim())
    .filter(Boolean);

const BLOCCO = "```gdr-scene\n```\n";
/** Il blocco sta fra il testo della nota e i suoi legami. */
export function conScene(nota: string): string {
  if (/^```gdr-scene/m.test(nota)) return nota;
  const m = /^```gdr-legami/m.exec(nota);
  if (!m) return `${nota.trimEnd()}\n\n${BLOCCO}`;
  return `${nota.slice(0, m.index).trimEnd()}\n\n${BLOCCO}\n${nota.slice(m.index)}`;
}
