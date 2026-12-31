// MAGIA: quello che un personaggio lancia, letto dalle sue proprietà e dalle regole del gioco.
import { modificatore } from "../cuore/giocante";
import { dallaSottoclasse, lancia, livelloDi, slotScritti, sottoclassi, type Lancia } from "../cuore/progressione";
import { piano, type Voce } from "../cuore/catalogo";
import { lista, numero, oggetto, testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";

export type Suoi = { nome: string; livello: number | null; voce: Voce | null; sempre: boolean };
/** Quello che un personaggio lancia: con che cosa, quanti slot restano, quali incantesimi ha pronti. */
export function magiaDi(
  p: Nucleo,
  d: Dati,
): { l: Lancia | null; slot: [number, number, number][]; suoi: Suoi[] } | null {
  const voci = p.contenuti.voci(),
    r = p.config.modulo?.regole,
    l = r ? lancia(r, voci, testo(d.classe), numero(d.livello) ?? 1) : null,
    // Gli slot scritti nella nota vincono: chi ha due classi li corregge a mano.
    scritti = oggetto(d.slot),
    totali = Object.keys(scritti).length ? scritti : slotScritti(l),
    usati = oggetto(d.slot_usati);
  const slot = Object.entries(totali)
    .flatMap(([k, n]): [number, number, number][] => {
      const q = numero(n) ?? 0;
      return q > 0 ? [[Number(k), q, Math.min(q, numero(usati[k]) ?? 0)]] : [];
    })
    .sort((a, b) => a[0] - b[0]);
  const nomi = lista(d.preparati).map(testo).filter(Boolean);
  if (!l && !slot.length && !nomi.length) return null;
  const sotto = sottoclassi(voci, testo(d.classe)).find((v) => piano(v.nome) === piano(testo(d.sottoclasse))) ?? null,
    sempre = new Set(dallaSottoclasse(sotto, numero(d.livello) ?? 1).map(piano)),
    incantesimi = new Map(voci.filter((v) => v.genere === "Incantesimi").map((v) => [piano(v.nome), v]));
  const suoi = nomi.map((nome) => {
    const voce = incantesimi.get(piano(nome)) ?? null;
    return { nome, voce, livello: voce && livelloDi(voce), sempre: sempre.has(piano(nome)) };
  });
  return { l, slot, suoi };
}
/** La CD e il bonus per colpire dei suoi incantesimi. */
export function cdDi(d: Dati, l: Lancia | null): { cd: number; colpire: number } | null {
  const m = l && modificatore(d[l.caratteristica]),
    bc = numero(d.bc) ?? 2 + Math.floor(((numero(d.livello) ?? 1) - 1) / 4);
  return typeof m === "number" ? { cd: 8 + bc + m, colpire: bc + m } : null;
}
export const comeSiDice = (l: number | null): string =>
  l === null ? "Altri" : l === 0 ? "Trucchetti" : `${l}º livello`;
