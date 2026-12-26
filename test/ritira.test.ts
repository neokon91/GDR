import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { genera, leggiGeneratori, ritira } from "../src/cuore/generatori";

const tutti = leggiGeneratori(readFileSync("dati/generatori.yaml", "utf8")).filter((g) => g.nome);
test("ritirare un pezzo cambia quello e lascia il resto", () => {
  let n = 0;
  const dal = (k: string) => `${k}${++n}`;
  for (const g of tutti) {
    const prima = genera(g, dal);
    for (const quale of ["titolo", ...Object.keys(g.campi)]) {
      const dopo = ritira(prima, quale, dal),
        colonne = (m: string) => Object.keys(g.colonne).filter((k) => m.includes(`{${k}}`)),
        sue = colonne(quale === "titolo" ? g.titolo : g.campi[quale]!);
      for (const [k, m] of Object.entries(g.campi))
        if (k !== quale && !colonne(m).some((c) => sue.includes(c)))
          assert.equal(dopo.campi[k], prima.campi[k], `${g.id} ${quale} ${k}`);
      if (quale !== "titolo" && !colonne(g.titolo).some((c) => sue.includes(c)))
        assert.equal(dopo.titolo, prima.titolo);
      if (sue.length === 1 && g.colonne[sue[0]!]!.length > 3)
        assert.notEqual(dopo.usciti[sue[0]!], prima.usciti[sue[0]!]);
    }
  }
});
