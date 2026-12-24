// TEMPO: orologi che avanzano e che cosa succede quando i giorni passano. Decide, non scrive.
import { festa, leggiData, scriviData, type Calendario, type Data } from "./calendario";
import { inCorsoOra } from "./meccaniche";
import { lista, numero, testo, type Dati } from "./valori";

/** Un orologio sta nelle proprietà di una nota: `passi`, `passi_totali`, `presagi`, `ogni`, `mosso_il`, `fermato`. */
export type Orologio = {
  passi: number;
  totali: number;
  /** Che cosa si vede a ogni passo: il primo è ciò che succede quando si passa da 0 a 1. */
  presagi: string[];
  /** Ogni quanti giorni avanza da solo; 0 se lo muove solo il DM. */
  ogni: number;
  fermato: boolean;
};
export const MASSIMO = 12;
const intero = (v: unknown) => Math.max(0, Math.floor(numero(v) ?? 0));

export function leggiOrologio(fm: Dati): Orologio | null {
  const totali = Math.min(MASSIMO, intero(fm.passi_totali));
  if (!totali) return null;
  return {
    totali,
    passi: Math.min(totali, intero(fm.passi)),
    presagi: Array.from({ length: totali }, (_, i) => testo(lista(fm.presagi)[i])),
    ogni: intero(fm.ogni),
    fermato: fm.fermato === true,
  };
}
export const inCorso = (o: Orologio) => !o.fermato && o.passi < o.totali;
export const compiuto = (o: Orologio) => !o.fermato && o.passi >= o.totali;

/** Che cosa succederà col prossimo passo: il presagio, la mossa scritta nella nota, o quello a cui lavora. */
export const prossimo = (o: Orologio, fm: Dati): string => o.presagi[o.passi] || testo(fm.mossa) || inCorsoOra(fm);

/** `scade`: la sua data non è quando accade, ma entro quando va fatta. */
type Voce = { nome: string; fm: Dati; data: string; scade?: boolean };
export type Mossa<T extends Voce> = {
  nota: T;
  da: number;
  a: number;
  presagi: string[];
  compiuta: boolean;
  mosso_il: string;
};
export type Arrivo<T extends Voce> = { nota: T; giorno: number };
export type Passaggio<T extends Voce> = {
  /** Orologi che contano i giorni da adesso: va segnato, o a piccoli passi non scatterebbero mai. */
  avviati: T[];
  mosse: Mossa<T>[];
  arrivi: Arrivo<T>[];
  feste: { giorno: number; nome: string }[];
};

/** Che cosa succede dal giorno `da` (escluso) al giorno `a` (compreso). Tornare indietro non disfa niente. */
export function passaTempo<T extends Voce>(c: Calendario, note: T[], da: number, a: number): Passaggio<T> {
  const mosse: Mossa<T>[] = [];
  const arrivi: Arrivo<T>[] = [];
  const avviati: T[] = [];
  if (a <= da) return { avviati, mosse, arrivi, feste: [] };
  for (const nota of note) {
    const o = leggiOrologio(nota.fm);
    if (o && inCorso(o) && o.ogni) {
      const segnato = leggiData(c, nota.fm.mosso_il);
      const valido = segnato !== null && segnato.giorno <= da;
      const ultimo = valido ? segnato.giorno : da;
      const tacche = Math.min(o.totali - o.passi, Math.max(0, Math.floor((a - ultimo) / o.ogni)));
      if (tacche) {
        const fino = o.passi + tacche;
        mosse.push({
          nota,
          da: o.passi,
          a: fino,
          presagi: o.presagi.slice(o.passi, fino).filter(Boolean),
          compiuta: fino >= o.totali,
          mosso_il: scriviData(c, ultimo + tacche * o.ogni),
        });
      } else if (!valido) avviati.push(nota);
    }
    const d = leggiData(c, nota.data);
    if (d?.precisione === "giorno" && d.giorno > da && d.giorno <= a) arrivi.push({ nota, giorno: d.giorno });
  }
  const feste: { giorno: number; nome: string }[] = [];
  for (let g = da + 1; g <= Math.min(a, da + c.anno); g++)
    if (festa(c, g)) feste.push({ giorno: g, nome: festa(c, g) });
  return { avviati, mosse, arrivi: arrivi.sort((x, y) => x.giorno - y.giorno), feste };
}

/** Il passaggio raccontato, una riga per cosa: va nelle note della sessione. */
export function racconta<T extends Voce>(c: Calendario, p: Passaggio<T>): string[] {
  const link = (n: T) => `[[${n.nome}]]`;
  return [
    ...p.arrivi.map((x) => {
      const dopo = testo(x.nota.fm.conseguenza);
      const cosa = x.nota.scade ? ` scade${dopo ? `: ${dopo}` : ""}` : "";
      return `${scriviData(c, x.giorno)}: ${link(x.nota)}${cosa}`.replace(/([^.!?…])$/, "$1.");
    }),
    ...p.mosse.map((m) => {
      const fine = m.compiuta ? testo(m.nota.fm.conseguenza) || "si compie" : "";
      const cosa = [...m.presagi, fine].filter(Boolean).join(" ");
      return `${link(m.nota)}, da ${m.da} a ${m.a}${cosa ? `: ${cosa}` : ""}`.replace(/([^.!?…])$/, "$1.");
    }),
    ...p.feste.map((f) => `${scriviData(c, f.giorno)}: ${f.nome}.`),
  ];
}

/** Le note con una data, in ordine; quelle che non ne hanno una riconoscibile a parte. */
export function cronologia<T extends Voce>(
  c: Calendario,
  note: T[],
): { datate: { nota: T; data: Data }[]; senza: T[] } {
  const datate: { nota: T; data: Data }[] = [];
  const senza: T[] = [];
  for (const nota of note) {
    const data = leggiData(c, nota.data);
    if (data) datate.push({ nota, data });
    else senza.push(nota);
  }
  return {
    datate: datate.sort((a, b) => a.data.giorno - b.data.giorno || a.nota.nome.localeCompare(b.nota.nome)),
    senza,
  };
}
