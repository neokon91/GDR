// IL PERSONAGGIO DI UN GIOCATORE: quali valori servono al tavolo, e quelli che si ricavano dagli altri.
// Che cosa mostrare lo dice il modulo di gioco, sotto `regole.giocante`; senza, la scheda resta quella di tutti.
import type { Regole } from "./regole";
import { numero, pieno, testo, type Dati } from "./valori";

type Righe = { chiave: string; sigla: string; mod: boolean }[][];

/** Le righe della scheda di un giocante. `modificatori`: i valori che si leggono anche come +2. */
export function righeGiocante(regole: Regole): Righe {
  const { righe, sigle, modificatori } = regole.giocante;
  return righe.map((r) =>
    r.map((chiave) => ({ chiave, sigla: sigle[chiave] ?? "", mod: modificatori.includes(chiave) })),
  );
}
export const modificatore = (v: unknown): number | undefined => {
  const n = numero(v);
  return n === undefined ? undefined : Math.floor((n - 10) / 2);
};
export const conSegno = (n: number): string => (n < 0 ? `−${-n}` : `+${n}`);

/** I valori che mancano e che gli altri bastano a dire: PF, iniziativa, CA senza armatura, competenza. */
export function ricava(regole: Regole, dati: Dati): Dati {
  const dadi = regole.giocante.dado_vita;
  if (!Object.keys(dadi).length) return {};
  const out: Dati = {},
    livello = numero(dati.livello),
    des = modificatore(dati.destrezza),
    cos = modificatore(dati.costituzione),
    classe = testo(dati.classe).toLowerCase(),
    dado = Object.entries(dadi).find(([nome]) => classe.includes(nome))?.[1];
  // Con due classi scritte insieme i dadi vita sono diversi: meglio non indovinare.
  const una = Object.keys(dadi).filter((n) => classe.includes(n)).length === 1;
  if (una && dado && livello && cos !== undefined)
    out.pf_max = Math.max(livello, dado + cos + (livello - 1) * (dado / 2 + 1 + cos));
  if (des !== undefined) {
    out.iniziativa = des;
    out.ca = 10 + des;
  }
  // Chi comincia è in forze.
  out.pf = numero(dati.pf_max) ?? out.pf_max;
  if (livello) out.bc = 2 + Math.floor((livello - 1) / 4);
  return Object.fromEntries(Object.entries(out).filter(([k, v]) => v !== undefined && !pieno(dati[k])));
}
