import assert from "node:assert/strict";
import { test } from "node:test";
import { conta, leggiScena } from "../src/cuore/scena";

test("da una mappa di Atlas si legge chi è a terra e chi è ferito", () => {
  const t = (name: string, current?: number, max = 11) => ({
    kind: "character",
    name,
    statblockPath: `Creature/${name}.md`,
    ...(current !== undefined && { hp: { current, max } }),
  });
  const scena = JSON.stringify({
    state: {
      objects: {
        tokens: { a: t("Bandito", 0), b: t("Bandito", 11), c: t("Capo", 30, 52), d: t("Ombra"), e: { kind: "prop" } },
      },
      initiative: { entries: [{ tokenId: "d", isDefeated: true }] },
    },
  });
  const p = leggiScena(scena);
  assert.equal(p.length, 4);
  assert.deepEqual(
    conta(p).map((x) => [x.nome, x.quanti, x.caduti, x.ferito]),
    [
      ["Bandito", 2, 1, ""],
      ["Capo", 1, 0, "30 PF su 52"],
      ["Ombra", 1, 1, ""],
    ],
  );
  assert.deepEqual(leggiScena("rotto"), []);
});
