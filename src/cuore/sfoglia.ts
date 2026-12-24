// SFOGLIA: come si dispongono le note di un tipo. Un albero quando stanno una dentro l'altra, gruppi negli altri casi.
export type Ramo<T> = { cosa: T; figli: Ramo<T>[] };

/** Chi non ha un padre fra queste, o gira in tondo, sta in cima. L'ordine dentro ogni ramo è quello di partenza. */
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
/** Per ogni valore le sue cose; quelle senza stanno in fondo, sotto `null`. Una cosa può stare in più gruppi. */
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
