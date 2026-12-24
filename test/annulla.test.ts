import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { differenze, torna } from "../src/cuore/differenze";
import { dopo } from "../src/cuore/versioni";

test("annullare rimette i valori di prima, e non tocca quello che è cambiato di nuovo", () => {
  const prima = { ruolo: "spia", lista: ["a"], via: 1 },
    poi = { ruolo: "fabbro", lista: ["a", "b"], nuovo: true };
  const d = differenze(prima, poi);
  assert.equal(d.length, 4);
  const fm: Record<string, unknown> = structuredClone(poi);
  assert.equal(torna(fm, d), 0);
  assert.deepEqual(fm, prima);
  const altro: Record<string, unknown> = { ...poi, ruolo: "monaco" };
  assert.equal(torna(altro, d), 1);
  assert.deepEqual(altro, { ...prima, ruolo: "monaco" });
  assert.deepEqual(differenze(prima, structuredClone(prima)), []);
});

test("le versioni si confrontano per numero, e quelle del plugin combaciano", () => {
  assert.ok(dopo("0.10.0", "0.9.2") && dopo("v1.0.0", "0.9.9") && dopo("0.1.1", "0.1.0"));
  assert.ok(!dopo("0.1.0", "0.1.0") && !dopo("0.0.9", "0.1.0") && !dopo("boh", "0.1.0"));
  const m = JSON.parse(readFileSync("manifest.json", "utf8"));
  assert.equal(JSON.parse(readFileSync("package.json", "utf8")).version, m.version);
  assert.equal(JSON.parse(readFileSync("versions.json", "utf8"))[m.version], m.minAppVersion);
});
