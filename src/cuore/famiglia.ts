// FAMIGLIA: chi viene prima, chi sta accanto e chi viene dopo, letto da «Genitore di», «Ama» e «Parente di».

type Parentela<T> = {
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
    compagni: nuovi([...di.amati(chi), ...figli.flatMap((x) => di.genitori(x))]),
    fratelli: nuovi(genitori.flatMap((x) => di.figli(x))),
    nonni: nuovi(genitori.flatMap((x) => di.genitori(x))),
    nipoti: nuovi(figli.flatMap((x) => di.figli(x))),
  };
}

// --- Il disegno ---
export type Carta<T> = { chi: T; x: number; y: number };
/** `coppia` unisce due carte alla stessa altezza; `discende` va da un genitore, o dal mezzo di una coppia, a un figlio. */
export type Filo = { che: "coppia" | "discende"; d: string };
export type Misura = { larga: number; alta: number; aria: number; salto: number };

/** L'albero steso: una riga per generazione, i figli sotto i loro genitori, le coppie vicine. */
export function stendi<T>(chi: T, a: Albero<T>, genitori: (x: T) => T[], m: Misura) {
  const righe = [a.nonni, a.genitori, [...a.fratelli, chi, ...a.compagni], a.figli, a.nipoti].filter((r) => r.length),
    passo = m.larga + m.aria,
    x = new Map<T, number>(),
    riga = new Map<T, number>();
  righe.forEach((r, i) => r.forEach((q, j) => (x.set(q, (j - (r.length - 1) / 2) * passo), riga.set(q, i))));
  const suoi = new Map(righe.flat().map((q) => [q, genitori(q).filter((g) => riga.get(g) === riga.get(q)! - 1)])),
    media = (qq: T[]) => qq.reduce((s, q) => s + x.get(q)!, 0) / qq.length;
  const figliDi = (g: T) => [...suoi].flatMap(([q, gg]) => (gg.includes(g) ? [q] : []));
  // Ognuno tende al mezzo di chi gli sta sopra e sotto; poi la riga si riallarga senza cambiare l'ordine trovato.
  const assesta = (r: T[]) => {
    const vuole = new Map(
      r.map((q) => {
        const vicini = [...suoi.get(q)!, ...figliDi(q)];
        // Chi non ha nessuno sopra né sotto resta accanto a chi era.
        return [q, vicini.length ? media(vicini) : q !== chi && a.compagni.includes(q) ? x.get(chi)! + 1 : x.get(q)!];
      }),
    );
    r.sort((p, q) => vuole.get(p)! - vuole.get(q)!);
    // I compagni stanno sempre subito accanto.
    if (r.includes(chi)) {
      const loro = r.filter((q) => a.compagni.includes(q)),
        altri = r.filter((q) => !a.compagni.includes(q)),
        i = altri.indexOf(chi);
      r.splice(0, r.length, ...altri.slice(0, i + 1), ...loro, ...altri.slice(i + 1));
    }
    const xs: number[] = [];
    r.forEach((q, i) => xs.push(i ? Math.max(vuole.get(q)!, xs[i - 1]! + passo) : vuole.get(q)!));
    // Lo scarto che si è accumulato a destra si divide.
    const scarto = r.reduce((s, q, i) => s + xs[i]! - vuole.get(q)!, 0) / r.length;
    r.forEach((q, i) => x.set(q, xs[i]! - scarto));
  };
  for (let giro = 0; giro < 12; giro++) {
    for (const r of righe) assesta(r);
    for (const r of [...righe].reverse()) assesta(r);
  }
  const min = Math.min(...x.values()),
    alto = (i: number) => i * (m.alta + m.salto),
    n = (v: number) => Math.round(v * 10) / 10;
  for (const [q, v] of x) x.set(q, n(v - min));
  const mezzo = (q: T) => x.get(q)! + m.larga / 2,
    fili: Filo[] = [],
    coppie = new Map<string, { gg: T[]; ff: T[] }>(),
    ordine = [...riga.keys()];
  for (const [q, gg] of suoi) {
    if (!gg.length) continue;
    const due = [...gg].sort((p, r) => x.get(p)! - x.get(r)!).slice(0, 2),
      k = due.map((g) => ordine.indexOf(g)).join("+");
    coppie.set(k, { gg: due, ff: [...(coppie.get(k)?.ff ?? []), q] });
  }
  for (const c of a.compagni) {
    const due = [chi, c].sort((p, r) => x.get(p)! - x.get(r)!),
      k = due.map((g) => ordine.indexOf(g)).join("+");
    if (!coppie.has(k)) coppie.set(k, { gg: due, ff: [] });
  }
  const perRiga = new Map<number, number>();
  for (const { gg, ff } of coppie.values()) {
    const i = riga.get(gg[0]!)!,
      volta = perRiga.get(i) ?? 0,
      meta = alto(i) + m.alta * 0.36,
      da = gg.length > 1 ? (mezzo(gg[0]!) + mezzo(gg[1]!)) / 2 : mezzo(gg[0]!);
    if (gg.length > 1) fili.push({ che: "coppia", d: `M${n(mezzo(gg[0]!))} ${n(meta)}H${n(mezzo(gg[1]!))}` });
    if (!ff.length) continue;
    // Due famiglie nella stessa riga scendono ad altezze diverse, o le loro linee si confondono.
    perRiga.set(i, volta + 1);
    const giu = alto(i) + m.alta + m.salto * (0.5 + ((volta % 3) - (coppie.size > 1 ? 0.5 : 0)) * 0.22),
      parte = gg.length > 1 ? meta : alto(i) + m.alta;
    for (const f of ff) {
      const a_ = mezzo(f),
        su = alto(i + 1),
        r = Math.min(10, Math.abs(a_ - da) / 2),
        v = Math.sign(a_ - da);
      fili.push({
        che: "discende",
        d:
          Math.abs(a_ - da) < 4
            ? `M${n(da)} ${n(parte)}V${n(su)}`
            : `M${n(da)} ${n(parte)}V${n(giu - r)}Q${n(da)} ${n(giu)} ${n(da + r * v)} ${n(giu)}H${n(a_ - r * v)}Q${n(a_)} ${n(giu)} ${n(a_)} ${n(giu + r)}V${n(su)}`,
      });
    }
  }
  return {
    carte: righe.flat().map((q): Carta<T> => ({ chi: q, x: x.get(q)!, y: alto(riga.get(q)!) })),
    fili,
    w: Math.max(...x.values()) + m.larga,
    h: alto(righe.length - 1) + m.alta,
  };
}
