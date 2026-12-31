/** @file Analisi dei collegamenti tra le scene e individuazione di quelle irraggiungibili. */
/** Scena, o missione priva di scene. */
export type Nodo = {
  id: string;
  /** Note citate dalla scena o luoghi in cui si svolge la missione. */
  tappe: string[];
  /** Indizi citati dalla scena. */
  indizi: string[];
  fatta: boolean;
  /** Evento indipendente dalle azioni del gruppo. */
  libera: boolean;
};
export type Filo = { id: string; trovato: string[]; porta: string[]; svelato: boolean };
/** In assenza di `filo` il collegamento unisce due luoghi. */
export type Passo = { a: string; b: string; filo: string };
export type Trama = {
  passi: Passo[];
  /** Distanza di ogni scena dall'inizio, usata come colonna. */
  colonne: string[][];
  /** Scena priva di collegamenti in entrata. */
  isolate: string[];
  /** Scena raggiungibile solo da altre irraggiungibili. */
  lontane: string[];
  /** Scena con un unico indizio di accesso. */
  fragili: string[];
  /** Indizio privo di una posizione. */
  sospesi: string[];
};

/** Annotazione collocata in fondo, o prima del nome dell'avventura di origine. */
const LIBERA = /\s*\(succede comunque\)(?=\s*(?:\(\[\[[^\]]*\]\]\)\s*)?$)/i;
/** Formato nella nota: «L'assalto alla locanda (succede comunque)». */
export const eLibera = (t: string): boolean => LIBERA.test(t);
export const senzaNota = (t: string): string => t.replace(LIBERA, "");
export const conNota = (t: string, si: boolean): string => senzaNota(t) + (si ? " (succede comunque)" : "");

/** Formato nella nota: «Il banco del mercante (indizio: [[Una ricevuta]])». */
export const conIndizio = (t: string, link: string): string =>
  conNota(`${senzaNota(t)} (indizio: ${link})`, eLibera(t));
export const senzaIndizi = (t: string): string => t.replace(/\s*\(indizio: \[\[[^\]]+\]\]\)/gi, "");

/**
 * Testo della scena nella scaletta di una sessione, con l'avventura di origine. L'indicazione «succede comunque» è
 * omessa.
 */
export const inScaletta = (nota: string, t: string): string => {
  const scena = senzaNota(t);
  return scena.includes(`[[${nota}`) ? scena : `${scena} ([[${nota}]])`;
};
/** L'aggiunta di un indizio non modifica l'identità della scena. */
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
    // Posizione di un indizio: scena che lo cita o, in mancanza, prima scena ambientata nello stesso luogo.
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

  // La prima scena è l'inizio; le altre sono raggiunte dai collegamenti o avvengono in ogni caso.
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
    // Gli eventi indipendenti e le scene irraggiungibili seguono la scena precedente nell'elenco.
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
  // Ordine verticale basato sulle scene di origine, per ridurre gli incroci.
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
