import assert from "node:assert/strict";
import { test } from "node:test";
import { combattenti, nomi, nuoviPunti, ordine, passa } from "../src/cuore/scontro";

test("scontro: ordine, turni che saltano chi è fuori, punti", () => {
  const cc = combattenti({
    combattenti: [
      { id: "a", nome: "Orco", iniziativa: 12 },
      { id: "b", nome: "Kara", gruppo: true, iniziativa: 12 },
      { id: "c", nome: "Topo", iniziativa: 18, fuori: true },
      { id: "d", nome: "Tardi" },
    ],
  });
  assert.deepEqual(
    ordine(cc).map((c) => c.id),
    ["c", "b", "a", "d"],
  );
  assert.deepEqual(passa(cc, "", 0), { turno: "b", round: 1 });
  assert.deepEqual(passa(cc, "d", 1), { turno: "b", round: 2 });
  assert.deepEqual(passa(cc, "b", 2, -1), { turno: "d", round: 1 });
  assert.deepEqual(passa(cc, "b", 1, -1), { turno: "b", round: 1 });
  assert.equal(
    passa(
      cc.map((c) => ({ ...c, fuori: true })),
      "a",
      1,
    ),
    null,
  );
  assert.equal(nuoviPunti(10, 12, "-15"), 0);
  assert.equal(nuoviPunti(10, 12, "+5"), 12);
  assert.equal(nuoviPunti(15, 12, "+5"), 15);
  assert.equal(nuoviPunti(undefined, 12, "-3"), 9);
  assert.equal(nuoviPunti(3, 12, "7"), 7);
  assert.equal(nuoviPunti(3, 12, "x"), null);
  assert.deepEqual(nomi("Goblin x3", ["Goblin 1"]), ["Goblin 2", "Goblin 3", "Goblin 4"]);
  assert.deepEqual(nomi("Kara", []), ["Kara"]);
  assert.deepEqual(nomi("Kara", ["Kara"]), ["Kara 1"]);
  assert.deepEqual(nomi(" x3", []), []);
});
