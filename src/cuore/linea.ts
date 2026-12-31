/** @file Linea del tempo: posizione delle date, con compressione degli intervalli privi di eventi. */
export type Momento<T> = { giorno: number; largo: number; cosa: T };
export type Posto<T> = { cosa: T; x: number; corsia: number };
/** Intervallo compresso, con il numero di anni. */
export type Salto = { x: number; anni: number };
export type Fascia = { x: number; fino: number; corsia: number };

const VICINO = 14,
  LONTANO = 190;
/** Distanza tra due date, con crescita decrescente. */
const passo = (giorni: number): number =>
  giorni <= 0 ? 0 : Math.min(LONTANO, Math.round(VICINO + 17 * Math.log2(1 + giorni / 3)));

/** Dispone le date. `x` restituisce la posizione di un giorno qualsiasi. */
export function scala(giorni: number[], anno: number): { x: (g: number) => number; larga: number; salti: Salto[] } {
  const gg = [...new Set(giorni)].sort((a, b) => a - b),
    dove = new Map<number, number>(),
    salti: Salto[] = [];
  let x = 0;
  gg.forEach((g, i) => {
    const da = i ? g - gg[i - 1]! : 0,
      largo = passo(da);
    if (da >= anno * 5) salti.push({ x: x + largo / 2, anni: Math.floor(da / anno) });
    x += largo;
    dove.set(g, x);
  });
  return {
    larga: x,
    salti,
    x: (g) => {
      const suo = dove.get(g);
      if (suo !== undefined) return suo;
      const dopo = gg.findIndex((k) => k > g);
      if (dopo <= 0) return dopo ? x : 0;
      const a = gg[dopo - 1]!,
        b = gg[dopo]!,
        xa = dove.get(a)!;
      return xa + ((g - a) / (b - a)) * (dove.get(b)! - xa);
    },
  };
}

/** Assegna ogni evento alla prima corsia priva di sovrapposizioni. */
export function incorsia<T>(mm: Momento<T>[], x: (g: number) => number): { posti: Posto<T>[]; corsie: number } {
  const fine: number[] = [];
  const posti = [...mm]
    .sort((a, b) => a.giorno - b.giorno)
    .map(({ giorno, largo, cosa }): Posto<T> => {
      const da = x(giorno);
      let corsia = fine.findIndex((f) => f <= da);
      if (corsia < 0) corsia = fine.length;
      fine[corsia] = da + largo + 10;
      return { cosa, x: da, corsia };
    });
  return { posti, corsie: fine.length };
}
