import assert from "node:assert/strict";
import { test } from "node:test";
import { aTesta, pezziDiBottino } from "../src/cuore/bottino";

test("il bottino scritto come si parla diventa un pezzo per volta", () => {
  const nomi = (t: string) => pezziDiBottino(t).map((x) => x.nome);
  assert.deepEqual(nomi("200 mo, una spada d'argento e un elmo; l'anello di Voss."), [
    "200 mo",
    "Spada d'argento",
    "Elmo",
    "Anello di Voss",
  ]);
  assert.deepEqual(nomi("corda e rampino\n[[Oggetti/Lama, la vecchia|la lama]] e 30 mo"), [
    "30 mo",
    "Corda e rampino",
    "Lama, la vecchia",
  ]);
  assert.deepEqual(nomi("pozione, una pozione"), ["Pozione"]);
  assert.deepEqual(nomi("20 mo\n20 monete d'oro, 3 ma"), ["40 mo", "3 ma"]);
  assert.deepEqual(nomi("100 mo e la barca di Nereo"), ["100 mo", "Barca di Nereo"]);
  assert.deepEqual(nomi("30 monete d'oro e gioielli"), ["30 mo", "Gioielli"]);
  assert.deepEqual(nomi(""), []);
  // Una pietra «da 50 mo» è una pietra.
  assert.equal(pezziDiBottino("una gemma da 50 mo")[0]!.monete, undefined);
});
test("le monete si dividono, e il resto si dice", () => {
  assert.deepEqual(pezziDiBottino("1.200 mo")[0]!.monete, { quante: 1200, che: "mo" });
  assert.deepEqual(pezziDiBottino("50 monete d'argento")[0]!.monete, { quante: 50, che: "ma" });
  assert.equal(aTesta(200, 3), "66 a testa, ne restano 2");
  assert.equal(aTesta(90, 3), "30 a testa");
  assert.equal(aTesta(90, 1), "");
});
