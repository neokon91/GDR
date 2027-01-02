/** @file Relazioni viste da una nota: etichette, ordine e sezioni. */
import { periodo } from "../vita";
import { aParte } from "./campi";
import type { Campo, Modello, Relazione, Tipo } from "./tipi";

/** Etichetta di una relazione per il tipo e la direzione indicati. */
export function nomeDa(r: Relazione, tipo: string, inversa: boolean): string {
  const suo = r.per[tipo] ?? r;
  return inversa ? suo.inversa : suo.etichetta;
}

/** Indica se il motivo descrive un rapporto concluso: «ex capitano», «guardia, fino al 1015», «re, dal 790 all'805». */
export function finito(motivo: string, passata: (data: string) => boolean): boolean {
  if (/^ex\b/i.test(motivo)) return true;
  // Senza «fino», il periodo è riconosciuto solo se termina con un numero.
  const { al } = periodo(motivo);
  if (al) return passata(al);
  const fine = /\bfino a(?:l|ll'|llo|lla|i)?\s*(.+)$/i.exec(motivo)?.[1];
  return !!fine && passata(fine);
}

/** Relazione vista da uno dei due estremi, con la relativa etichetta. */
export type Verso = { relazione: Relazione; inversa: boolean; nome: string };
/** Chiave di una relazione nelle sezioni, con `-` se inversa. Le relazioni reciproche hanno una sola chiave. */
export const chiaveLegame = (r: Relazione, inversa: boolean): string =>
  (inversa && r.etichetta !== r.inversa ? "-" : "") + r.id;
/** Ordine di una relazione: prima quelle in evidenza, poi secondo le sezioni. */
export function postoLegame(t: Tipo, chiave: string): number {
  const ordine = [...t.scheda.legami, ...t.sezioni.flatMap((a) => a.relazioni)];
  const i = ordine.indexOf(chiave);
  return i < 0 ? ordine.length : i;
}

/** Campi divisi per sezione, nell'ordine del tipo; i restanti sono raccolti sotto `altro`. */
export function perSezione(t: Tipo, tutti: Campo[], altro = "Altri dettagli"): { titolo: string; campi: Campo[] }[] {
  const campi = tutti.filter((c) => !aParte(c));
  const nominati = new Set(t.sezioni.flatMap((a) => a.campi));
  return [
    ...t.sezioni.map((a) => ({
      titolo: a.titolo,
      campi: a.campi.flatMap((k) => campi.find((c) => c.chiave === k) ?? []),
    })),
    { titolo: altro, campi: campi.filter((c) => !nominati.has(c.chiave)) },
  ].filter((x) => x.campi.length);
}

/** Relazioni possibili tra due tipi, nelle due direzioni. */
export function relazioniFra(m: Modello, da: string, a: string): Verso[] {
  const out: Verso[] = [];
  for (const relazione of m.relazioni) {
    const dritta = relazione.da.includes(da) && relazione.a.includes(a);
    if (dritta) out.push({ relazione, inversa: false, nome: nomeDa(relazione, da, false) });
    // Le relazioni simmetriche sono proposte una sola volta.
    if (relazione.da.includes(a) && relazione.a.includes(da) && !(dritta && relazione.etichetta === relazione.inversa))
      out.push({ relazione, inversa: true, nome: nomeDa(relazione, a, true) });
  }
  // Ordine per pertinenza rispetto al tipo che scrive la relazione.
  const t = m.tipi.find((x) => x.id === da);
  const posto = (v: Verso) => (t ? postoLegame(t, chiaveLegame(v.relazione, v.inversa)) : 0);
  return out.sort((x, y) => posto(x) - posto(y));
}
