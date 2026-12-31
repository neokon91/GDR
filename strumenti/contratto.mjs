/**
 * @file Registra in `test/contratto.json` i nomi del modello presenti nelle note degli utenti (tipi, generi, campi,
 * opzioni, relazioni, assi). I nomi non vengono mai rimossi: la rimozione richiede una migrazione. Con `--controlla`
 * segnala le differenze senza scrivere.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { base, profondo } from "./modello.mjs";

const qui = (x) => fileURLToPath(new URL(`../${x}`, import.meta.url));
const FILE = qui("test/contratto.json");
const opzioni = (c) => (Array.isArray(c?.opzioni) ? c.opzioni : Object.keys(c?.opzioni ?? {})).map(String);

/** Un nome per riga, per esempio `campo stato = vivo`: così una differenza si legge da sola. */
export function contratto() {
  const nomi = new Set();
  const campi = (cc, chi) => {
    for (const [k, c] of Object.entries(cc ?? {})) {
      nomi.add(`${chi} ${k}`);
      for (const o of opzioni(c)) nomi.add(`${chi} ${k} = ${o}`);
    }
  };
  for (const m of [base(), profondo()]) {
    campi(m.campi, "campo");
    for (const k of Object.keys(m.assi ?? {})) nomi.add(`asse ${k}`);
    for (const k of Object.keys(m.relazioni ?? {})) nomi.add(`relazione ${k}`);
    for (const [k, t] of Object.entries(m.tipi ?? {})) {
      nomi.add(`tipo ${k}`);
      for (const g of Object.keys(t?.generi ?? {})) nomi.add(`tipo ${k}, genere ${g}`);
      for (const [c, x] of Object.entries(t?.campi ?? {}))
        for (const o of opzioni(x)) nomi.add(`tipo ${k}, campo ${c} = ${o}`);
    }
  }
  for (const f of readdirSync(qui("dati/moduli"))) {
    const m = parse(readFileSync(qui(`dati/moduli/${f}`), "utf8"), { merge: true });
    for (const [tipo, cc] of Object.entries(m.campi ?? {})) campi(cc, `${m.id}, ${tipo}, campo`);
  }
  for (const f of readdirSync(qui("dati/aggiunte"))) nomi.add(`aggiunta ${f.replace(".yaml", "")}`);
  return [...nomi].sort();
}
export const scritto = () => (existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : []);
/** I nomi spariti e quelli non ancora scritti. */
export function confronta() {
  const [prima, ora] = [scritto(), contratto()].map((x) => new Set(x));
  return { mancano: [...prima].filter((x) => !ora.has(x)), nuovi: [...ora].filter((x) => !prima.has(x)) };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { mancano, nuovi } = confronta();
  if (process.argv.includes("--controlla")) {
    if (mancano.length)
      console.error(
        `Nomi che gli utenti hanno nelle note e che il modello non ha più:\n  ${mancano.join("\n  ")}\n` +
          "Aggiungere un passaggio a src/cuore/migrazioni.ts, poi togliere la riga da test/contratto.json.",
      );
    if (nuovi.length) console.error(`Nomi nuovi:\n  ${nuovi.join("\n  ")}\nEseguire \`npm run contract\`.`);
    process.exit(mancano.length + nuovi.length ? 1 : 0);
  }
  writeFileSync(FILE, JSON.stringify([...scritto(), ...nuovi].sort(), null, 2) + "\n");
}
