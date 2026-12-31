// GRAFO: dove stanno le note nella mappa delle relazioni. Sempre lo stesso disegno per lo stesso mondo: niente è a caso.
export type Tono = "ostile" | "amico" | "";
/** `visto`: come si chiama il rapporto letto da ognuno dei due, «genitore di» o «figlio di». */
export type Arco = { a: string; b: string; tono: Tono; nomi: string[]; visto?: Record<string, string> };
export type Punto = { x: number; y: number };

export const RAPPORTI = {
  famiglia: "Famiglia e affetti",
  appartenenza: "Appartenenza",
  alleanze: "Alleanze",
  conflitti: "Conflitti",
  altri: "Altri rapporti",
} as const;
export type Rapporto = keyof typeof RAPPORTI;
/** Di che genere è un rapporto, per guardarne uno alla volta. */
export const rapportoDi = (id: string, tono: Tono): Rapporto =>
  ["genitore_di", "parente_di", "ama"].includes(id)
    ? "famiglia"
    : ["fa_parte_di", "guida", "serve"].includes(id)
      ? "appartenenza"
      : tono === "ostile"
        ? "conflitti"
        : tono === "amico"
          ? "alleanze"
          : "altri";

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

// --- Le isole: una fazione sta al centro dei suoi, e ogni gruppo occupa il suo cerchio. ---
export type Isola = { id: string; x: number; y: number; r: number; quanti: number };
export type Mappa = { posti: Map<string, Punto>; isole: Isola[]; w: number; h: number };
/** Quanto spazio prende un nodo col suo nome sotto, in larghezza; e quanto sta sotto il nome. */
export type Misure = { w: number; nome: number; raggio: number; carattere: number };

const attorno = (n: number, r: number, da: number): Punto[] =>
  Array.from({ length: n }, (_, i) => {
    const a = da + (i / n) * 2 * Math.PI;
    return { x: r * Math.cos(a), y: r * Math.sin(a) };
  });
/** I posti dentro un'isola di `n` membri: in pochi stanno accanto alla fazione, in tanti le girano intorno. */
function pianta(n: number, m: Misure): { centro: Punto; membri: Punto[]; r: number } {
  const alto = m.raggio * 2 + m.carattere + 8,
    bordo = m.raggio + m.carattere + 16;
  if (!n) return { centro: { x: 0, y: 0 }, membri: [], r: bordo };
  if (n < 3) {
    const r = n === 1 ? alto * 0.62 : m.nome * 0.6,
      [centro, ...membri] = attorno(n + 1, r, -Math.PI / 2);
    return { centro: centro!, membri, r: r + bordo };
  }
  // In un anello i nomi vicini non si toccano; oltre dieci, se ne fa un secondo più largo.
  const primo = Math.min(n, 9),
    r1 = Math.max(alto * 1.1, m.nome * 0.96, (primo * m.nome * 0.92) / (2 * Math.PI)),
    fuori = n - primo,
    r2 = fuori ? Math.max(r1 + alto, (fuori * m.nome * 0.92) / (2 * Math.PI)) : r1;
  return {
    centro: { x: 0, y: 0 },
    membri: [...attorno(primo, r1, -Math.PI / 2), ...attorno(fuori, r2, 0)],
    r: r2 + bordo,
  };
}

const GIRI = 400;
/** Mette le isole vicino a quelle con cui hanno rapporti, senza che si tocchino, in un foglio largo `w`. */
function spargi(rr: number[], fili: [number, number, number][], w: number): Punto[] {
  const n = rr.length,
    aria = 26,
    largo = Math.max(w, ...rr.map((r) => r * 2)),
    p = rr.map((_, i) => {
      // A spirale, dalla più grande: chi ne ha di più parte in mezzo.
      const a = i * 2.4,
        d = 60 * Math.sqrt(i);
      return { x: largo / 2 + d * 1.8 * Math.cos(a), y: d * Math.sin(a) };
    });
  for (let giro = 0; giro < GIRI; giro++) {
    const quieto = 1 - giro / GIRI;
    for (const [i, j, peso] of fili) {
      const a = p[i]!,
        b = p[j]!,
        l = Math.hypot(b.x - a.x, b.y - a.y) || 1,
        f = Math.max(0, l - rr[i]! - rr[j]! - aria * 1.6) * 0.05 * Math.min(3, peso) * quieto;
      a.x += ((b.x - a.x) / l) * f;
      a.y += ((b.y - a.y) / l) * f;
      b.x -= ((b.x - a.x) / l) * f;
      b.y -= ((b.y - a.y) / l) * f;
    }
    for (const q of p) {
      // Il foglio è più largo che alto: si schiaccia verso la riga di mezzo.
      q.x += (largo / 2 - q.x) * 0.004 * quieto;
      q.y -= q.y * 0.07 * quieto;
    }
    for (let volta = 0; volta < 3; volta++) {
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j < n; j++) {
          const a = p[i]!,
            b = p[j]!,
            dx = b.x - a.x || 0.01 * (j - i),
            dy = b.y - a.y || 0.01,
            l = Math.hypot(dx, dy),
            manca = rr[i]! + rr[j]! + aria - l;
          if (manca <= 0) continue;
          a.x -= (dx / l) * manca * 0.5;
          a.y -= (dy / l) * manca * 0.5;
          b.x += (dx / l) * manca * 0.5;
          b.y += (dy / l) * manca * 0.5;
        }
      p.forEach((q, i) => (q.x = Math.min(largo - rr[i]!, Math.max(rr[i]!, q.x))));
    }
  }
  return p;
}

/** Dove sta ognuno. `di` dice di quale isola è una nota; chi non è di nessuna fa da sé. */
export function disponi(ids: string[], archi: Arco[], di: (id: string) => string | undefined, m: Misure): Mappa {
  const dentro = new Set(ids),
    capo = (id: string) => {
      const c = di(id);
      return c && c !== id && dentro.has(c) ? c : id;
    };
  const gruppi = new Map<string, string[]>();
  for (const id of ids) if (capo(id) === id) gruppi.set(id, []);
  for (const id of ids) if (capo(id) !== id) gruppi.get(capo(id))?.push(id);
  const isole = [...gruppi].sort((a, b) => b[1].length - a[1].length),
    piante = isole.map(([, x]) => pianta(x.length, m)),
    quale = new Map(isole.flatMap(([c, x], i) => [c, ...x].map((id) => [id, i] as const)));
  const pesi = new Map<string, number>();
  for (const { a, b } of archi) {
    const i = quale.get(a),
      j = quale.get(b);
    if (i === undefined || j === undefined || i === j) continue;
    const k = `${Math.min(i, j)} ${Math.max(i, j)}`;
    pesi.set(k, (pesi.get(k) ?? 0) + 1);
  }
  const centri = spargi(
    piante.map((x) => x.r),
    [...pesi].map(([k, peso]) => {
      const [i, j] = k.split(" ").map(Number);
      return [i!, j!, peso];
    }),
    m.w,
  );
  const posti = new Map<string, Punto>();
  isole.forEach(([c], i) => {
    const q = piante[i]!.centro;
    posti.set(c, { x: centri[i]!.x + q.x, y: centri[i]!.y + q.y });
  });
  // I membri si voltano verso chi conoscono fuori: le linee restano corte, e non attraversano l'isola.
  isole.forEach(([, membri], i) => {
    const { x: cx, y: cy } = centri[i]!,
      liberi = [...piante[i]!.membri];
    const verso = (id: string) => {
      const altri = archi.flatMap(({ a, b }) => {
        const o = a === id ? b : b === id ? a : null,
          j = o === null ? undefined : quale.get(o);
        return j === undefined || j === i ? [] : [posti.get(o!) ?? centri[j]!];
      });
      return altri.length
        ? { x: altri.reduce((s, q) => s + q.x, 0) / altri.length, y: altri.reduce((s, q) => s + q.y, 0) / altri.length }
        : null;
    };
    const voluti = membri.map((id) => ({ id, t: verso(id) }));
    for (const { id, t } of [...voluti.filter((v) => v.t), ...voluti.filter((v) => !v.t)]) {
      let k = 0;
      if (t) {
        const dista = (q: Punto) => Math.hypot(cx + q.x - t.x, cy + q.y - t.y);
        liberi.forEach((q, j) => dista(q) < dista(liberi[k]!) && (k = j));
      }
      const [q] = liberi.splice(k, 1);
      posti.set(id, { x: cx + q!.x, y: cy + q!.y });
    }
  });
  // Il foglio è alto quanto serve, e comincia da zero.
  const alto = centri.length ? Math.max(...centri.map((q, i) => q.y + piante[i]!.r)) : 0,
    sinistra = centri.length ? Math.min(...centri.map((q, i) => q.x - piante[i]!.r)) : 0,
    destra = centri.length ? Math.max(...centri.map((q, i) => q.x + piante[i]!.r)) : 0,
    w = Math.max(m.w, destra - sinistra),
    sposta = (w - (destra - sinistra)) / 2 - sinistra,
    su = centri.length ? Math.min(...centri.map((q, i) => q.y - piante[i]!.r)) : 0;
  for (const q of posti.values()) {
    q.x += sposta;
    q.y -= su;
  }
  return {
    posti,
    isole: isole.map(([id, x], i) => ({
      id,
      x: centri[i]!.x + sposta,
      y: centri[i]!.y - su,
      r: piante[i]!.r,
      quanti: x.length,
    })),
    w,
    h: alto - su,
  };
}

export type Curva = { d: string; x: number; y: number; lunga: number };
/** Una linea fra due nodi che, se può, gira intorno agli altri. `x` e `y` sono il suo mezzo. */
export function curva(a: Punto, b: Punto, altri: Punto[], raggio: number): Curva {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    in_ = (t: number, k: number): Punto => {
      const cx = (a.x + b.x) / 2 - dy * k,
        cy = (a.y + b.y) / 2 + dx * k,
        u = 1 - t;
      return { x: u * u * a.x + 2 * u * t * cx + t * t * b.x, y: u * u * a.y + 2 * u * t * cy + t * t * b.y };
    };
  let scelta = 0.1,
    costo = Infinity;
  for (const k of [0.1, -0.1, 0.22, -0.22, 0.36, -0.36, 0.5, -0.5]) {
    let c = Math.abs(k) * 2;
    for (let t = 0.1; t < 0.95; t += 0.1) {
      const q = in_(t, k);
      for (const o of altri) if (Math.hypot(q.x - o.x, q.y - o.y - 4) < raggio + 10) c += 1;
    }
    if (c < costo - 0.001) [scelta, costo] = [k, c];
  }
  const m = in_(0.5, scelta),
    n = (v: number) => Math.round(v * 10) / 10;
  return {
    d: `M${n(a.x)} ${n(a.y)}Q${n((a.x + b.x) / 2 - dy * scelta)} ${n((a.y + b.y) / 2 + dx * scelta)} ${n(b.x)} ${n(b.y)}`,
    x: n(m.x),
    y: n(m.y),
    lunga: Math.hypot(dx, dy),
  };
}
