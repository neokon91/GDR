// I nomi di tipi, relazioni e campi, dal modello in YAML a TypeScript: uno scritto male nel codice non compila.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { format, resolveConfig } from "prettier";
import { base, profondo } from "./modello.mjs";

const qui = (x) => fileURLToPath(new URL(`../${x}`, import.meta.url));
const FILE = qui("src/cuore/entita.ts");

export async function entita() {
  const nomi = (k) => [...new Set([base(), profondo()].flatMap((x) => Object.keys(x[k] ?? {})))].sort();
  const unione = (nome, spiega, chiavi) =>
    `/** ${spiega} */\nexport type ${nome} = ${chiavi.map((x) => JSON.stringify(x)).join(" | ")};\n`;
  const testo = [
    "// Scritto da `npm run entita` a partire da dati/modello/ e dati/pacchetti/profondo.yaml: non si modifica a mano.",
    "// Un vault può averne altri, da `_gdr/tipi.yaml`: il codice nomina solo questi, gli altri li tratta tutti allo stesso modo.\n",
    unione("IdTipo", "I tipi di nota.", nomi("tipi")),
    unione("IdRelazione", "Le relazioni fra due note.", nomi("relazioni")),
    unione("ChiaveCampo", "I campi e gli assi, col nome che hanno nella nota.", [
      "genere",
      ...nomi("campi"),
      ...nomi("assi"),
    ]),
  ].join("\n");
  return format(testo, { ...(await resolveConfig(FILE)), filepath: FILE });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(FILE, await entita());
