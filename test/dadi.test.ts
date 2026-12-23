import assert from "node:assert/strict";
import { test } from "node:test";
import { racconta, riesce, tira } from "../src/cuore/dadi";

test("dadi", () => {
  assert.equal(tira("2d6+3", () => 0.999)?.totale, 15);
  assert.equal(tira("d20", () => 0)?.totale, 1);
  assert.equal(tira("1d6 - 1d4 + 2", () => 0)?.totale, 2);
  let i = 0;
  const v = [0, 0.5, 0.9, 0.2];
  const t = tira("4d6kh3", () => v[i++]!)!;
  assert.equal(t.totale, 4 + 6 + 2);
  assert.equal(racconta(t), "(1) + 4 + 6 + 2");
  for (const f of ["", "ciao", "3", "2d", "d1", "2d6x", "999d6", "2d6 3", "1d20+", "2d63d4"])
    assert.equal(tira(f), null, f);
  assert.equal(riesce(12, "<= 12"), true);
  assert.equal(riesce(13, "<= 12"), false);
  assert.equal(riesce(1, ""), null);
});
