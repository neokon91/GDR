// TEMPO: orologi che avanzano e che cosa succede quando i giorni passano. Decide, non scrive.
import { festa, leggiData, scriviData, type Calendario, type Data } from "./calendario";
import { inCorsoOra, leggiRighe, scriviRiga } from "./meccaniche";
import { lista, numero, testo, type Dati, perNome } from "./valori";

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
/** `cosa`: che cosa succede quel giorno, se non è la nota stessa ad accadere. */
/** `anni`: ogni quanti anni ritorna; 0 o niente, accade una volta sola. */
type Voce = { nome: string; fm: Dati; data: string; scade?: boolean; cosa?: string; anni?: number };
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
  /** Gli obiettivi delle fazioni che avanzano da soli. */
  obiettivi: Obiettivo<T>[];
};
export type Obiettivo<T extends Voce> = {
  nota: T;
  /** Le righe come diventano; e per ognuna che si è mossa, da dove a dove. Nessuna, se si comincia solo a contare. */
  righe: string[];
  mossi: { testo: string; a: number; totali: number }[];
  turno_il: string;
};
/** I passi di `quanti` turni, su un obiettivo alla volta: finito uno, si passa al seguente. */
function lavora(righe: unknown, quanti: number): Pick<Obiettivo<Voce>, "righe" | "mossi"> {
  const tutte = leggiRighe(righe, PASSI_OBIETTIVO),
    mossi: Obiettivo<Voce>["mossi"] = [];
  for (const r of tutte) {
    const n = Math.min(quanti, r.totali - r.passi);
    if (n <= 0) continue;
    r.passi += n;
    quanti -= n;
    mossi.push({ testo: r.testo, a: r.passi, totali: r.totali });
  }
  return { righe: tutte.map(scriviRiga), mossi };
}
const PASSI_OBIETTIVO = 6;

const PAROLE = ["zero", "uno", "due", "tre", "quattro", "cinque", "sei", "sette", "otto", "nove", "dieci"];
/** «ogni sette anni» → 7. Una festa torna ogni anno, se non è scritto un altro ritmo. */
export function ogniQuantiAnni(ritorno: unknown): number {
  const t = testo(ritorno).toLowerCase(),
    n = /(\S+)\s+anni\b/.exec(t)?.[1];
  if (n) return Number(n) || Math.max(0, PAROLE.indexOf(n)) || 1;
  return /\b(giorn|settiman|mes|mens|lun[ae]|stagion|secol|generazion)/.test(t) ? 0 : 1;
}
/** Il primo giorno, da `dopo` in poi, in cui torna quello che è accaduto il giorno `g`. */
export function prossimaVolta(c: Calendario, g: number, anni: number, dopo: number): number {
  if (!anni || g >= dopo) return g;
  const giro = anni * c.anno;
  return g + Math.ceil((dopo - g) / giro) * giro;
}

/** Che cosa succede dal giorno `da` (escluso) al giorno `a` (compreso). Tornare indietro non disfa niente. */
export function passaTempo<T extends Voce>(c: Calendario, note: T[], da: number, a: number): Passaggio<T> {
  const mosse: Mossa<T>[] = [];
  const arrivi: Arrivo<T>[] = [];
  const avviati: T[] = [];
  const obiettivi: Obiettivo<T>[] = [];
  if (a <= da) return { avviati, mosse, arrivi, feste: [], obiettivi };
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
    const ogni = intero(nota.fm.turno_ogni);
    if (ogni && testo(nota.fm.stato) !== "sciolta" && inCorsoOra(nota.fm)) {
      const segnato = leggiData(c, nota.fm.turno_il),
        valido = segnato !== null && segnato.giorno <= da,
        ultimo = valido ? segnato.giorno : da,
        turni = Math.floor((a - ultimo) / ogni);
      if (turni > 0 || !valido)
        obiettivi.push({ nota, ...lavora(nota.fm.progetti, turni), turno_il: scriviData(c, ultimo + turni * ogni) });
    }
    const d = leggiData(c, nota.data);
    if (d?.precisione !== "giorno") continue;
    const giorno = prossimaVolta(c, d.giorno, nota.anni ?? 0, da + 1);
    if (giorno > da && giorno <= a) arrivi.push({ nota, giorno });
  }
  const feste: { giorno: number; nome: string }[] = [];
  for (let g = da + 1; g <= Math.min(a, da + c.anno); g++)
    if (festa(c, g)) feste.push({ giorno: g, nome: festa(c, g) });
  return { avviati, mosse, arrivi: arrivi.sort((x, y) => x.giorno - y.giorno), feste, obiettivi };
}

/** Il passaggio raccontato, una riga per cosa: va nelle note della sessione. */
export function racconta<T extends Voce>(c: Calendario, p: Passaggio<T>): string[] {
  const link = (n: T) => `[[${n.nome}]]`;
  return [
    ...p.arrivi.map((x) => {
      const dopo = testo(x.nota.fm.conseguenza);
      const cosa = x.nota.cosa ? `, ${x.nota.cosa}` : x.nota.scade ? ` scade${dopo ? `: ${dopo}` : ""}` : "";
      return `${scriviData(c, x.giorno)}: ${link(x.nota)}${cosa}`.replace(/([^.!?…])$/, "$1.");
    }),
    ...p.mosse.map((m) => {
      const fine = m.compiuta ? testo(m.nota.fm.conseguenza) || "si compie" : "";
      const cosa = [...m.presagi, fine].filter(Boolean).join(" ");
      return `${link(m.nota)}, da ${m.da} a ${m.a}${cosa ? `: ${cosa}` : ""}`.replace(/([^.!?…])$/, "$1.");
    }),
    ...p.obiettivi.flatMap((o) =>
      o.mossi.map(
        (m) => `${link(o.nota)}: ${m.testo}, ${m.a >= m.totali ? "obiettivo raggiunto" : `${m.a} di ${m.totali}`}.`,
      ),
    ),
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
    datate: datate.sort((a, b) => a.data.giorno - b.data.giorno || perNome(a.nota, b.nota)),
    senza,
  };
}
