import assert from "node:assert/strict";
import { test } from "node:test";
import { leggiRovescia, pausa, quantoResta, scriviResta } from "../src/cuore/conto-alla-rovescia";
import { aggiusta } from "../src/cuore/dadi";
import { comeFinisce, nuovaProva, proveLunghe, raccontaProva } from "../src/cuore/prove";

test("una prova lunga finisce coi successi o coi fallimenti", () => {
  assert.deepEqual(nuovaProva("Fuga sui tetti 4/2"), { nome: "Fuga sui tetti", servono: 4, concessi: 2 });
  assert.deepEqual(nuovaProva("Rituale"), { nome: "Rituale", servono: 3, concessi: 3 });
  const di = (si: number, no: number) => proveLunghe([{ nome: "Fuga", servono: 4, concessi: 2, si, no }])[0]!;
  assert.deepEqual([di(3, 1), di(4, 1), di(1, 2)].map(comeFinisce), [null, true, false]);
  assert.equal(raccontaProva(di(4, 1)), "Fuga: ci riescono, ma non senza intoppi");
  assert.deepEqual(proveLunghe([{ servono: 2 }, "x"]), []);
});
test("una torcia si legge, si ferma e riparte da dov'era", () => {
  assert.deepEqual(leggiRovescia("Torcia 60"), { nome: "Torcia", minuti: 60 });
  assert.deepEqual(leggiRovescia("10 min"), { nome: "Tempo", minuti: 10 });
  assert.equal(leggiRovescia("Torcia"), null);
  const r = { id: "1", nome: "T", minuti: 1, fino: 61_000, resta: 60_000 },
    ferma = pausa(r, 31_000);
  assert.deepEqual(
    [quantoResta(ferma, 999_999), pausa(ferma, 100_000).fino, quantoResta(r, 99_000)],
    [30_000, 130_000, 0],
  );
  assert.equal(scriviResta(61_200), "1:02");
});
test("un aiuto diventa dadi, valore o totale, secondo il gioco", () => {
  assert.equal(aggiusta("5d6s6", "", 2).formula, "7d6s6");
  assert.equal(aggiusta("2d6s6", "", -5).formula, "1d6s6");
  assert.equal(aggiusta("1d100", "<= 55", -20).condizione, "<= 35");
  assert.equal(aggiusta("1d20+3", "", -2).formula, "1d20+3-2");
});
