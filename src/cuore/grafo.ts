// GRAFO: dove stanno le note nella mappa delle relazioni. Sempre lo stesso disegno per lo stesso mondo: niente è a caso.
export type Tono = "ostile" | "amico" | "";
export type Arco = { a: string; b: string; tono: Tono; nomi: string[] };
export type Punto = { x: number; y: number };

/** I legami scritti due volte, o più d'uno fra le stesse note, diventano una linea sola: l'ostilità si vede sempre. */
export function unisci(legami: Arco[]): Arco[] {
  const per = new Map<string, Arco>();
  for (const l of legami) {
    if (l.a === l.b) continue;
    const [a, b] = l.a < l.b ? [l.a, l.b] : [l.b, l.a];
    const gia = per.get(`${a}\n${b}`);
    if (!gia) per.set(`${a}\n${b}`, { ...l, a, b });
    else {
      gia.nomi = [...new Set([...gia.nomi, ...l.nomi])];
      gia.tono = [gia.tono, l.tono].includes("ostile") ? "ostile" : gia.tono || l.tono;
    }
  }
  return [...per.values()];
}

/** Le note con più legami, fino a un massimo: oltre, le linee non si seguono. */
export function piuLegate(archi: Arco[], quante: number): string[] {
  const n = new Map<string, number>();
  for (const { a, b } of archi) for (const x of [a, b]) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n]
    .sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1))
    .slice(0, quante)
    .map(([id]) => id);
}

const GIRI = 260;
/** Chi è legato si avvicina, tutti gli altri si respingono, e niente esce dal foglio. */
export function disponi(ids: string[], archi: Arco[], w: number, h: number, margine: number): Map<string, Punto> {
  const n = ids.length,
    k = Math.sqrt((w * h) / Math.max(1, n)) * 0.75;
  const p = ids.map((_, i) => ({
    x: w / 2 + (w / 3) * Math.cos((i / n) * 2 * Math.PI),
    y: h / 2 + (h / 3) * Math.sin((i / n) * 2 * Math.PI),
  }));
  const posto = new Map(ids.map((id, i) => [id, i]));
  const linee = archi.flatMap(({ a, b }) => {
    const i = posto.get(a),
      j = posto.get(b);
    return i === undefined || j === undefined ? [] : [[i, j] as const];
  });
  if (n === 1) return new Map([[ids[0]!, { x: w / 2, y: h / 2 }]]);
  for (let giro = 0; giro < GIRI; giro++) {
    const d = p.map(() => ({ x: 0, y: 0 }));
    const spingi = (i: number, j: number, forza: (l: number) => number) => {
      let dx = p[i]!.x - p[j]!.x,
        dy = p[i]!.y - p[j]!.y;
      // Due nello stesso punto si separano sempre dalla stessa parte.
      if (Math.abs(dx) + Math.abs(dy) < 0.01) [dx, dy] = [0.1 * (i - j), 0.1];
      const l = Math.hypot(dx, dy),
        f = forza(l) / l;
      d[i]!.x += dx * f;
      d[i]!.y += dy * f;
      d[j]!.x -= dx * f;
      d[j]!.y -= dy * f;
    };
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) spingi(i, j, (l) => (l > k * 3 ? 0 : (k * k) / l));
    for (const [i, j] of linee) spingi(i, j, (l) => -(l * l) / k);
    const passo = (Math.min(w, h) / 8) * (1 - giro / GIRI) + 0.5;
    for (let i = 0; i < n; i++) {
      // Un po' di gravità: chi non è legato agli altri non scappa in un angolo.
      const dx = d[i]!.x + (w / 2 - p[i]!.x) * 0.06,
        dy = d[i]!.y + (h / 2 - p[i]!.y) * 0.06,
        l = Math.hypot(dx, dy) || 1;
      p[i]!.x += (dx / l) * Math.min(l, passo);
      p[i]!.y += (dy / l) * Math.min(l, passo);
    }
  }
  adatta(p, w, h, margine);
  return new Map(ids.map((id, i) => [id, p[i]!]));
}

/** Il disegno riempie il foglio, poi chi si copre il nome si scosta. Fermarlo ai bordi lo schiaccerebbe tutto lì. */
function adatta(p: Punto[], w: number, h: number, margine: number) {
  const asse = (k: "x" | "y", da: number, a: number) => {
    const min = Math.min(...p.map((q) => q[k])),
      largo = Math.max(...p.map((q) => q[k])) - min;
    for (const q of p) q[k] = largo < 1 ? (da + a) / 2 : da + ((q[k] - min) / largo) * (a - da);
  };
  asse("x", margine, w - margine);
  asse("y", margine / 2, h - margine / 2);
  const nome = margine * 1.7,
    riga = margine * 0.55;
  for (let giro = 0; giro < 120; giro++) {
    let fermi = true;
    for (let i = 0; i < p.length; i++)
      for (let j = i + 1; j < p.length; j++) {
        const a = p[i]!,
          b = p[j]!,
          x = nome - Math.abs(a.x - b.x),
          y = riga - Math.abs(a.y - b.y);
        if (x <= 0 || y <= 0) continue;
        fermi = false;
        // Ci si sposta dalla parte più corta, mezzo ciascuno.
        const k = x < y ? "x" : "y",
          verso = a[k] === b[k] ? 1 : Math.sign(b[k] - a[k]),
          di = (Math.min(x, y) / 2 + 0.5) * verso;
        a[k] -= di;
        b[k] += di;
      }
    for (const q of p) {
      q.x = Math.min(w - margine, Math.max(margine, q.x));
      q.y = Math.min(h - margine / 2, Math.max(margine / 2, q.y));
    }
    if (fermi) return;
  }
}
