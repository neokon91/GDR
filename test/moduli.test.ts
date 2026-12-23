import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { riesce, tira } from "../src/cuore/dadi";
import { rendi, rendiCompleto } from "../src/cuore/modelli";
import { leggiModello, leggiModulo } from "../src/cuore/modello";

const BASE = readFileSync("dati/tipi.yaml", "utf8");

test("i moduli sono integri e i loro tiri tirano", () => {
  const m = leggiModello(BASE, null, []);
  for (const f of readdirSync("dati/moduli")) {
    const guai: string[] = [],
      mod = leggiModulo(readFileSync(`dati/moduli/${f}`, "utf8"), f, guai)!;
    assert.deepEqual(guai, [], f);
    assert.ok(tira(mod.dado), f);
    for (const [tipo, prove] of Object.entries(mod.tiri)) {
      assert.ok(m.tipi.some((t) => t.id === tipo));
      const dati = Object.fromEntries((mod.campi[tipo] ?? []).map((c) => [c.chiave, c.tipo === "numero" ? 12 : "1d8"]));
      for (const p of prove) {
        assert.ok(tira(rendiCompleto(p.formula, dati)!), p.nome);
        if (p.riesce) assert.notEqual(riesce(5, rendiCompleto(p.riesce, dati)), null);
      }
    }
    for (const s of Object.values(mod.schede)) assert.doesNotThrow(() => rendi(s, {}));
  }
});

test("l'iniziativa di D&D usa il bonus se c'è, altrimenti la Destrezza", () => {
  const f = leggiModulo(readFileSync("dati/moduli/dnd55.yaml", "utf8"), "dnd", [])!.tiri.personaggio!.find(
    (t) => t.nome === "Iniziativa",
  )!.formula;
  assert.equal(rendiCompleto(f, { iniziativa: 12, destrezza: 10 }), "1d20+12");
  assert.equal(rendiCompleto(f, { iniziativa: 0, destrezza: 14 }), "1d20+0");
  assert.equal(rendiCompleto(f, { destrezza: 14 }), "1d20+2");
  assert.equal(rendiCompleto(f, {}), null);
});

test("un modulo con un modello rotto perde solo quello, e dice perché", () => {
  const guai: string[] = [];
  const m = leggiModulo(
    `id: x\ncampi: { personaggio: { vigore: { tipo: numero } } }\nschede: { personaggio: "{{#if vigore}}{{vigore}" }\ntiri: { personaggio: [{ nome: Male, formula: "1d20{{mod vigor}}" }, { nome: Bene, formula: "1d20{{mod vigore}}" }] }`,
    "x.yaml",
    guai,
  )!;
  assert.deepEqual([m.schede.personaggio, m.tiri.personaggio!.map((t) => t.nome)], ["", ["Bene"]]);
  assert.equal(guai.length, 2);
});
