import assert from "node:assert/strict";
import { test } from "node:test";
import { leggiMovimento, saldo, scriviMovimento, scriviSomme } from "../src/cuore/cassa";
import { leggiRegole } from "../src/cuore/regole";
import { peDi, puoSalire } from "../src/cuore/livelli";

const VALE = { mp: 1000, mo: 100, me: 50, ma: 10, mr: 1 };
const resta = (...righe: unknown[]) => scriviSomme(saldo(righe, VALE));

test("un movimento si legge come si scrive, e si riscrive uguale", () => {
  assert.deepEqual(leggiMovimento("+1.200 mo, bottino ([[Alla cala]])"), {
    quante: 1200,
    che: "mo",
    per: "bottino ([[Alla cala]])",
  });
  assert.deepEqual(leggiMovimento("30 monete d'argento per la barca"), { quante: 30, che: "ma", per: "per la barca" });
  assert.deepEqual(leggiMovimento("-5 corone"), { quante: -5, che: "corone", per: "" });
  assert.equal(leggiMovimento("la barca"), null);
  assert.equal(leggiMovimento("0 mo"), null);
  for (const r of ["+1.200 mo, bottino ([[Alla cala]])", "-30 mo"])
    assert.equal(scriviMovimento(leggiMovimento(r)!), r);
});
test("il totale tiene separate le monete, e le cambia solo quando servono", () => {
  assert.equal(resta("+200 mo", "+15 ma", "-30 mo"), "170 mo, 15 ma");
  assert.equal(resta("+2 mo", "-5 ma"), "1 mo, 5 ma");
  assert.equal(resta("+2 mo", "-5 mr"), "1 mo, 9 ma, 5 mr");
  assert.equal(resta("+1 mp", "-3 mo"), "7 mo");
  assert.equal(resta("+3 mo", "+3 ma", "-1 mo"), "2 mo, 3 ma");
  assert.equal(resta("+10 mo", "-30 mo"), "-20 mo");
  assert.equal(resta("+10 mo", "-10 mo"), "");
  assert.equal(resta("scritta male", "+3 mo"), "3 mo");
  // Senza un gioco che dica quanto valgono, ognuna fa da sé.
  assert.equal(scriviSomme(saldo(["+10 corone", "-3 soldi"], {})), "10 corone, -3 soldi");
});
test("i punti esperienza dicono quando si sale", () => {
  const regole = leggiRegole({ crescita: [0, 300, 900, 2700] });
  assert.equal(peDi(regole, { livello: 2 }), 300);
  assert.equal(peDi(regole, { livello: 2, pe: "1.150" }), 1150);
  assert.equal(puoSalire(regole, { livello: 2, pe: 899 }), 0);
  assert.equal(puoSalire(regole, { livello: 2, pe: 900 }), 3);
  assert.equal(puoSalire(regole, { livello: 4, pe: 99999 }), 0);
  assert.equal(puoSalire(regole, { livello: 2 }), 0);
  assert.equal(puoSalire(leggiRegole({}), { livello: 2, pe: 900 }), 0);
});
