import { readdirSync, readFileSync } from "node:fs";
import { parse } from "yaml";
import { leggiGeneratori, type Generatore, type Spunti } from "../src/cuore/generatori";

/** Tutti i generatori pronti, con gli spunti da cui pescano. */
export function leggiTutti(): Generatore[] {
  const spunti = parse(readFileSync("dati/spunti.yaml", "utf8")) as Spunti;
  return readdirSync("dati/generatori")
    .sort()
    .flatMap((f) => leggiGeneratori(readFileSync(`dati/generatori/${f}`, "utf8"), spunti));
}
