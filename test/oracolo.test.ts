import assert from "node:assert/strict";
import { test } from "node:test";
import { risponde } from "../src/cuore/oracolo";

test("il caso risponde sì quante volte deve, e una su cinque con un «ma»", () => {
  for (const quanto of [25, 50, 75]) {
    const tutte = Array.from({ length: 100 }, (_, i) => risponde(i + 1, quanto)),
      conta = (r: RegExp) => tutte.filter((x) => r.test(x)).length;
    assert.equal(conta(/^Sì/), quanto);
    assert.equal(conta(/ma$/), 20);
    assert.equal(conta(/anche/), 20);
  }
  assert.deepEqual(
    [1, 50, 51, 100].map((n) => risponde(n, 50)),
    ["Sì, e anche di più", "Sì, ma", "No, ma", "No, e anche peggio"],
  );
});
