// SESSIONE: le voci da spuntare e il riassunto per i giocatori.
import { rendi } from "./modelli";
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

const RIASSUNTO = `**{{titolo}}**
{{#each fatte}}
- {{testo}}
{{/each}}
{{#if svelati}}

Avete scoperto che:
{{#each svelati}}
- {{testo}}
{{/each}}
{{/if}}`;

/** Il riassunto per i giocatori: solo ciò che il DM ha spuntato. */
export const riassumi = (titolo: string, dati: Dati, indizi: string[] = []) =>
  rendi(RIASSUNTO, {
    titolo,
    fatte: voci(dati.scene, "fatta").filter((s) => s.si),
    svelati: [...voci(dati.segreti, "svelato").filter((s) => s.si), ...indizi.map((testo) => ({ testo }))],
  }).trim();
