/**
 * @file Assi: scale da 1 a 5 tra due poli. La nota contiene il valore numerico; le descrizioni sono definite nel
 * modello.
 */
import type { Campo } from "./modello";
import { numero, type Dati } from "./valori";

/** Un valore a caso: il centro esce più spesso, i poli di rado. Con un `attorno`, resta vicino a quello. */
export const tiraAsse = (caso: () => number = Math.random, attorno?: number): number => {
  const x = 1 + Math.floor(caso() * 3) + Math.floor(caso() * 3);
  return attorno === undefined ? x : Math.min(5, Math.max(1, Math.round((x + 2 * attorno) / 3)));
};

/** `[durezza>3] brucia ciò che non può comprare`: esce solo per chi, su quell'asse, sta da quella parte. */
const SE = /^\[([a-z_]+)\s*([<>])\s*([1-5])\]\s*/;
export const senzaCondizione = (voce: string): string => voce.replace(SE, "");
/** Quanto pesa una voce scelta dal profilo, rispetto a una che va bene per chiunque. */
const PESO = 3;
/** Le voci che vanno bene per questo profilo. Un asse non scelto non esclude niente; uno che per questa nota non ha senso, sì. */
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

/** Due profili a confronto: su quali assi si scontrano, e su quali stanno decisamente dalla stessa parte. */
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

/** Che cosa farebbe: un d6 contro la sua posizione fra i due poli. Più è vicino a un polo, più di rado lo tradisce. */
export function farebbe(c: Campo, valore: number, d6: number): string {
  return d6 <= valore ? c.poli[1]! : c.poli[0]!;
}
