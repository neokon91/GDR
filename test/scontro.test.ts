import assert from "node:assert/strict";
import { test } from "node:test";
import { cambiaQuanti, combattenti, leggiQuanti } from "../src/cuore/scontro";

test("scontro: chi c'è e quanti, anche coi dadi", () => {
  assert.deepEqual(leggiQuanti("Goblin x3"), { nome: "Goblin", quanti: "3" });
  assert.deepEqual(leggiQuanti("Goblin capo × 2d4 + 1"), { nome: "Goblin capo", quanti: "2d4+1" });
  assert.deepEqual(leggiQuanti("Lupo xd6"), { nome: "Lupo", quanti: "d6" });
  assert.deepEqual(leggiQuanti("Lupo x0"), { nome: "Lupo", quanti: "1" });
  assert.deepEqual(leggiQuanti(" Max "), { nome: "Max", quanti: "1" });
  assert.equal(leggiQuanti(" x3").nome, "");
  assert.equal(cambiaQuanti("3", 1), "4");
  assert.equal(cambiaQuanti("1", -1), "1");
  assert.equal(cambiaQuanti("2d4", 1), "2d4");
});

test("uno scontro scritto prima, coi turni, si legge ancora", () => {
  const cc = combattenti({
    round: 2,
    combattenti: [
      { id: "c1", nome: "Orco", iniziativa: 12, punti: 5 },
      { nome: "Topo", quanti: 4 },
    ],
  });
  assert.deepEqual(
    cc.map((c) => [c.nome, c.quanti]),
    [
      ["Orco", "1"],
      ["Topo", "4"],
    ],
  );
});
