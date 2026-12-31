/** @file Analisi e calcolo delle formule di dado: `2d6+3`, `4d6kh3`, `2d20kl1`, `5d6s6` e loro somme. */
export type Dado = { facce: number; valore: number; tenuto: boolean };
export type Tiro = { formula: string; totale: number; dadi: Dado[]; bonus: number };

const TERMINE = /([+-]?)(?:(\d{0,3})d(\d{1,4}|%)(?:(kh|kl|s)(\d{1,4}))?|(\d{1,6}))/gy;

/** Tira una formula; null se non è una formula di dadi. `caso` dà numeri in [0, 1). */
export function tira(formula: string, caso: () => number = Math.random): Tiro | null {
  if (/[\dd]\s+[\dd]/i.test(formula)) return null; // «2d6 3» non è «2d63»
  const f = formula
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[\u2212\u2013]/g, "-");
  const dadi: Dado[] = [];
  let bonus = 0,
    totale = 0,
    fino = 0;
  TERMINE.lastIndex = 0;
  for (let m = TERMINE.exec(f); m; m = TERMINE.exec(f)) {
    if (m.index > 0 && !m[1]) return null; // «2d63d4»: due termini senza segno
    fino = TERMINE.lastIndex;
    const segno = m[1] === "-" ? -1 : 1;
    if (m[6] !== undefined) {
      bonus += segno * Number(m[6]);
      continue;
    }
    const n = m[2] ? Number(m[2]) : 1,
      facce = m[3] === "%" ? 100 : Number(m[3]);
    if (n < 1 || n > 100 || facce < 2) return null;
    const gruppo: Dado[] = Array.from({ length: n }, () => ({
      facce,
      valore: 1 + Math.floor(caso() * facce),
      tenuto: true,
    }));
    // Quelli che riescono si contano, invece di sommarli.
    if (m[4] === "s") for (const d of gruppo) d.tenuto = d.valore >= Number(m[5]);
    else if (m[4]) {
      const tieni = Math.min(n, Number(m[5]));
      const ordine = [...gruppo].sort((a, b) => (m[4] === "kh" ? b.valore - a.valore : a.valore - b.valore));
      ordine.slice(tieni).forEach((d) => {
        d.tenuto = false;
      });
    }
    for (const d of gruppo) if (d.tenuto) totale += segno * (m[4] === "s" ? 1 : d.valore);
    dadi.push(...gruppo);
    if (fino === f.length) break;
  }
  if (fino !== f.length || !dadi.length) return null;
  return { formula: formula.trim(), totale: totale + bonus, dadi, bonus };
}

/** Se un tiro riesce, da una condizione come `<= 12`; null se non è una condizione. */
export function riesce(totale: number, condizione: string | null | undefined): boolean | null {
  const m = /^(<=|>=|<|>|=)\s*(-?\d+)$/.exec((condizione ?? "").trim());
  if (!m) return null;
  const n = Number(m[2]);
  return m[1] === "<="
    ? totale <= n
    : m[1] === ">="
      ? totale >= n
      : m[1] === "<"
        ? totale < n
        : m[1] === ">"
          ? totale > n
          : totale === n;
}

/** Se la formula conta i successi invece di sommare i dadi. */
export const conta = (formula: string): boolean => /d[\d%]+s\d/i.test(formula);

export const racconta = (t: Tiro): string =>
  t.dadi.map((d) => (d.tenuto ? String(d.valore) : `(${d.valore})`)).join(" + ") +
  (t.bonus ? ` ${t.bonus > 0 ? "+" : "-"} ${Math.abs(t.bonus)}` : "");

/**
 * Lo stesso tiro con un aiuto o un ostacolo: dadi in più se si contano i successi, un valore più alto se bisogna starci sotto,
 * altrimenti un numero in più sul totale.
 */
export function aggiusta(formula: string, condizione: string, n: number): { formula: string; condizione: string } {
  if (!n) return { formula, condizione };
  if (conta(formula))
    return { formula: formula.replace(/^\d+/, (x) => String(Math.max(1, Math.min(100, Number(x) + n)))), condizione };
  if (/^<=?/.test(condizione))
    return { formula, condizione: condizione.replace(/-?\d+$/, (x) => String(Number(x) + n)) };
  return { formula: `${formula}${n > 0 ? "+" : ""}${n}`, condizione };
}
