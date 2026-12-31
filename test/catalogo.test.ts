import assert from "node:assert/strict";
import { test } from "node:test";
import { cerca, conDadi, intuito, leggiRaccolta } from "../src/cuore/catalogo";

test("catalogo: si legge, si cerca, i dadi si tirano", () => {
  const f = (x: object) =>
    JSON.stringify({
      formato: "gdr-contenuti",
      versione: 1,
      id: "x",
      voci: [
        { id: "a", nome: "Città", riga: "GS 1", genere: "M" },
        { id: "b", nome: "Alta città" },
        { id: "a", nome: "doppia" },
      ],
      ...x,
    });
  const r = leggiRaccolta(f({}), "x.json");
  assert.equal(r.voci.length, 2);
  assert.deepEqual(
    cerca(r.voci, "citta").map((v) => v.id),
    ["a", "b"],
  );
  assert.deepEqual(
    cerca(r.voci, "gs 1").map((v) => v.id),
    ["a"],
  );
  for (const k of ["{", f({ formato: "" }), f({ versione: 2 }), f({ id: "../x" }), f({ voci: [] })])
    assert.throws(() => leggiRaccolta(k, "x"));
  assert.equal(
    conDadi("*Tiro per colpire in mischia:* +4, portata 1,5 m. *Colpito:* 5 (1d6 + 2) danni; `dado: 1d4`"),
    "*Tiro per colpire in mischia:* `dado: 1d20+4`, portata 1,5 m. *Colpito:* 5 (`dado: 1d6 + 2`) danni; `dado: 1d4`",
  );
});

test("un nome cominciato si completa solo se non ci sono dubbi", () => {
  const classi = ["Barbaro", "Bardo", "Guerriero", "Mago", "Umano", "Mezzelfo", "Elfo"];
  assert.equal(intuito(classi, "guer"), "Guerriero");
  assert.equal(intuito(classi, "MAGO"), "Mago");
  assert.equal(intuito(classi, "bar"), "bar");
  assert.equal(intuito(classi, "m"), "m");
  assert.equal(intuito(classi, "Artefice"), "Artefice");
});
