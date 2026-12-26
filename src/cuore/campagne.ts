// CAMPAGNE: un mondo solo, più gruppi. Il mondo ha un valore per tutti; quello che riguarda un gruppo sta nella nota della
// sua campagna. Qui si leggono e si scrivono le due cose, e si sovrappongono.
import { destinazione, motivo } from "./modello";
import { lista, numero, testo, type Dati } from "./valori";

/** I campi che cambiano da un gruppo all'altro. */
export const DEL_GRUPPO = ["verso_di_voi", "confidenza", "svelata", "mappa_svelata", "svelato"] as const;
export type DelGruppo = (typeof DEL_GRUPPO)[number];
export const delGruppo = (k: string): k is DelGruppo => (DEL_GRUPPO as readonly string[]).includes(k);
/** Le liste di link: chi è pubblicato per questi giocatori, di chi vedono anche la mappa, quali indizi hanno trovato. */
export const LISTE = { svelata: "svelate", mappa_svelata: "mappe_svelate", svelato: "scoperti" } as const;
export const inLista = (k: DelGruppo): k is keyof typeof LISTE => k in LISTE;
/** Quello che nel mondo riguarda in realtà la campagna: passa alla prima che nasce. */
export const DAL_MONDO = ["gruppo", "gancio", "fuori", "velati", "cassa", "aggiunte", "tracce"];

type Rapporto = { verso_di_voi: string; confidenza: number; altro: string[] };
/** Il dettaglio di un legame «[[Ilda|ostile, influenza 3, da quando ha bruciato il mulino]]». */
export function leggiRapporto(detto: string, scala: string[]): Rapporto {
  const r: Rapporto = { verso_di_voi: "", confidenza: 0, altro: [] };
  for (const pezzo of detto.split(",").map((x) => x.trim())) {
    const n = /^influenza (\d+)$/i.exec(pezzo);
    if (n) r.confidenza = Number(n[1]);
    else if (!r.verso_di_voi && scala.includes(pezzo.toLowerCase())) r.verso_di_voi = pezzo.toLowerCase();
    else if (pezzo) r.altro.push(pezzo);
  }
  return r;
}
export const scriviRapporto = (r: Rapporto): string =>
  [r.verso_di_voi, r.confidenza ? `influenza ${r.confidenza}` : "", ...r.altro].filter(Boolean).join(", ");

/** Che cosa dice di ogni nota la campagna: la chiave è quella che `trova` dà al link. */
export function delleNote(fm: Dati, scala: string[], trova: (link: string) => string | null): Map<string, Dati> {
  const out = new Map<string, Dati>();
  const metti = (v: unknown, d: Dati) => {
    const chi = trova(destinazione(v));
    if (chi) out.set(chi, { ...out.get(chi), ...d });
  };
  for (const v of lista(fm.rapporti)) {
    const r = leggiRapporto(motivo(v), scala);
    metti(v, {
      ...(r.verso_di_voi && { verso_di_voi: r.verso_di_voi }),
      ...(r.confidenza && { confidenza: r.confidenza }),
    });
  }
  for (const [campo, elenco] of Object.entries(LISTE)) for (const v of lista(fm[elenco])) metti(v, { [campo]: true });
  return out;
}

/** Scrive nella campagna il valore di una nota. `e` riconosce i link a quella nota, `link` ne fa uno, col suo dettaglio. */
export function scriviDelGruppo(
  fm: Dati,
  k: DelGruppo,
  valore: unknown,
  scala: string[],
  e: (v: unknown) => boolean,
  link: (detto: string) => string,
) {
  if (inLista(k)) {
    const senza = lista(fm[LISTE[k]]).filter((v) => !e(v));
    if (valore === true) senza.push(link(""));
    if (senza.length) fm[LISTE[k]] = senza;
    else delete fm[LISTE[k]];
    return;
  }
  const tutti = lista(fm.rapporti),
    i = tutti.findIndex(e);
  const r = leggiRapporto(i < 0 ? "" : motivo(tutti[i]), scala);
  if (k === "confidenza") r.confidenza = numero(valore) ?? 0;
  else r.verso_di_voi = testo(valore);
  const detto = scriviRapporto(r);
  if (i < 0) {
    if (detto) tutti.push(link(detto));
  } else if (detto) tutti[i] = link(detto);
  else tutti.splice(i, 1);
  if (tutti.length) fm.rapporti = tutti;
  else delete fm.rapporti;
}
