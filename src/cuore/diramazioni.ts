// DIRAMAZIONI: da una missione se ne aprono altre, secondo com'è andata. Qui si calcola quali sono aperte, quali non più
// raggiungibili, e dove si disegnano. Vale lo stato scritto nelle missioni: niente si apre da solo.
export type Esito = "riesce" | "fallisce" | "comunque";
export type Ramo = { a: string; b: string; esito: Esito };
/** Che cosa ne è di una missione: `attende` una di prima, è `aperta`, è `chiusa`, o è `persa` perché è andata altrimenti. */
export type Sorte = "aperta" | "attende" | "persa" | "chiusa";

/** La stessa missione scritta sotto tutti e due gli esiti si apre comunque. */
export function unisciRami(rami: Ramo[]): Ramo[] {
  const per = new Map<string, Ramo>();
  for (const r of rami) {
    if (r.a === r.b) continue;
    const k = `${r.a}\n${r.b}`,
      gia = per.get(k);
    per.set(k, gia && gia.esito !== r.esito ? { ...r, esito: "comunque" } : r);
  }
  return [...per.values()];
}

/** Tutte quelle che si toccano, partendo da alcune. */
export function legate(da: string[], rami: Ramo[]): Set<string> {
  const out = new Set(da),
    coda = [...da];
  for (let x = coda.pop(); x !== undefined; x = coda.pop())
    for (const { a, b } of rami)
      for (const [p, q] of [
        [a, b],
        [b, a],
      ] as const)
        if (p === x && !out.has(q)) {
          out.add(q);
          coda.push(q);
        }
  return out;
}

/** `stato`: quello scritto nella missione, `done` o `failed` se è chiusa. */
export function sorti(ids: Iterable<string>, rami: Ramo[], stato: (id: string) => string): Map<string, Sorte> {
  const out = new Map<string, Sorte>();
  const di = (id: string, via: Set<string>): Sorte => {
    const gia = out.get(id);
    if (gia) return gia;
    const s = stato(id);
    let sorte: Sorte = "aperta";
    if (s === "done" || s === "failed") sorte = "chiusa";
    // Chi l'ha già accettata la gioca, qualunque cosa dica lo schema.
    else if (s !== "active") {
      const prima = rami.filter((r) => r.b === id && !via.has(r.a));
      if (prima.length) {
        const vie = prima.map((r): Sorte => {
          const suo = stato(r.a);
          if (suo === "done") return r.esito === "fallisce" ? "persa" : "aperta";
          if (suo === "failed") return r.esito === "riesce" ? "persa" : "aperta";
          return di(r.a, new Set([...via, id])) === "persa" ? "persa" : "attende";
        });
        sorte = vie.includes("aperta") ? "aperta" : vie.includes("attende") ? "attende" : "persa";
      }
    }
    if (!via.size) out.set(id, sorte);
    return sorte;
  };
  for (const id of ids) di(id, new Set());
  return out;
}

/** Le righe dello schema: ognuna sotto tutte quelle da cui si apre, e in ordine perché le linee si incrocino poco. */
export function righeDi(ids: string[], rami: Ramo[]): string[][] {
  const dentro = new Set(ids),
    veri = rami.filter((r) => dentro.has(r.a) && dentro.has(r.b)),
    livello = new Map(ids.map((id) => [id, 0]));
  // Tante passate quante sono le missioni: un giro in tondo si ferma lì, senza scendere per sempre.
  const su = new Set<string>();
  const giu = (id: string, n: number) => {
    if (su.has(id)) return;
    if (n > livello.get(id)!) livello.set(id, n);
    su.add(id);
    for (const r of veri) if (r.a === id && livello.get(r.b)! <= livello.get(id)!) giu(r.b, livello.get(id)! + 1);
    su.delete(id);
  };
  for (const id of ids) giu(id, livello.get(id)!);
  const righe: string[][] = [];
  for (const id of ids) (righe[livello.get(id)!] ??= []).push(id);
  const piene = righe.filter((r) => r?.length);
  for (let giro = 0; giro < 6; giro++)
    for (const verso of [1, -1]) {
      const dove = new Map(piene.flatMap((r) => r.map((id, i) => [id, i / Math.max(1, r.length - 1)] as const)));
      for (const r of verso > 0 ? piene : [...piene].reverse()) {
        const peso = new Map(
          r.map((id) => {
            const vicini = veri.flatMap((x) => (verso > 0 ? (x.b === id ? [x] : []) : x.a === id ? [x] : []));
            // A parità, chi si apre riuscendo sta a sinistra di chi si apre fallendo.
            const m = vicini.length
              ? vicini.reduce(
                  (s, x) =>
                    s +
                    dove.get(verso > 0 ? x.a : x.b)! +
                    (verso > 0 ? { riesce: -0.01, comunque: 0, fallisce: 0.01 }[x.esito] : 0),
                  0,
                ) / vicini.length
              : dove.get(id)!;
            return [id, m];
          }),
        );
        r.sort((a, b) => peso.get(a)! - peso.get(b)!);
      }
    }
  return piene;
}
