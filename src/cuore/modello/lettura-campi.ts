/** @file Lettura e validazione di campi e assi dal vocabolario YAML. */
import { nomeAttuale } from "../migrazioni";
import { lista, oggetto, testo, type Dati } from "../valori";
import { ID, RISERVATE } from "./chiavi";
import type { Campo } from "./tipi";

const TIPI_CAMPO = new Set(["testo", "numero", "si_no", "scelta", "scelte", "lista", "righe", "coppie", "voci"]);
const DI_UN_CAMPO = new Set([
  "etichetta",
  "tipo",
  "opzioni",
  "libera",
  "segreto",
  "in",
  "aiuto",
  "base",
  "per",
  "da",
  "poli",
  "segno",
  "pannello",
]);
/** Campi di un tipo. Quelli del vocabolario sono citati per nome e possono essere adattati, ma non cambiare tipo. */
export function campi(v: unknown, dove: string, guai: string[], vocabolario: Dati = {}): Campo[] {
  const out: Campo[] = [];
  for (const [chiave, x] of Object.entries(oggetto(v))) {
    const comune = oggetto(vocabolario[chiave]),
      suo = oggetto(x),
      c = { ...comune, ...suo },
      tipo = testo(c.tipo) || "testo";
    if (chiave in vocabolario && tipo !== (testo(comune.tipo) || "testo")) {
      guai.push(
        `${dove}.${chiave}: nel vocabolario è «${testo(comune.tipo) || "testo"}»; per un'altra forma usa un altro nome`,
      );
      continue;
    }
    // Errore più comune: virgola in un'etichetta priva di virgolette.
    for (const k of Object.keys(c))
      if (!DI_UN_CAMPO.has(k))
        guai.push(`${dove}.${chiave}: «${k}» non è valido in questa posizione. Verificare le virgolette`);
    if (!ID.test(chiave) || RISERVATE.has(chiave)) {
      guai.push(`${dove}: il campo «${chiave}» ha un nome non valido o riservato`);
      continue;
    }
    if (!TIPI_CAMPO.has(tipo)) {
      guai.push(
        `${dove}.${chiave}: tipo «${tipo}» sconosciuto (testo, numero, si_no, scelta, scelte, lista, righe, coppie, voci)`,
      );
      continue;
    }
    const opzioni = Array.isArray(c.opzioni)
      ? c.opzioni
          .map(testo)
          .filter(Boolean)
          .map((x) => ({ valore: x, nome: x }))
      : Object.entries(oggetto(c.opzioni)).map(([valore, nome]) => ({ valore, nome: testo(nome) || valore }));
    if ((tipo === "scelta" || tipo === "scelte") && !opzioni.length) {
      guai.push(`${dove}.${chiave}: una scelta vuole le sue opzioni`);
      continue;
    }
    const poli = lista(c.poli).map(testo);
    if (poli.length && (poli.length !== 2 || opzioni.length !== GRADINI))
      guai.push(`${dove}.${chiave}: fra due poli ci vogliono ${GRADINI} gradini`);
    out.push({
      chiave,
      etichetta: testo(c.etichetta) || chiave,
      tipo: tipo as Campo["tipo"],
      opzioni,
      libera: c.libera === true,
      segreto: c.segreto === true,
      gruppo: testo(c.in),
      aiuto: testo(c.aiuto),
      base: Array.isArray(c.base) ? c.base.map(testo) : c.base === true,
      per: lista(c.per).map(testo).filter(Boolean),
      da: testo(c.da).replace(/[^.]+$/, nomeAttuale),
      poli: poli.length === 2 && opzioni.length === GRADINI ? poli : [],
      asse: false,
      generi: {},
      segno: c.segno === "passi" || c.segno === "spunta" ? c.segno : "",
      pannello: testo(c.pannello),
    });
  }
  return out;
}

const GRADINI = 5;
/** Assi di un tipo, dal vocabolario con gli adattamenti previsti. Sono scale da 1 a 5, riservate al master. */
export function assi(v: unknown, dove: string, guai: string[], vocabolario: Dati): Campo[] {
  const grezzi = Object.entries(oggetto(v)).flatMap(([chiave, x]) => {
    const a = { ...oggetto(vocabolario[chiave]), ...oggetto(x) };
    const poli = lista(a.poli).map(testo),
      gradi = lista(a.gradi).map(testo);
    if (poli.length !== 2 || gradi.length !== GRADINI) {
      guai.push(`${dove}, asse «${chiave}»: servono 2 poli e ${GRADINI} gradi`);
      return [];
    }
    const campo = {
      etichetta: testo(a.etichetta) || poli.join(" – "),
      tipo: "scelta",
      opzioni: Object.fromEntries(gradi.map((g, i) => [i + 1, g])),
      poli,
      segreto: a.segreto !== false,
      per: a.per,
    };
    return [[chiave, campo] as const];
  });
  return campi(Object.fromEntries(grezzi), dove, guai).map((c) => {
    const generi: Campo["generi"] = {};
    for (const [g, x] of Object.entries(oggetto(oggetto(oggetto(v)[c.chiave]).generi))) {
      // Gli adattamenti riguardano di norma i livelli, in alcuni casi anche gli estremi.
      const gradi = (Array.isArray(x) ? x : lista(oggetto(x).gradi)).map(testo),
        poli = Array.isArray(x) ? [] : lista(oggetto(x).poli).map(testo);
      if (gradi.length === GRADINI && (!poli.length || poli.length === 2))
        generi[g] = { gradi, poli: poli.length ? poli : c.poli };
      else guai.push(`${dove}, asse «${c.chiave}»: per «${g}» servono ${GRADINI} gradi`);
    }
    return { ...c, asse: true, generi };
  });
}
