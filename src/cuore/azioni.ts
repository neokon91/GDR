// AZIONI: che cosa si tira per un'azione, letto dal suo testo. Vale per il catalogo e per i mostri scritti a mano: la forma
// («Tiro per colpire: +7», «CD 13», «11 (2d6 + 4) danni taglienti») è quella dei manuali.
import { lista, oggetto, testo, type Dati } from "./valori";

export type Azione = {
  nome: string;
  testo: string;
  colpire: number | null;
  salvezza: { su: string; cd: number } | null;
  /** Chi supera il tiro salvezza subisce la metà. */
  meta: boolean;
  danni: [dadi: string, tipo: string][];
  /** Il risultato minimo su un d6 per riaverla. */
  ricarica: number | null;
};
const SU = "forza|destrezza|costituzione|intelligenza|saggezza|carisma";
const stretta = (f: string) => f.replace(/\s+/g, "").replace(/[\u2212\u2013]/g, "-");

export function leggiAzione(nome: string, t: string): Azione {
  const colpire = /tir[oi] per colpire[^+\-\u2212\u2013\d]{0,40}([+\-\u2212\u2013]\s?\d+)/i.exec(t),
    // Quello scritto come effetto, col suo CD: «CD del tiro salvezza sull'incantesimo» è un'altra cosa.
    ts = new RegExp(`tiro salvezza su (${SU})[^.\\d]{0,20}CD\\s*(\\d+)`, "i").exec(t),
    cd = ts
      ? null
      : new RegExp(
          `tiro salvezza su (${SU}) con CD\\s*(\\d+)|CD\\s*(\\d+)[^.]{0,30}tiro salvezza su (${SU})`,
          "i",
        ).exec(t),
    su = ts?.[1] ?? cd?.[1] ?? cd?.[4],
    quanto = ts?.[2] ?? cd?.[2] ?? cd?.[3];
  // «4 (1d8) danni necrotici se…» è un danno in più che non spetta sempre: resta nel testo, coi suoi dadi.
  const danni = [
    ...t.matchAll(
      /(più\s+)?(?:\d+\s*)?\((\d+d\d+(?:\s*[+\-\u2212\u2013]\s*\d+)?)\)\s+danni\s+(?:da\s+|di\s+)?([a-zà-ù]+)(\s+(?:extra|se|all'inizio))?/gi,
    ),
  ].flatMap((m): [string, string][] => (m[4] ? [] : [[stretta(m[2]!), m[3]!.toLowerCase()]]));
  const visti = new Set<string>();
  return {
    nome,
    testo: t,
    colpire: colpire ? Number(stretta(colpire[1]!)) : null,
    salvezza: su && quanto ? { su: su.toLowerCase(), cd: Number(quanto) } : null,
    meta: /(?:danni dimezzati|metà dei danni|la metà)/i.test(t),
    danni: danni.filter(([f, tipo]) => !visti.has(f + tipo) && !!visti.add(f + tipo)),
    ricarica: Number(/ricarica\s*(\d)/i.exec(nome)?.[1]) || null,
  };
}
export type Gruppo = { titolo: string; azioni: Azione[] };
const GRUPPI: [string, string][] = [
  ["azioni", "Azioni"],
  ["azioni_bonus", "Azioni bonus"],
  ["reazioni", "Reazioni"],
  ["azioni_leggendarie", "Azioni leggendarie"],
  ["tratti", "Tratti"],
];
export const azioniDi = (d: Dati): Gruppo[] =>
  GRUPPI.flatMap(([k, titolo]) => {
    const azioni = lista(d[k])
      .map(oggetto)
      .filter((x) => testo(x.nome))
      .map((x) => leggiAzione(testo(x.nome), testo(x.testo)));
    return azioni.length ? [{ titolo, azioni }] : [];
  });

/** In un colpo critico si tira il doppio dei dadi; il bonus resta quello. */
export const critico = (f: string): string =>
  f.replace(/(\d+)d(\d+)/g, (_, n: string, facce: string) => `${Number(n) * 2}d${facce}`);
export type Come = "normale" | "vantaggio" | "svantaggio";
export const perColpire = (bonus: number, come: Come): string =>
  `${{ normale: "1d20", vantaggio: "2d20kh1", svantaggio: "2d20kl1" }[come]}${bonus < 0 ? bonus : `+${bonus}`}`;
