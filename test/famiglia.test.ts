import assert from "node:assert/strict";
import { test } from "node:test";
import { albero, stendi } from "../src/cuore/famiglia";

test("l'albero mette ognuno nella sua generazione, una volta sola", () => {
  // nonna -> madre -> (lei, fratello); lei + lui -> figlia -> nipote
  const figli: Record<string, string[]> = {
    nonna: ["madre"],
    madre: ["lei", "fratello"],
    lei: ["figlia"],
    lui: ["figlia"],
    figlia: ["nipote"],
  };
  const a = albero<string>("lei", {
    figli: (x) => figli[x] ?? [],
    genitori: (x) => Object.keys(figli).filter((g) => figli[g]!.includes(x)),
    amati: () => [],
  });
  assert.deepEqual(a, {
    nonni: ["nonna"],
    genitori: ["madre"],
    fratelli: ["fratello"],
    compagni: ["lui"],
    figli: ["figlia"],
    nipoti: ["nipote"],
  });
  assert.equal(albero<string>("solo", { figli: () => [], genitori: () => [], amati: () => ["x"] }), null);
});

test("l'albero steso mette i figli sotto i genitori e nessuno sopra un altro", () => {
  const figli: Record<string, string[]> = {
    nonno: ["madre", "zio"],
    nonna: ["madre", "zio"],
    madre: ["lei", "fratello", "sorella"],
    padre: ["lei", "fratello", "sorella"],
    lei: ["figlia", "figlio"],
    lui: ["figlia", "figlio"],
    figlia: ["nipote"],
  };
  const genitori = (x: string) => Object.keys(figli).filter((g) => figli[g]!.includes(x)),
    a = albero<string>("lei", { figli: (x) => figli[x] ?? [], genitori, amati: () => [] })!,
    m = { larga: 100, alta: 100, aria: 16, salto: 40 },
    s = stendi("lei", a, genitori, m),
    di = (x: string) => s.carte.find((c) => c.chi === x)!;
  assert.equal(s.carte.length, 11);
  for (const [i, c] of s.carte.entries())
    for (const d of s.carte.slice(i + 1)) assert.ok(c.y !== d.y || Math.abs(c.x - d.x) >= 115.8, `${c.chi} ${d.chi}`);
  assert.ok(di("nonno").y < di("madre").y && di("madre").y < di("lei").y && di("lei").y < di("figlia").y);
  assert.equal(di("lui").x - di("lei").x, 116);
  // Una coppia per ogni due genitori: nonni, genitori, loro.
  assert.equal(s.fili.filter((f) => f.che === "coppia").length, 3);
  assert.equal(s.fili.filter((f) => f.che === "discende").length, 7);
  assert.ok(Math.min(...s.carte.map((c) => c.x)) === 0);
});
