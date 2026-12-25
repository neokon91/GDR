import assert from "node:assert/strict";
import { test } from "node:test";
import { albero } from "../src/cuore/famiglia";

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
