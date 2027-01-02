/** @file Unione di due definizioni YAML. */
import { lista, type Dati } from "../valori";

/** Unisce due oggetti YAML: le mappe per chiave, gli estremi delle relazioni per somma, il resto per sostituzione. */
export function fondi(a: Dati, b: Dati): Dati {
  const out: Dati = { ...a };
  for (const [k, v] of Object.entries(b)) {
    const x = out[k];
    out[k] =
      ["da", "a", "unico", "esclude"].includes(k) && Array.isArray(x)
        ? [...new Set([...lista(x), ...lista(v)])]
        : v && x && typeof v === "object" && typeof x === "object" && !Array.isArray(v) && !Array.isArray(x)
          ? fondi(x as Dati, v as Dati)
          : v;
  }
  return out;
}
