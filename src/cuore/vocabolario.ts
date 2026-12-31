/** @file Vocaboli delle lingue del mondo e loro individuazione in un testo. */
export type Vocabolario = Map<string, string>;

/** Formato: `seth = mare`. */
export function leggiVocabolo(t: string): [string, string] | null {
  const m = /^\s*([^=:]+?)\s*[=:]\s*(.+?)\s*$/.exec(t);
  return m ? [m[1]!, m[2]!] : null;
}
/** Vocaboli di tutte le lingue. Una parola presente in più lingue riporta tutti i significati. */
export function vocabolario(lingue: { nome: string; parole: string[] }[]): Vocabolario {
  const out: Vocabolario = new Map();
  for (const { nome, parole } of lingue)
    for (const x of parole) {
      const v = leggiVocabolo(x);
      // Esclude le parole di una sola lettera.
      if (!v || v[0].length < 2) continue;
      const k = v[0].toLowerCase(),
        detto = `${v[1]} (${nome})`;
      out.set(k, out.has(k) ? `${out.get(k)}; ${detto}` : detto);
    }
  return out;
}
/** Espressione di ricerca, con priorità alle locuzioni più lunghe. */
const cerca = (v: Vocabolario): RegExp | null =>
  v.size
    ? new RegExp(
        `(^|[^\\p{L}\\p{N}])(${[...v.keys()]
          .sort((a, b) => b.length - a.length)
          .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
          .join("|")})(?![\\p{L}\\p{N}])`,
        "giu",
      )
    : null;
export type Trovato = { da: number; a: number; senso: string };
export function trova(t: string, v: Vocabolario): Trovato[] {
  const r = cerca(v);
  if (!r) return [];
  return [...t.matchAll(r)].map((m) => {
    const da = m.index + m[1]!.length;
    return { da, a: da + m[2]!.length, senso: v.get(m[2]!.toLowerCase())! };
  });
}
