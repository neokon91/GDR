// GRADI: quanto bene riesce un tiro. Ogni gioco ha i suoi: fasce del totale, metà e un quinto del valore, numero di successi,
// distanza dalla difficoltà. Li scrive il modulo, sotto `gradi`; qui si leggono e si confrontano coi dadi usciti.
import type { Tiro } from "./dadi";
import { lista, numero, oggetto, testo, type Dati } from "./valori";

type Clausola = { cosa: "totale" | "dado" | "valore"; segno: string; valore: boolean; diviso: number; numero: number };
/** Le clausole valgono tutte insieme; nessuna vuol dire «in ogni altro caso». */
export type Grado = { nome: string; se: Clausola[] };
export type Gradi = {
  righe: Grado[];
  /** Critico e disastro a tanti punti dalla difficoltà, che il plugin non sa: si dice fino a quale si riesce. */
  margine: number | null;
};
export const SENZA_GRADI: Gradi = { righe: [], margine: null };

const CLAUSOLA = /^(?:(dado|valore)\s*)?(<=|>=|<|>|=)\s*(?:(valore)(?:\s*\/\s*(\d+))?|(-?\d+))$/;
/** `<= valore/5`, `dado = 20`, `>= 96 e valore < 50`; null se non si capisce. */
export function leggiCondizione(t: string): Clausola[] | null {
  if (!t.trim()) return [];
  const out: Clausola[] = [];
  for (const pezzo of t.split(/\s+e\s+/)) {
    const m = CLAUSOLA.exec(pezzo.trim());
    if (!m || m[4] === "0") return null;
    out.push({
      cosa: (m[1] as "dado" | "valore" | undefined) ?? "totale",
      segno: m[2]!,
      valore: !!m[3],
      diviso: Number(m[4] ?? 1),
      numero: Number(m[5] ?? 0),
    });
  }
  return out;
}
export function leggiGradi(v: unknown, file: string, guai: string[]): Gradi {
  const g: Dati = Array.isArray(v) ? { righe: v } : oggetto(v),
    margine = numero(g.margine) ?? null;
  if (g.margine !== undefined && !(margine && margine > 0))
    guai.push(`${file}, gradi: il margine è un numero, come 10`);
  return {
    margine: margine && margine > 0 ? margine : null,
    righe: lista(g.righe)
      .map(oggetto)
      .flatMap((r) => {
        const nome = testo(r.nome),
          se = leggiCondizione(testo(r.se));
        if (nome && se) return [{ nome, se }];
        guai.push(
          nome
            ? `${file}, gradi: condizione non valida «${testo(r.se)}» in «${nome}». Per esempio: «>= 10», «<= valore/2», «dado = 20»`
            : `${file}, gradi: a una riga manca il nome`,
        );
        return [];
      }),
  };
}

const confronta = (a: number, segno: string, b: number) =>
  segno === "<=" ? a <= b : segno === ">=" ? a >= b : segno === "<" ? a < b : segno === ">" ? a > b : a === b;

/** Il primo grado che torna. `valore` è quello sotto cui bisognava stare, se il tiro ne ha uno. */
export function grado(t: Tiro, gradi: Gradi, valore: number | null): string {
  if (gradi.margine) return controDifficolta(t, gradi.margine);
  const dado = t.dadi.length === 1 ? t.dadi[0]!.valore : null;
  const vale = (c: Clausola): boolean => {
    const a = c.cosa === "totale" ? t.totale : c.cosa === "dado" ? dado : valore,
      b = c.valore ? valore : c.numero;
    return a !== null && b !== null && confronta(a, c.segno, Math.floor(b / c.diviso));
  };
  return gradi.righe.find((g) => g.se.every(vale))?.nome ?? "";
}
/** Un 20 sul dado migliora di un grado, un 1 lo peggiora: contro una difficoltà che si conosce solo al tavolo. */
function controDifficolta(t: Tiro, m: number): string {
  const n = t.totale,
    d20 = t.dadi.length === 1 && t.dadi[0]!.facce === 20 ? t.dadi[0]!.valore : 0;
  if (d20 === 20) return `critico fino a CD ${n}, riesce fino a ${n + m - 1}, mai un disastro`;
  if (d20 === 1) return `riesce solo fino a CD ${n - m}, disastro oltre ${n}`;
  return `critico fino a CD ${n - m}, riesce fino a ${n}, disastro da ${n + m}`;
}
