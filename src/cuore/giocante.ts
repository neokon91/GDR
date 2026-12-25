// IL PERSONAGGIO DI UN GIOCATORE: quali valori servono al tavolo, e quelli che si ricavano dagli altri.
// Che cosa mostrare lo dice il modulo di gioco, sotto `regole.giocante`; senza, la scheda resta quella di tutti.
import { numero, lista, oggetto, pieno, testo, type Dati } from "./valori";

type Righe = { chiave: string; sigla: string; mod: boolean }[][];

/** Le righe della scheda di un giocante. `modificatori`: i valori che si leggono anche come +2. */
export function righeGiocante(regole: Dati): Righe {
  const g = oggetto(regole.giocante),
    sigle = oggetto(g.sigle),
    mod = lista(g.modificatori).map(testo);
  return lista(g.righe).map((r) =>
    lista(r)
      .map(testo)
      .map((chiave) => ({ chiave, sigla: testo(sigle[chiave]), mod: mod.includes(chiave) })),
  );
}
export const modificatore = (v: unknown): number | undefined => {
  const n = numero(v);
  return n === undefined ? undefined : Math.floor((n - 10) / 2);
};
export const conSegno = (n: number): string => (n < 0 ? `−${-n}` : `+${n}`);

/** I valori che mancano e che gli altri bastano a dire: PF, iniziativa, CA senza armatura, competenza. */
export function ricava(regole: Dati, dati: Dati): Dati {
  const dadi = oggetto(oggetto(regole.giocante).dado_vita);
  if (!Object.keys(dadi).length) return {};
  const out: Dati = {},
    livello = numero(dati.livello),
    des = modificatore(dati.destrezza),
    cos = modificatore(dati.costituzione),
    classe = testo(dati.classe).toLowerCase(),
    dado = numero(Object.entries(dadi).find(([nome]) => classe.includes(nome))?.[1]);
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
