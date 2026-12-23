import assert from "node:assert/strict";
import { test } from "node:test";
import { riassumi, voci } from "../src/cuore/sessione";

test("il riassunto dice solo quello che è stato spuntato", () => {
  const dati = {
    scene: [{ testo: "Il molo", fatta: true }, "Il faro"],
    segreti: [{ testo: "SEGRETO", svelato: false }],
  };
  assert.deepEqual(
    voci(dati.scene, "fatta").map((v) => [v.testo, v.si, v.semplice]),
    [
      ["Il molo", true, false],
      ["Il faro", false, true],
    ],
  );
  const r = riassumi("Sessione 1", dati, ["Sangue sulle reti"]);
  assert.ok(
    r.includes("Il molo") && r.includes("Sangue sulle reti") && !r.includes("Il faro") && !r.includes("SEGRETO"),
  );
});
