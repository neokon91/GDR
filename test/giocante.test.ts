import { leggiRegole, SENZA_REGOLE } from "../src/cuore/regole";
import assert from "node:assert/strict";
import { test } from "node:test";
import { ricava } from "../src/cuore/giocante";

const regole = leggiRegole({ giocante: { dado_vita: { guerriero: 10, mago: 6 } } });
test("quello che manca a un giocante si ricava, quello che c'è non si tocca", () => {
  const tullia = { classe: "guerriero (campione)", livello: 3, destrezza: 14, costituzione: 13 };
  assert.deepEqual(ricava(regole, tullia), { pf_max: 25, pf: 25, iniziativa: 2, ca: 12, bc: 2 });
  assert.deepEqual(ricava(regole, { ...tullia, ca: 18, iniziativa: 0 }), { pf_max: 25, pf: 25, bc: 2 });
  assert.equal(ricava(regole, { ...tullia, pf: 9 }).pf, undefined);
  assert.equal(ricava(regole, { ...tullia, pf_max: 30 }).pf, 30);
  // Con due classi i dadi vita differiscono e i punti ferita non sono calcolati.
  assert.equal("pf_max" in ricava(regole, { ...tullia, classe: "guerriero 2, mago 1" }), false);
  assert.deepEqual(ricava(SENZA_REGOLE, tullia), {});
});
