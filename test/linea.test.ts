import assert from "node:assert/strict";
import { test } from "node:test";
import { incorsia, scala } from "../src/cuore/linea";

test("la linea del tempo accorcia i vuoti e tiene l'ordine", () => {
  const s = scala([0, 365000, 365001, 365030], 365);
  assert.ok(s.x(0) < s.x(365000) && s.x(365000) < s.x(365001) && s.x(365001) < s.x(365030));
  // Gli intervalli lunghi sono compressi, con l'indicazione degli anni.
  assert.ok(s.larga < 600);
  assert.deepEqual(
    s.salti.map((x) => x.anni),
    [1000],
  );
  // Un giorno intermedio è posizionato tra quelli adiacenti; all'esterno, ai bordi.
  assert.ok(s.x(200000) > s.x(0) && s.x(200000) < s.x(365000));
  assert.equal(s.x(-5), 0);
  assert.equal(s.x(999999), s.larga);
  assert.equal(scala([], 365).larga, 0);
});

test("due nomi vicini vanno su corsie diverse", () => {
  const x = (g: number) => g * 10,
    m = (giorno: number) => ({ giorno, largo: 50, cosa: giorno });
  const { posti, corsie } = incorsia([m(0), m(1), m(8)], x);
  assert.equal(corsie, 2);
  assert.deepEqual(
    posti.map((p) => p.corsia),
    [0, 1, 0],
  );
});
