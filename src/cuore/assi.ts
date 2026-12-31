/**
 * @file Assi: scale da 1 a 5 tra due poli. La nota contiene il valore numerico; le descrizioni sono definite nel
 * modello.
 */
import type { Campo } from "./modello";
import { numero, type Dati } from "./valori";

/** Valore casuale con distribuzione centrata. Con `attorno`, resta vicino al valore indicato. */
export const tiraAsse = (caso: () => number = Math.random, attorno?: number): number => {
  const x = 1 + Math.floor(caso() * 3) + Math.floor(caso() * 3);
  return attorno === undefined ? x : Math.min(5, Math.max(1, Math.round((x + 2 * attorno) / 3)));
};

/** Sintassi della condizione: `[durezza>3] testo`. */
const SE = /^\[([a-z_]+)\s*([<>])\s*([1-5])\]\s*/;
export const senzaCondizione = (voce: string): string => voce.replace(SE, "");
/** Peso delle voci selezionate dal profilo rispetto a quelle generiche. */
const PESO = 3;
/**
 * Filtra le voci compatibili con il profilo. Un asse privo di valore non esclude voci; un asse non pertinente alla nota
 * le esclude.
 */
export function adatte(voci: string[], profilo: Dati): string[] {
  const buone = voci.flatMap((v) => {
    const m = SE.exec(v);
    if (!m) return [v];
    if (profilo[m[1]!] === null) return [];
    const x = numero(profilo[m[1]!]),
      nuda = v.slice(m[0].length);
    if (x === undefined) return [nuda];
    return (m[2] === ">" ? x > Number(m[3]) : x < Number(m[3])) ? Array<string>(PESO).fill(nuda) : [];
  });
  return buone.length ? buone : voci.map(senzaCondizione);
}

/** Assi della campagna e del mondo che ne definiscono il tono. */
export const TONO = ["speranza", "leggerezza", "letalita", "intrigo", "sfumature"] as const;
/** Tono della campagna, completato con quello del mondo. Gli assi non compilati sono omessi. */
export const tono = (campagna: Dati | undefined, mondo: Dati | undefined): Dati =>
  Object.fromEntries(
    TONO.flatMap((k) => {
      const x = numero(campagna?.[k]) ?? numero(mondo?.[k]);
      return x === undefined ? [] : [[k, x]];
    }),
  );

/** Confronto tra due profili: assi in contrasto e assi con la stessa tendenza marcata. */
export function confronta(assi: Campo[], a: Dati, b: Dati): { attriti: Campo[]; affinita: Campo[] } {
  const valori = assi.flatMap((c) => {
    const [x, y] = [numero(a[c.chiave]), numero(b[c.chiave])];
    return c.asse && x !== undefined && y !== undefined ? [{ c, x, y, quanto: Math.abs(x - y) }] : [];
  });
  return {
    attriti: valori
      .filter((v) => v.quanto >= 2)
      .sort((v, w) => w.quanto - v.quanto)
      .map((v) => v.c),
    affinita: valori.filter((v) => v.quanto <= 1 && (v.x - 3) * (v.y - 3) > 0).map((v) => v.c),
  };
}

/** Comportamento probabile: d6 confrontato con la posizione sull'asse. I valori estremi sono più prevedibili. */
export function farebbe(c: Campo, valore: number, d6: number): string {
  return d6 <= valore ? c.poli[1]! : c.poli[0]!;
}
