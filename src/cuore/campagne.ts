/**
 * @file Valori specifici di una campagna, sovrapposti a quelli comuni del mondo e conservati nella nota della
 * campagna.
 */
import { destinazione, motivo } from "./modello";
import { lista, numero, testo, type Dati } from "./valori";

/** Campi specifici di una campagna. */
export const DEL_GRUPPO = ["atteggiamento", "confidenza", "svelata", "mappa_svelata", "svelato", "compagno"] as const;
export type DelGruppo = (typeof DEL_GRUPPO)[number];
export const delGruppo = (k: string): k is DelGruppo => (DEL_GRUPPO as readonly string[]).includes(k);
/** Elenchi di collegamenti: note pubblicate, mappe pubblicate, indizi trovati, compagni di viaggio. */
export const LISTE = {
  svelata: "svelate",
  mappa_svelata: "mappe_svelate",
  svelato: "scoperti",
  compagno: "compagni",
} as const;
export const inLista = (k: DelGruppo): k is keyof typeof LISTE => k in LISTE;
/** Campi del mondo trasferiti alla prima campagna creata. */
export const DAL_MONDO = [
  "ruolo_gruppo",
  "aggancio",
  "argomenti_esclusi",
  "argomenti_fuori_scena",
  "cassa",
  "aggiunte",
  "tracce",
];

type Rapporto = { atteggiamento: string; confidenza: number; altro: string[] };
/** Dettaglio di una relazione: «[[Ilda|ostile, influenza 3, da quando ha bruciato il mulino]]». */
export function leggiRapporto(detto: string, scala: string[]): Rapporto {
  const r: Rapporto = { atteggiamento: "", confidenza: 0, altro: [] };
  for (const pezzo of detto.split(",").map((x) => x.trim())) {
    const n = /^influenza (\d+)$/i.exec(pezzo);
    if (n) r.confidenza = Number(n[1]);
    else if (!r.atteggiamento && scala.includes(pezzo.toLowerCase())) r.atteggiamento = pezzo.toLowerCase();
    else if (pezzo) r.altro.push(pezzo);
  }
  return r;
}
export const scriviRapporto = (r: Rapporto): string =>
  [r.atteggiamento, r.confidenza ? `influenza ${r.confidenza}` : "", ...r.altro].filter(Boolean).join(", ");

/** Valori della campagna per ogni nota, indicizzati con la chiave restituita da `trova`. */
export function delleNote(fm: Dati, scala: string[], trova: (link: string) => string | null): Map<string, Dati> {
  const out = new Map<string, Dati>();
  const metti = (v: unknown, d: Dati) => {
    const chi = trova(destinazione(v));
    if (chi) out.set(chi, { ...out.get(chi), ...d });
  };
  for (const v of lista(fm.rapporti)) {
    const r = leggiRapporto(motivo(v), scala);
    metti(v, {
      ...(r.atteggiamento && { atteggiamento: r.atteggiamento }),
      ...(r.confidenza && { confidenza: r.confidenza }),
    });
  }
  for (const [campo, elenco] of Object.entries(LISTE)) for (const v of lista(fm[elenco])) metti(v, { [campo]: true });
  return out;
}

/**
 * Scrive nella campagna il valore di una nota. `e` riconosce i collegamenti alla nota, `link` ne crea uno con il
 * dettaglio.
 */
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
  else r.atteggiamento = testo(valore);
  const detto = scriviRapporto(r);
  if (i < 0) {
    if (detto) tutti.push(link(detto));
  } else if (detto) tutti[i] = link(detto);
  else tutti.splice(i, 1);
  if (tutti.length) fm.rapporti = tutti;
  else delete fm.rapporti;
}
