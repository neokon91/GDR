import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { leggiModulo } from "../src/cuore/modello";
import { forse, leggiRegole, SENZA_REGOLE } from "../src/cuore/regole";

const file = (id: string) => readFileSync(`dati/moduli/${id}.yaml`, "utf8");

test("le regole dei moduli di serie si leggono senza guai", () => {
  for (const id of ["dnd55", "cairn"]) {
    const guai: string[] = [];
    const m = leggiModulo(file(id), id, guai)!;
    assert.deepEqual(guai, []);
    assert.equal(m.regole.monete.mo, 100);
  }
  assert.equal(SENZA_REGOLE.sfida, null);
  assert.deepEqual(SENZA_REGOLE.botteghe, []);
});
test("una regola scritta male si dice, e il resto vale", () => {
  const guai: string[] = [];
  const r = leggiRegole(
    {
      monet: { mo: 1 },
      crescita: [0, 300, 200],
      rivendita: 50,
      rarita: { raro: "tanto", comune: "1.000" },
      botteghe: { pescheria: { parole: ["pesc"] }, fabbro: { rige: ["arma"], nomi: ["ascia"] } },
      sfida: { nomi: ["facile", "dura"], livelli: { "1": [50, 100], "2": [100] } },
    },
    "casa.yaml",
    guai,
  );
  assert.deepEqual(guai, [
    "casa.yaml, regole: «monet» non è riconosciuto. Forse «monete»?",
    "casa.yaml, regole: crescita: i punti devono salire da un livello all'altro",
    "casa.yaml, regole: rivendita: è una parte del prezzo, da 0 a 1",
    "casa.yaml, regole: botteghe, pescheria: mancano le «righe» o i «nomi» di quello che vende",
    "casa.yaml, regole: botteghe, fabbro: «rige» non è riconosciuto. Forse «righe»?",
    "casa.yaml, regole: rarita, «raro»: «tanto» non è un numero",
    "casa.yaml, regole: sfida, livello 2: servono 2 numeri, uno per facile, dura",
  ]);
  assert.deepEqual([r.rivendita, r.rarita, r.sfida!.livelli], [1, { comune: 1000 }, { "1": [50, 100] }]);
  assert.equal(forse("habitat", ["habitat"]), "habitat");
  assert.equal(forse("draghi", ["monete", "danni"]), "");
});
test("le regole della casa cambiano solo quello che nominano", () => {
  const guai: string[] = [];
  const m = leggiModulo(
    file("dnd55"),
    "dnd55",
    guai,
    `modifica: dnd55
regole:
  rivendita: 0.3
  mai_in_vendita: []
  botteghe:
    fabbro: { quante: 3 }
    pescheria: { nome: Pescheria, parole: [pesc], nomi: [rete, razione] }
  habitat:
    vulcano: [salamandra, magmin]
`,
  )!;
  assert.deepEqual(guai, []);
  const { regole: r } = m;
  assert.deepEqual([r.rivendita, r.mai_in_vendita, r.influenza!.cd], [0.3, [], 15]);
  const fabbro = r.botteghe.find((b) => b.id === "fabbro")!;
  assert.ok(fabbro.quante === 3 && fabbro.righe.length > 4);
  assert.ok(r.botteghe.some((b) => b.nome === "Pescheria") && r.habitat.vulcano && r.habitat.foresta);
});
