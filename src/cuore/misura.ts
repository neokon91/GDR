// MISURA: i numeri di una creatura per il grado di sfida che si vuole, da zero o da un mostro che ce li ha già. I valori
// tipici di ogni grado li dice il modulo, sotto `regole.sfida.tipici`; qui si sa solo come si compone uno statblock.
import type { Regole } from "./regole";
import { lista, numero, oggetto, pieno, testo, type Dati } from "./valori";

export type Tipico = { ca: number; pf: number; colpire: number; cd: number; danni: number };
/** Come si distingue dalle altre del suo grado. */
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

/** I gradi che si possono chiedere, dal più debole. */
export const gradi = (r: Regole): string[] => Object.keys(r.sfida?.tipici ?? {}).sort((a, b) => quanto(a) - quanto(b));
/** «1/4» vale 0,25. */
export function quanto(gs: string): number {
  const [a, b] = gs.split("/").map(Number);
  return b ? a! / b : (a ?? 0);
}
export const competenza = (gs: string): number => 2 + Math.max(0, Math.floor((quanto(gs) - 1) / 4));
/** Come sui manuali: 18.000. */
const pe = (r: Regole, gs: string) => String(r.sfida!.gradi[gs] ?? "").replace(/(?=(\d{3})+$)(?<=\d)/g, ".");
const mod = (v: unknown) => Math.floor(((numero(v) ?? 10) - 10) / 2);
const piu = (n: number) => (n < 0 ? ` - ${-n}` : n ? ` + ${n}` : "");
const media = (quanti: number, dado: number, fisso: number) => Math.floor((quanti * (dado + 1)) / 2) + fisso;

function dadiVita(pf: number, dado: number, cos: number) {
  const n = Math.max(1, Math.round(pf / Math.max(1, (dado + 1) / 2 + cos)));
  return { pf: Math.max(1, media(n, dado, n * cos)), dadi_vita: `${n}d${dado}${piu(n * cos)}` };
}
/** I dadi che in media fanno `danni`, col bonus già deciso: pochi, e vicini. */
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

/** Uno statblock da zero. Quello che c'è già in `dati` resta, e gli altri numeri ci si accordano. */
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
  // I gradi sotto non si riscrivono: il grado e i suoi punti sì, perché è quello che si è appena chiesto.
  return Object.fromEntries(Object.entries(out).filter(([k]) => ["gs", "pe", "bc"].includes(k) || !pieno(dati[k])));
}

/** Un mostro più forte o più debole di quello che è: tiene mosse e carattere, e cambia i numeri quanto serve. */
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
  // Colpisce meglio perché è più forte, o più svelto: cresce quello in cui era già bravo.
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
          // Un bonus segue la caratteristica; i danni extra, che non l'hanno, restano solo dadi.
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
