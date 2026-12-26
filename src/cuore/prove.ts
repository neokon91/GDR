// PROVE LUNGHE: un inseguimento, un rituale, una fuga. Tanti successi prima di tanti fallimenti, contati nella sessione.
import { lista, numero, oggetto, testo } from "./valori";

export type ProvaLunga = { i: number; nome: string; si: number; servono: number; no: number; concessi: number };
const conto = (v: unknown, se: number, da = 1) => Math.max(da, Math.min(20, Math.floor(numero(v) ?? se)));

export const proveLunghe = (v: unknown): ProvaLunga[] =>
  lista(v).flatMap((x, i) => {
    const d = oggetto(x),
      nome = testo(d.nome);
    if (!nome) return [];
    const servono = conto(d.servono, 3),
      concessi = conto(d.concessi, 3);
    return [
      {
        i,
        nome,
        servono,
        concessi,
        si: Math.min(servono, conto(d.si, 0, 0)),
        no: Math.min(concessi, conto(d.no, 0, 0)),
      },
    ];
  });
/** «Fuga sui tetti 4/2»: quattro successi prima di due fallimenti. Senza numeri, tre e tre. */
export function nuovaProva(t: string): { nome: string; servono: number; concessi: number } {
  const m = /^(.*\S)\s+(\d{1,2})\s*\/\s*(\d{1,2})$/.exec(t.trim());
  return { nome: m?.[1] ?? t.trim(), servono: conto(m?.[2], 3), concessi: conto(m?.[3], 3) };
}
/** null finché è in corso. */
export const comeFinisce = (p: ProvaLunga): boolean | null =>
  p.si >= p.servono ? true : p.no >= p.concessi ? false : null;
/** La riga che ne resta nel riassunto. */
export const raccontaProva = (p: ProvaLunga): string =>
  `${p.nome}: ${comeFinisce(p) ? (p.no ? "ci riescono, ma non senza intoppi" : "ci riescono senza un intoppo") : "non ci riescono"}`;
