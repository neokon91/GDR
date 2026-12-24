// TABELLE CASUALI: una voce per riga. `3x testo` pesa tre; `{1d4}` si tira dentro la voce;
// una voce che è solo `[[Altra tabella]]` tira su quella; `{personaggio}` pesca dal mondo, vicino al gruppo.
import { tira } from "./dadi";

/** `riga` e `scritta`: dove sta nel blocco, e com'è scritta lì. */
export type RigaTabella = { testo: string; peso: number; da: number; a: number; riga: number; scritta: string };
export function leggiTabella(corpo: string): RigaTabella[] {
  let n = 0;
  return corpo.split(/\r?\n/).flatMap((r, riga) => {
    const s = r.replace(/^\s*[-*]\s+/, "").trim();
    if (!s || s.startsWith("#")) return [];
    const m = /^(\d{1,3})\s*[x×|]\s*(.+)$/i.exec(s),
      peso = Math.max(1, Number(m?.[1] ?? 1)),
      da = n + 1;
    n += peso;
    return [{ testo: m?.[2] ?? s, peso, da, a: n, riga, scritta: s }];
  });
}
export type EsitoTabella = { numero: number; totale: number; testo: string; catena: string[] };

/** Tira su una tabella. `altra` dà il corpo di una tabella citata; una catena che gira su sé stessa si ferma. */
export function tiraTabella(
  corpo: string,
  altra: (nome: string) => string | null,
  caso: () => number = Math.random,
  visti: string[] = [],
  dal: (chiave: string) => string = () => "",
): EsitoTabella | null {
  const righe = leggiTabella(corpo),
    totale = righe.at(-1)?.a ?? 0;
  if (!totale) return null;
  const numero = 1 + Math.floor(caso() * totale),
    r = righe.find((x) => numero <= x.a)!;
  const link = /^\[\[([^\]|#]+)(?:[^\]]*)\]\]$/.exec(r.testo)?.[1]?.trim();
  if (link && !visti.includes(link) && visti.length < 5) {
    const c = altra(link),
      e = c === null ? null : tiraTabella(c, altra, caso, [...visti, link], dal);
    if (e) return { numero, totale, testo: e.testo, catena: [link, ...e.catena] };
  }
  return {
    numero,
    totale,
    testo: r.testo.replace(/\{([^{}]+)\}/g, (t, f: string) =>
      String(tira(f, caso)?.totale ?? (dal(f.trim().toLowerCase()) || t)),
    ),
    catena: [],
  };
}
