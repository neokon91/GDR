/** @file Orologi ed effetti del passaggio del tempo. Calcolo puro, senza scritture. */
import { festa, leggiData, scriviData, type Calendario, type Data } from "./calendario";
import { inCorsoOra, leggiRighe, scriviRiga } from "./meccaniche";
import { lista, numero, perNome, testo, type Dati } from "./valori";

/** Proprietà di un orologio: `passi`, `passi_totali`, `presagi`, `ogni`, `mosso_il`, `fermato`. */
export type Orologio = {
  passi: number;
  totali: number;
  /** Effetto di ogni passo; il primo corrisponde al passaggio da 0 a 1. */
  presagi: string[];
  /** Intervallo di avanzamento automatico in giorni; 0 se manuale. */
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

/** Effetto del passo successivo: presagio, prossima mossa o obiettivo in corso. */
export const prossimo = (o: Orologio, fm: Dati): string =>
  o.presagi[o.passi] || testo(fm.prossima_mossa) || inCorsoOra(fm);

/** `scade`: la data è un termine e non il momento dell'evento. */
/** `cosa`: descrizione dell'evento, se diverso dalla nota stessa. */
/** `anni`: periodicità in anni; 0 per gli eventi singoli. */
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
  /** Orologi con conteggio avviato dalla data corrente, da registrare per gli avanzamenti brevi. */
  avviati: T[];
  mosse: Mossa<T>[];
  arrivi: Arrivo<T>[];
  feste: { giorno: number; nome: string }[];
  /** Obiettivi delle fazioni ad avanzamento automatico. */
  obiettivi: Obiettivo<T>[];
};
export type Obiettivo<T extends Voce> = {
  nota: T;
  /** Righe aggiornate e relative variazioni; nessuna variazione se il conteggio è appena iniziato. */
  righe: string[];
  mossi: { testo: string; a: number; totali: number }[];
  turno_il: string;
};
/** Applica `quanti` turni a un obiettivo alla volta, passando al successivo al completamento. */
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
/** Interpreta la periodicità: «ogni sette anni» vale 7. In assenza di indicazioni è annuale. */
export function ogniQuantiAnni(ritorno: unknown): number {
  const t = testo(ritorno).toLowerCase(),
    n = /(\S+)\s+anni\b/.exec(t)?.[1];
  if (n) return Number(n) || Math.max(0, PAROLE.indexOf(n)) || 1;
  return /\b(giorn|settiman|mes|mens|lun[ae]|stagion|secol|generazion)/.test(t) ? 0 : 1;
}
/** Prima ricorrenza, a partire da `dopo`, di un evento avvenuto il giorno `g`. */
export function prossimaVolta(c: Calendario, g: number, anni: number, dopo: number): number {
  if (!anni || g >= dopo) return g;
  const giro = anni * c.anno;
  return g + Math.ceil((dopo - g) / giro) * giro;
}

/** Eventi tra il giorno `da` (escluso) e il giorno `a` (incluso). Un arretramento non produce effetti. */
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

/** Resoconto per le note della sessione, una riga per evento. */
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

/** Note con data, in ordine; quelle con data non riconosciuta sono restituite a parte. */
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
