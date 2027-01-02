import { readdirSync, readFileSync } from "node:fs";
import { parse } from "yaml";
import { leggiGeneratori, type Generatore, type Spunti } from "../src/cuore/generatori";

/** Generatori predefiniti con i relativi suggerimenti. */
export function leggiTutti(): Generatore[] {
  const spunti = parse(readFileSync("dati/spunti.yaml", "utf8")) as Spunti;
  return readdirSync("dati/generatori")
    .sort()
    .flatMap((f) => leggiGeneratori(parse(readFileSync(`dati/generatori/${f}`, "utf8")), spunti));
}
