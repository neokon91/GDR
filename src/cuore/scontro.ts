// SCONTRO: turni, punti e condizioni, senza un regolamento. Puro: dati dentro, dati fuori.
import { lista, numero, oggetto, testo, type Dati } from "./valori";

export type Combattente = {
  id: string;
  nome: string;
  nota: string;
  voce: string;
  gruppo: boolean;
  iniziativa?: number;
  punti?: number;
  massimo?: number;
  stati: string[];
  fuori: boolean;
  i: number;
};

export function combattenti(d: Dati): Combattente[] {
  return lista(d.combattenti).map((x, i) => {
    const c = oggetto(x);
    return {
      id: testo(c.id) || `c${i}`,
      nome: testo(c.nome) || "Senza nome",
      nota: testo(c.nota),
      voce: testo(c.voce),
      gruppo: c.gruppo === true,
      iniziativa: numero(c.iniziativa),
      punti: numero(c.punti),
      massimo: numero(c.massimo),
      stati: lista(c.stati).map(testo).filter(Boolean),
      fuori: c.fuori === true,
      i,
    };
  });
}

/** L'ordine dei turni: iniziativa più alta prima; a pari merito, o senza iniziativa, prima il gruppo. */
export function ordine(cc: Combattente[]): Combattente[] {
  return [...cc]
    .sort(
      (a, b) =>
        (b.iniziativa ?? -Infinity) - (a.iniziativa ?? -Infinity) || Number(b.gruppo) - Number(a.gruppo) || a.i - b.i,
    )
    .sort((a, b) => Number(a.iniziativa === undefined) - Number(b.iniziativa === undefined));
}

/** Il turno dopo (o prima), saltando chi è fuori. Null se non c'è nessuno in piedi. */
export function passa(
  cc: Combattente[],
  turno: string,
  round: number,
  verso: 1 | -1 = 1,
): { turno: string; round: number } | null {
  const o = ordine(cc);
  if (!o.some((c) => !c.fuori)) return null;
  let i = o.findIndex((c) => c.id === turno),
    r = Math.max(1, round || 1);
  if (i < 0) return { turno: o.find((c) => !c.fuori)!.id, round: r };
  do {
    i += verso;
    if (i >= o.length) {
      i = 0;
      r++;
    } else if (i < 0) {
      if (r <= 1) return { turno, round: 1 };
      i = o.length - 1;
      r--;
    }
  } while (o[i]!.fuori);
  return { turno: o[i]!.id, round: r };
}

/** `-5` toglie, `+3` ridà, `12` imposta. Non scende sotto zero; ridare non supera il massimo. Null se non si capisce. */
export function nuoviPunti(ora: number | undefined, massimo: number | undefined, scritto: string): number | null {
  const m = /^([+\-\u2212]?)\s*(\d{1,6})$/.exec(scritto.trim());
  if (!m) return null;
  const n = Number(m[2]);
  if (!m[1]) return n;
  const base = ora ?? massimo ?? 0;
  if (m[1] !== "+") return Math.max(0, base - n);
  return massimo === undefined ? base + n : Math.max(base, Math.min(massimo, base + n));
}

/** «Goblin x3» -> tre nomi; i numeri continuano da quelli già in campo. */
export function nomi(scritto: string, gia: string[]): string[] {
  const m = /^(.*?)\s*[x×*]\s*(\d{1,2})$/i.exec(scritto.trim()),
    nome = (m?.[1] ?? scritto).trim(),
    quanti = Math.min(30, Math.max(1, Number(m?.[2] ?? 1)));
  if (!nome) return [];
  const usati = new Set(gia);
  if (quanti === 1 && !usati.has(nome)) return [nome];
  const out: string[] = [];
  for (let n = 1; out.length < quanti; n++) if (!usati.has(`${nome} ${n}`)) out.push(`${nome} ${n}`);
  return out;
}
export const nuovoId = (gia: string[]): string => {
  let n = gia.length + 1;
  while (gia.includes(`c${n}`)) n++;
  return `c${n}`;
};
