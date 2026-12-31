/** @file Statistiche di una creatura per il grado di sfida richiesto, secondo `regole.sfida.tipici` del modulo. */
import type { Regole } from "./regole";
import { lista, numero, oggetto, pieno, testo, type Dati } from "./valori";

export type Tipico = { ca: number; pf: number; colpire: number; cd: number; danni: number };
/** Profilo della creatura rispetto a quelle dello stesso grado. */
export const CORPORATURE = {
  equilibrata: { pf: 1, danni: 1, ca: 0, agile: false },
  robusta: { pf: 1.25, danni: 0.85, ca: 0, agile: false },
  feroce: { pf: 0.8, danni: 1.2, ca: 0, agile: false },
  agile: { pf: 0.85, danni: 1, ca: 1, agile: true },
};
export type Corporatura = keyof typeof CORPORATURE;

const DADI = [4, 6, 8, 10, 12];
const DADO_DI: Record<string, number> = {
  minuscola: 4,
  piccola: 6,
  media: 8,
  grande: 10,
  enorme: 12,
  mastodontica: 20,
};
const CON_TESTO = ["tratti", "azioni", "azioni_bonus", "reazioni", "azioni_leggendarie"];

/** Gradi di sfida disponibili, in ordine crescente. */
export const gradi = (r: Regole): string[] => Object.keys(r.sfida?.tipici ?? {}).sort((a, b) => quanto(a) - quanto(b));
/** Conversione delle frazioni: «1/4» vale 0,25. */
export function quanto(gs: string): number {
  const [a, b] = gs.split("/").map(Number);
  return b ? a! / b : (a ?? 0);
}
export const competenza = (gs: string): number => 2 + Math.max(0, Math.floor((quanto(gs) - 1) / 4));
/** Formato numerico dei manuali: 18.000. */
const pe = (r: Regole, gs: string) => String(r.sfida!.gradi[gs] ?? "").replace(/(\d)(?=(\d{3})+$)/g, "$1.");
const mod = (v: unknown) => Math.floor(((numero(v) ?? 10) - 10) / 2);
const piu = (n: number) => (n < 0 ? ` - ${-n}` : n ? ` + ${n}` : "");
const media = (quanti: number, dado: number, fisso: number) => Math.floor((quanti * (dado + 1)) / 2) + fisso;

function dadiVita(pf: number, dado: number, cos: number) {
  const n = Math.max(1, Math.round(pf / Math.max(1, (dado + 1) / 2 + cos)));
  return { pf: Math.max(1, media(n, dado, n * cos)), dadi_vita: `${n}d${dado}${piu(n * cos)}` };
}
/** Dadi con media vicina a `danni`, dato il bonus. */
function dadi(danni: number, fisso: number): string {
  let meglio = { quanti: 1, dado: 4, scarto: Infinity };
  for (let quanti = 1; quanti <= 20; quanti++)
    for (const dado of DADI) {
      const scarto = Math.abs(media(quanti, dado, fisso) - danni) + quanti * 0.1;
      if (scarto < meglio.scarto) meglio = { quanti, dado, scarto };
    }
  const { quanti, dado } = meglio;
  return `${Math.max(1, media(quanti, dado, fisso))} (${quanti}d${dado}${piu(fisso)})`;
}

/** Statblock completo. I valori già presenti in `dati` sono conservati e gli altri vi si adeguano. */
export function misura(r: Regole, gs: string, forma: Corporatura, dati: Dati): Dati {
  const t = r.sfida?.tipici[gs];
  if (!t) return {};
  const f = CORPORATURE[forma],
    bc = competenza(gs),
    forte = 10 + 2 * Math.max(0, t.colpire - bc),
    medio = 10 + 2 * Math.max(0, Math.round((t.colpire - bc) * 0.6)),
    out: Dati = {
      gs,
      taglia: "media",
      ca: t.ca + f.ca,
      bc,
      velocita: f.agile ? "12 m" : "9 m",
      forza: f.agile ? medio : forte,
      destrezza: f.agile ? forte : 12,
      costituzione: medio,
      intelligenza: 10,
      saggezza: 12,
      carisma: 10,
      pe: pe(r, gs),
    };
  const come = (k: string) => (pieno(dati[k]) ? dati[k] : out[k]);
  out.iniziativa = mod(come("destrezza"));
  Object.assign(out, dadiVita(t.pf * f.pf, DADO_DI[testo(come("taglia"))] ?? 8, mod(come("costituzione"))));
  out.pf_max = out.pf;

  const bonus = mod(come(f.agile ? "destrezza" : "forza")),
    colpi = quanto(gs) < 2 ? 1 : quanto(gs) < 11 ? 2 : 3;
  out.azioni = [
    ...(colpi > 1
      ? [{ nome: "Multiattacco", testo: `La creatura effettua ${colpi === 2 ? "due" : "tre"} attacchi Colpo.` }]
      : []),
    {
      nome: "Colpo",
      testo: `*Tiro per colpire in mischia:* +${bonus + bc}, portata 1,5 m *Colpito:* ${dadi((t.danni * f.danni) / colpi, bonus)} danni ${f.agile ? "perforanti" : "contundenti"}.`,
    },
  ];
  // Aggiorna grado e punti esperienza.
  return Object.fromEntries(Object.entries(out).filter(([k]) => ["gs", "pe", "bc"].includes(k) || !pieno(dati[k])));
}

/** Adatta una creatura esistente a un altro grado, conservando azioni e caratteristiche distintive. */
export function adatta(r: Regole, a: string, dati: Dati): Dati {
  const da = r.sfida?.tipici[testo(dati.gs)],
    t = r.sfida?.tipici[a];
  if (!da || !t || testo(dati.gs) === a) return {};
  const piuBc = competenza(a) - competenza(testo(dati.gs)),
    colpire = t.colpire - da.colpire,
    piuMod = colpire - piuBc,
    out: Dati = {
      gs: a,
      pe: pe(r, a),
      bc: (numero(dati.bc) ?? competenza(testo(dati.gs))) + piuBc,
    };
  const ca = numero(dati.ca),
    pf = numero(dati.pf_max) ?? numero(dati.pf);
  if (ca !== undefined) out.ca = Math.max(5, ca + t.ca - da.ca);
  if (pf !== undefined) {
    const dado = Number(/\d+d(\d+)/.exec(testo(dati.dadi_vita))?.[1]) || DADO_DI[testo(dati.taglia)] || 8;
    Object.assign(out, dadiVita((pf * t.pf) / da.pf, dado, mod(dati.costituzione)));
    out.pf_max = out.pf;
  }
  // Il miglioramento per colpire deriva dalla caratteristica prevalente tra Forza e Destrezza.
  const bravo = mod(dati.destrezza) > mod(dati.forza) ? "destrezza" : "forza";
  if (piuMod && pieno(dati[bravo])) {
    out[bravo] = Math.min(30, Math.max(1, (numero(dati[bravo]) ?? 10) + 2 * piuMod));
    if (bravo === "destrezza" && pieno(dati.iniziativa))
      out.iniziativa = (numero(dati.iniziativa) ?? 0) + mod(out.destrezza) - mod(dati.destrezza);
  }
  for (const k of ["tiri_salvezza", "abilita"])
    if (piuBc && pieno(dati[k]))
      out[k] = Object.fromEntries(Object.entries(oggetto(dati[k])).map(([n, v]) => [n, (numero(v) ?? 0) + piuBc]));
  const vede = Object.keys(oggetto(dati.abilita)).includes("Percezione");
  if (piuBc && vede && pieno(dati.sensi))
    out.sensi = testo(dati.sensi).replace(
      /(percezione passiva )(\d+)/i,
      (_, x: string, n: string) => x + (Number(n) + piuBc),
    );
  const riscrivi = (s: string) =>
    s
      .replace(/(per colpire[^+\n]*\+)(\d+)/gi, (_, x: string, n: string) => x + Math.max(0, Number(n) + colpire))
      .replace(/\+(\d+)(?= al tiro per colpire)/g, (_, n: string) => `+${Math.max(0, Number(n) + colpire)}`)
      .replace(
        /\b(CD (?:del tiro salvezza[^\d\n]{0,30} )?)(\d+)/g,
        (_, x: string, n: string) => x + Math.max(5, Number(n) + t.cd - da.cd),
      )
      .replace(/\b\d+ \((\d+)d(\d+)(?: ([+-]) (\d+))?\)/g, (_, n: string, d: string, segno?: string, k?: string) => {
        const dado = Number(d),
          prima = segno ? Number(`${segno}${k}`) : 0,
          // Il bonus ai danni segue la caratteristica; i danni aggiuntivi sono espressi in soli dadi.
          fisso = segno ? prima + piuMod : 0,
          voluti = (media(Number(n), dado, prima) * t.danni) / da.danni,
          quanti = Math.max(1, Math.round((voluti - fisso) / ((dado + 1) / 2)));
        return `${Math.max(1, media(quanti, dado, fisso))} (${quanti}d${dado}${piu(fisso)})`;
      });
  for (const k of CON_TESTO)
    if (pieno(dati[k]))
      out[k] = lista(dati[k]).map((v) => ({ ...oggetto(v), testo: riscrivi(testo(oggetto(v).testo)) }));
  return out;
}
