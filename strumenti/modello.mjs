// Il modello dati letto dai suoi file, per gli strumenti: gli stessi di `src/cuore/modello-base.ts`, senza un ordine.
import { readdirSync, readFileSync } from "node:fs";
import { basename } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

const leggi = (x) => parse(readFileSync(fileURLToPath(new URL(`../dati/${x}`, import.meta.url)), "utf8"));
const TIPI = fileURLToPath(new URL("../dati/modello/tipi", import.meta.url));
export const base = () => ({
  ...leggi("modello/campi.yaml"),
  ...leggi("modello/assi.yaml"),
  ...leggi("modello/relazioni.yaml"),
  tipi: Object.fromEntries(readdirSync(TIPI).map((f) => [basename(f, ".yaml"), leggi(`modello/tipi/${f}`)])),
});
export const profondo = () => leggi("pacchetti/profondo.yaml");
