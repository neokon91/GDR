/** @file Elementi spuntabili di una sessione e riassunto per i giocatori. */
import { rendi } from "./modelli";
import { senzaLink } from "./modello";
import { senzaMandanti } from "./sito";
import { senzaIndizi, senzaNota, stessaScena } from "./trama";
import { lista, oggetto, testo, type Dati } from "./valori";

export type VoceSessione = { testo: string; si: boolean; i: number; semplice: boolean };
/** Una voce può essere scritta a mano anche come semplice testo. */
export const voci = (v: unknown, spunta: string): VoceSessione[] =>
  lista(v).map((x, i) => ({
    testo: typeof x === "object" ? testo(oggetto(x).testo) : testo(x),
    si: oggetto(x)[spunta] === true,
    i,
    semplice: typeof x !== "object" || x === null,
  }));

/** Una scena non giocata invecchia: dopo tante sessioni la storia è altrove. Un segreto no. */
const FRESCHE = 3;
export type Sospeso = { testo: string; /** Da quale delle sessioni precedenti viene. */ da: number };
/**
 * Quello che le sessioni precedenti hanno lasciato aperto, dalla più recente. Una voce ripresa o lasciata perdere in una
 * sessione successiva non torna: vale com'è finita lì.
 */
export function inSospeso(prime: Dati[], ora: Dati) {
  const lasciati = [ora, ...prime].flatMap((d) => lista(d.lasciati).map(testo));
  const resta = (chiave: string, spunta: string, quante = Infinity): Sospeso[] => {
    const viste = [...voci(ora[chiave], spunta).map((v) => senzaNota(v.testo)), ...lasciati],
      out: Sospeso[] = [];
    for (const [da, d] of prime.slice(0, quante).entries())
      for (const v of voci(d[chiave], spunta)) {
        const t = senzaNota(v.testo);
        if (!t || viste.some((x) => stessaScena(x, t))) continue;
        viste.push(t);
        if (!v.si) out.push({ testo: t, da });
      }
    return out;
  };
  return { scene: resta("scene", "fatta", FRESCHE), segreti: resta("segreti", "svelato"), lasciati };
}

const RIASSUNTO = `**{{titolo}}**
{{#each fatte}}
- {{testo}}
{{/each}}
{{#if svelati}}

Avete scoperto:
{{#each svelati}}
- {{testo}}
{{/each}}
{{/if}}`;

/**
 * Il riassunto per i giocatori: solo ciò che il DM ha spuntato. Di una scena restano fuori l'indizio che ci si poteva trovare e,
 * se `svelata` non dice altro, il nome di chi c'è dietro.
 */
export const riassumi = (
  titolo: string,
  dati: Dati,
  indizi: string[] = [],
  svelata: (link: string) => boolean = () => false,
) =>
  rendi(RIASSUNTO, {
    titolo,
    fatte: voci(dati.scene, "fatta")
      .filter((s) => s.si)
      .map((s) => ({ ...s, testo: senzaMandanti(senzaNota(senzaIndizi(s.testo)), svelata) })),
    svelati: [...voci(dati.segreti, "svelato").filter((s) => s.si), ...indizi.map((testo) => ({ testo }))],
  }).trim();

/** Lo stesso testo per una chat: niente segni di Markdown, che ognuna legge a modo suo. */
export const inChat = (md: string): string =>
  senzaLink(md)
    .replace(/^#{1,6} +/gm, "")
    .replace(/^(\s*)[-*] +/gm, "$1• ")
    .replace(/(\*\*|__)(.+?)\1/g, "$2")
    .replace(/(^|[^\p{L}\d])([*_])(?=\S)(.+?)\2(?![\p{L}\d])/gu, "$1$3")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

/** Data e ora con cui WhatsApp e Telegram cominciano un messaggio copiato: `[27/12/26, 21:04] `, `27/12/26, 21:04 - `. */
const QUANDO =
  /^\[?(?:\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4},? *)?\d{1,2}[:.]\d{2}(?:[:.]\d{2})?(?: ?[ap]\.?m\.?)?(?:, *\d{1,2}[/.]\d{1,2}[/.]\d{2,4})?(?:\] *| +- +)/i;
/** Quello che un giocatore ha mandato, una riga per volta: senza orari, elenchi e titoli della chat. */
export const daChat = (t: string): string[] =>
  t
    .split(/\r?\n/)
    .map((x) =>
      x
        .replace(/[\u200e\u200f\u202a-\u202e]/g, "")
        .trim()
        .replace(QUANDO, "")
        .replace(/^(?:[-*•–] +|#{1,6} +)/, "")
        .trim(),
    )
    .filter(Boolean);
