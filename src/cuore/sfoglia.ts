/** @file Ordinamento delle note di un tipo: ad albero se contenute l'una nell'altra, a gruppi negli altri casi. */
export type Ramo<T> = { cosa: T; figli: Ramo<T>[] };

/** Gli elementi privi di padre, o in un ciclo, sono al primo livello. L'ordine originale è mantenuto. */
export function albero<T>(cose: T[], padre: (t: T) => T | null): Ramo<T>[] {
  const rami = new Map(cose.map((c) => [c, { cosa: c, figli: [] as Ramo<T>[] }]));
  const inTondo = (c: T) => {
    const visti = new Set<T>([c]);
    for (let p = padre(c); p && rami.has(p); p = padre(p)) {
      if (visti.has(p)) return true;
      visti.add(p);
    }
    return false;
  };
  const cima: Ramo<T>[] = [];
  for (const [c, r] of rami) {
    const p = padre(c),
      sopra = p && !inTondo(c) ? rami.get(p) : undefined;
    (sopra ? sopra.figli : cima).push(r);
  }
  return cima;
}
/**
 * Elementi raggruppati per valore; quelli privi di valore sono in fondo, sotto `null`. Un elemento può appartenere a
 * più gruppi.
 */
export function gruppi<T, K>(cose: T[], di: (t: T) => K[], nome: (k: K) => string): { chiave: K | null; cose: T[] }[] {
  const m = new Map<K | null, T[]>();
  for (const c of cose) {
    const chiavi: (K | null)[] = di(c);
    for (const k of chiavi.length ? chiavi : [null]) m.set(k, [...(m.get(k) ?? []), c]);
  }
  return [...m]
    .map(([chiave, cose]) => ({ chiave, cose }))
    .sort((a, b) => (a.chiave === null ? 1 : b.chiave === null ? -1 : nome(a.chiave).localeCompare(nome(b.chiave))));
}
