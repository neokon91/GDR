// TRAMA: da una scena a un'altra ci si arriva con un indizio, o per una via. Qui si vede dove il gruppo può fermarsi.
/** Una scena, o una missione che non ne ha di scritte. */
export type Nodo = {
  id: string;
  /** Le note che la scena nomina, o in cui la missione si svolge. */
  tappe: string[];
  /** Gli indizi che si trovano lì perché la scena li nomina. */
  indizi: string[];
  fatta: boolean;
  /** Succede comunque: nessuno deve scoprirla. */
  libera: boolean;
};
export type Filo = { id: string; trovato: string[]; porta: string[]; svelato: boolean };
/** Senza `filo` è un collegamento tra due luoghi. */
export type Passo = { a: string; b: string; filo: string };
export type Trama = {
  passi: Passo[];
  /** A quanti passaggi dall'inizio sta ogni scena: le sue colonne. */
  colonne: string[][];
  /** Non ci porta niente. */
  isolate: string[];
  /** Ci si arriva solo da scene che nessuno raggiunge. */
  lontane: string[];
  /** Un indizio solo: se lo mancano, la perdono. */
  fragili: string[];
  /** Porta a una scena, ma non è detto dove si trova. */
  sospesi: string[];
};

/** In fondo, o prima del nome dell'avventura da cui viene la scena. */
const LIBERA = /\s*\(succede comunque\)(?=\s*(?:\(\[\[[^\]]*\]\]\)\s*)?$)/i;
/** «L'assalto alla locanda (succede comunque)»: si legge anche nella nota, e si può scrivere a mano. */
export const eLibera = (t: string): boolean => LIBERA.test(t);
export const senzaNota = (t: string): string => t.replace(LIBERA, "");
export const conNota = (t: string, si: boolean): string => senzaNota(t) + (si ? " (succede comunque)" : "");

/** «Il banco del mercante (indizio: [[Una ricevuta]])»: dice che si trova proprio in quella scena. */
export const conIndizio = (t: string, link: string): string =>
  conNota(`${senzaNota(t)} (indizio: ${link})`, eLibera(t));
export const senzaIndizi = (t: string): string => t.replace(/\s*\(indizio: \[\[[^\]]+\]\]\)/gi, "");

/** La scena di un'avventura come la scrive la scaletta di una sessione: in fondo dice da dove viene. Che succeda
 *  comunque riguarda lo schema, non chi gioca. */
export const inScaletta = (nota: string, t: string): string => {
  const scena = senzaNota(t);
  return scena.includes(`[[${nota}`) ? scena : `${scena} ([[${nota}]])`;
};
/** Un indizio aggiunto dopo non ne fa un'altra scena. */
export const stessaScena = (a: string, b: string): boolean => {
  const nuda = (t: string) =>
    senzaIndizi(t)
      .replace(/\s*\(succede comunque\)/i, "")
      .trim();
  return nuda(a) === nuda(b);
};

export function trama(nodi: Nodo[], fili: Filo[], vie: [string, string][]): Trama {
  const passi: Passo[] = [],
    sospesi: string[] = [],
    comune = (a: string[], b: string[]) => a.some((x) => b.includes(x));
  for (const f of fili) {
    // Dove una scena lo nomina, si trova lì; se no, nella prima che si svolge in quel posto.
    const da = nodi.find((n) => n.indizi.includes(f.id)) ?? nodi.find((n) => comune(n.tappe, f.trovato)),
      a = nodi.filter((n) => n !== da && comune(n.tappe, f.porta));
    if (!a.length) continue;
    if (!da) sospesi.push(f.id);
    else for (const n of a) passi.push({ a: da.id, b: n.id, filo: f.id });
  }
  for (const [x, y] of vie)
    for (const a of nodi)
      for (const b of nodi)
        if (a !== b && a.tappe.includes(x) && b.tappe.includes(y) && !b.tappe.includes(x) && !a.tappe.includes(y))
          if (!passi.some((q) => q.a === a.id && q.b === b.id && !q.filo)) passi.push({ a: a.id, b: b.id, filo: "" });

  // La prima scena è l'inizio; le altre si raggiungono da lì, o accadono da sole.
  const passo = new Map<string, number>();
  const coda = nodi.filter((n, i) => i === 0 || n.libera).map((n) => n.id);
  for (const id of coda) passo.set(id, 0);
  while (coda.length) {
    const id = coda.shift()!;
    for (const q of passi)
      if (q.a === id && !passo.has(q.b)) {
        passo.set(q.b, passo.get(id)! + 1);
        coda.push(q.b);
      }
  }
  const isolate: string[] = [],
    lontane: string[] = [],
    fragili: string[] = [];
  let prima = 0;
  for (const [i, n] of nodi.entries()) {
    const entra = passi.filter((q) => q.b === n.id),
      raggiunta = passo.has(n.id);
    // Chi accade da sé sta dopo la scena che lo precede nell'elenco, e così chi non si raggiunge.
    if (!raggiunta || (n.libera && i > 0)) passo.set(n.id, prima + 1);
    prima = passo.get(n.id)!;
    if (i === 0 || n.libera || n.fatta) continue;
    if (!entra.length) isolate.push(n.id);
    else if (!raggiunta) lontane.push(n.id);
    else if (entra.length === 1 && entra[0]!.filo) fragili.push(n.id);
  }
  const colonne: string[][] = [];
  for (const k of [...new Set(passo.values())].sort((a, b) => a - b))
    colonne.push(nodi.filter((n) => passo.get(n.id) === k).map((n) => n.id));
  // In ogni colonna, all'altezza di chi ci porta: le linee si incrociano meno.
  for (let i = 1; i < colonne.length; i++) {
    const su = colonne[i - 1]!,
      altezza = (id: string) => {
        const y = passi.filter((q) => q.b === id && su.includes(q.a)).map((q) => su.indexOf(q.a));
        return y.length ? y.reduce((s, x) => s + x, 0) / y.length : su.length;
      };
    colonne[i] = colonne[i]!.map((id, k) => ({ id, k, y: altezza(id) }))
      .sort((a, b) => a.y - b.y || a.k - b.k)
      .map((x) => x.id);
  }
  return { passi, colonne, isolate, lontane, fragili, sospesi };
}
