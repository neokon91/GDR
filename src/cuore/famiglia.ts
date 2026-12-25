// FAMIGLIA: chi viene prima, chi sta accanto e chi viene dopo, letto da «Genitore di», «Ama» e «Parente di».

export type Parentela<T> = {
  genitori(x: T): T[];
  figli(x: T): T[];
  amati(x: T): T[];
};
export type Albero<T> = { nonni: T[]; genitori: T[]; fratelli: T[]; compagni: T[]; figli: T[]; nipoti: T[] };

/** Tre generazioni sopra e sotto. Ognuno compare una volta, nel posto più vicino. Vuoto se non c'è né sopra né sotto. */
export function albero<T>(chi: T, di: Parentela<T>): Albero<T> | null {
  const visti = new Set<T>([chi]);
  const nuovi = (x: T[]) => x.filter((y) => !visti.has(y) && visti.add(y));
  const genitori = nuovi(di.genitori(chi)),
    figli = nuovi(di.figli(chi));
  if (!genitori.length && !figli.length) return null;
  return {
    genitori,
    figli,
    // L'altro genitore dei figli sta accanto anche se nessuno ha scritto che si amano.
    compagni: nuovi([...di.amati(chi), ...figli.flatMap(di.genitori)]),
    fratelli: nuovi(genitori.flatMap(di.figli)),
    nonni: nuovi(genitori.flatMap(di.genitori)),
    nipoti: nuovi(figli.flatMap(di.figli)),
  };
}
