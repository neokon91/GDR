// MECCANICHE: piccole regole che valgono con qualunque sistema. Qui si calcola; niente si scrive.
import { lista, testo, type Dati } from "./valori";

/**
 * Una riga di un elenco che si spunta o che avanza. Nella nota è testo: `[x] Bruciano il molo`, `[2/6] Comprare il porto`.
 * Senza segno davanti è una riga appena scritta.
 */
export type Riga = { testo: string; fatta: boolean; passi: number; totali: number };
const SEGNO = /^\s*\[(x|X| |(\d{1,2})\/(\d{1,2}))\]\s*/;
export function leggiRiga(v: unknown, totali = 0): Riga {
  const s = testo(v),
    m = SEGNO.exec(s);
  const quanti = Number(m?.[3] ?? 0) || totali,
    passi = Math.min(quanti, Number(m?.[2] ?? 0));
  const fatta = quanti ? passi >= quanti : m?.[1]?.toLowerCase() === "x";
  return { testo: s.slice(m?.[0].length ?? 0), fatta, passi, totali: quanti };
}
export const leggiRighe = (v: unknown, totali = 0): Riga[] =>
  lista(v)
    .map((x) => leggiRiga(x, totali))
    .filter((r) => r.testo);
export const scriviRiga = (r: Riga): string =>
  r.totali ? `[${r.passi}/${r.totali}] ${r.testo}` : r.fatta ? `[x] ${r.testo}` : r.testo;
/** Quanti link cita una riga: per una rivelazione, i suoi indizi. */
export const citati = (t: string): string[] => t.match(/\[\[[^\]]+\]\]/g) ?? [];
/** Meno di tre, e basta mancarne uno per fermarsi. */
export const INDIZI = 3;

/** `3: apre l'archivio`: che cosa concede, e da quale punteggio. */
export function soglia(t: string): { punti: number; testo: string } | null {
  const m = /^(\d{1,2})\s*[:.)-]\s*(.+)$/.exec(t);
  return m ? { punti: Number(m[1]), testo: m[2]! } : null;
}

// --- Incontri ---
const ATTEGGIAMENTI = ["ostile", "diffidente", "neutrale", "amichevole", "alleato"];
/** Quanto pesa sulla reazione quello che già pensa del gruppo: da -2 a +2. */
export const pesoAtteggiamento = (v: unknown): number => {
  const i = ATTEGGIAMENTI.indexOf(testo(v));
  return i < 0 ? 0 : i - 2;
};
export const reazione = (totale: number): string =>
  totale <= 2
    ? "ostile, attacca"
    : totale <= 5
      ? "sospettoso, pronto a combattere"
      : totale <= 8
        ? "incerto, aspetta di capire"
        : totale <= 11
          ? "disposto a parlare"
          : "amichevole, pronto ad aiutare";

// --- Fazioni ---
export type Posizione = { influenza: number; tenuta: "salda" | "debole" };
/** Guadagnare o perdere terreno: prima cambia la tenuta, poi il livello. */
export function sposta({ influenza, tenuta }: Posizione, verso: 1 | -1): Posizione {
  if (verso > 0) {
    if (tenuta === "debole") return { influenza, tenuta: "salda" };
    return influenza < 5 ? { influenza: influenza + 1, tenuta: "debole" } : { influenza, tenuta };
  }
  if (tenuta === "salda") return { influenza, tenuta: "debole" };
  return { influenza: Math.max(1, influenza - 1), tenuta };
}
const RICORDATE = 100;
/** Aggiunge una riga allo storico di una nota, con la data del mondo se si sa. La stessa cosa due volte di fila si scrive una volta. */
export function ricorda(fm: Dati, quando: string, cosa: string): void {
  const riga = quando ? `${quando}: ${cosa}` : cosa,
    storico = lista(fm.storico).map(testo).filter(Boolean);
  if (storico.at(-1) !== riga) fm.storico = [...storico, riga].slice(-RICORDATE);
}
/** Se una riga è finita: per quelle a passi lo dicono i passi, anche appena cambiati. */
const finita = (r: Riga): boolean => (r.totali ? r.passi >= r.totali : r.fatta);
/** Gli obiettivi che fra due versioni di un elenco si sono compiuti. */
export const compiuti = (prima: Riga[], dopo: Riga[]): string[] =>
  dopo.filter((r) => finita(r) && prima.some((x) => x.testo === r.testo && !finita(x))).map((r) => r.testo);

/** Fra una sessione e l'altra: quanto avanza un obiettivo con un d6. Una posizione salda aiuta. */
export const avanza = (dado: number, salda: boolean): number => {
  const n = dado + (salda ? 1 : 0);
  return n >= 6 ? 2 : n >= 4 ? 1 : 0;
};

// --- Missioni ---
export const CASELLE = 10;
const QUARTI = 4;
/** Da due tappe per una missione di routine a dieci per una quasi impossibile. */
const PER_TAPPA = [20, 12, 8, 6, 4];
export const perTappa = (difficolta: number): number => PER_TAPPA[difficolta - 1] ?? 8;
export const PIENO = CASELLE * QUARTI;
/** Quanto è piena ogni casella, da 0 a 4 quarti. */
export const caselle = (avanzamento: number): number[] =>
  Array.from({ length: CASELLE }, (_, i) => Math.max(0, Math.min(QUARTI, avanzamento - i * QUARTI)));
/** Si tirano due d10 contro le caselle piene: con tutte e dieci riesce di sicuro. */
export function conclude(avanzamento: number, a: number, b: number): string {
  const piene = Math.floor(avanzamento / QUARTI),
    battuti = Number(piene >= a) + Number(piene >= b);
  return battuti === 2 ? "riesce" : battuti ? "riesce, ma a un prezzo" : "fallisce, la situazione cambia";
}
export const teoria = (totale: number): string =>
  totale >= 10
    ? "è la verità, e c'è modo di agire"
    : totale >= 7
      ? "è la verità, ma c'è una complicazione"
      : "è sbagliata, e qualcuno reagisce";

// --- Scorte ---
export const DADI = ["d20", "d12", "d10", "d8", "d6", "d4"];
export const ESAURITO = "esaurito";
/** Con 1 o 2 il dado scende di una taglia; dopo il d4 è finita. */
export const consuma = (dado: string, tiro: number): string =>
  tiro > 2 ? dado : (DADI[DADI.indexOf(dado) + 1] ?? ESAURITO);

/** Un gradino su o giù fra le opzioni; dal vuoto si parte dal centro. */
export function gradino(opzioni: string[], ora: string, verso: 1 | -1): string {
  const i = opzioni.indexOf(ora);
  const da = i < 0 ? Math.floor(opzioni.length / 2) : i;
  return opzioni[Math.max(0, Math.min(opzioni.length - 1, da + verso))]!;
}

/** Fra i legami di un giocante, chi si fa vivo questa sessione. */
export const siFaVivo = (d6: number): "" | "aiuto" | "prezzo" => (d6 === 6 ? "aiuto" : d6 === 5 ? "prezzo" : "");

/** A che cosa sta lavorando: il primo obiettivo non finito. */
export const inCorsoOra = (fm: Dati): string => leggiRighe(fm.progetti, 1).find((r) => !r.fatta)?.testo ?? "";
/** La prima ritorsione non ancora scattata. */
export const prossimaRitorsione = (fm: Dati): string => leggiRighe(fm.ritorsioni).find((r) => !r.fatta)?.testo ?? "";
