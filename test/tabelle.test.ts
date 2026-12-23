import assert from "node:assert/strict";
import { test } from "node:test";
import { leggiTabella, tiraTabella } from "../src/cuore/tabelle";

test("tabelle: pesi, dadi dentro la voce, rimandi che non girano in tondo", () => {
  assert.deepEqual(
    leggiTabella("- Pioggia\n3x Nebbia\n\n# nota\n2 lupi").map((r) => [r.testo, r.da, r.a]),
    [
      ["Pioggia", 1, 1],
      ["Nebbia", 2, 4],
      ["2 lupi", 5, 5],
    ],
  );
  assert.equal(
    tiraTabella(
      "{2d4+1} lupi e {boh}",
      () => null,
      () => 0,
    )!.testo,
    "3 lupi e {boh}",
  );
  const t: Record<string, string> = { A: "[[B]]", B: "[[A]]", C: "oro" };
  assert.equal(
    tiraTabella(
      "[[C]]",
      (n) => t[n] ?? null,
      () => 0,
    )!.testo,
    "oro",
  );
  assert.ok(
    tiraTabella(
      "[[A]]",
      (n) => t[n] ?? null,
      () => 0,
    ),
  );
  assert.equal(
    tiraTabella(
      "[[Manca]]",
      () => null,
      () => 0,
    )!.testo,
    "[[Manca]]",
  );
  assert.equal(
    tiraTabella("\n", () => null),
    null,
  );
});
