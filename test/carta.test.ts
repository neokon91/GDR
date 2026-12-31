import assert from "node:assert/strict";
import { test } from "node:test";
import { carta, tappe } from "../src/cuore/carta";

const base = { immagine: "x.png", larga: 200, alta: 100, luoghi: [], viaggio: [], qui: null };

test("sulla mappa dei giocatori stanno luoghi, strada e dove sono", () => {
  const h = carta({
    ...base,
    luoghi: [
      { x: 0.25, y: 0.5, nome: "Bra <b>", dove: "#p1" },
      { x: 0.9, y: 0.1, nome: "Karr" },
    ],
    viaggio: [
      { x: 0.25, y: 0.5 },
      { x: 0.25, y: 0.5 },
      { x: 0.9, y: 0.1 },
    ],
    qui: { x: 0.9, y: 0.1 },
  });
  assert.ok(h.includes('href="#p1" style="left:25%;top:50%">'));
  // I caratteri speciali sono codificati e i nomi privi di pagina non sono interattivi.
  assert.ok(!h.includes("Bra <b>") && /<b [^>]*style="left:90%;top:10%">/.test(h));
  assert.ok(h.includes('points="25,50 90,10"'));
  assert.ok(h.includes("<em"));
});

test("senza viaggio né posto resta la mappa", () => {
  const h = carta(base);
  assert.ok(!h.includes("<svg") && !h.includes("<em"));
  // Una sola tappa non genera un percorso.
  assert.ok(!carta({ ...base, viaggio: [{ x: 0.1, y: 0.1 }] }).includes("<svg"));
});

test("tornare in un posto conta, fermarcisi no; due nomi vicini non si coprono", () => {
  const a = { x: 0.1, y: 0.1 },
    b = { x: 0.5, y: 0.5 };
  assert.equal(tappe([a, a, b, b, a]).length, 3);
  const lati = (n: number) => {
    const luoghi = Array.from({ length: n }, (_, i) => ({ x: 0.3 + i / 100, y: 0.5, nome: "Un nome lungo" }));
    return [...carta({ ...base, luoghi }).matchAll(/<b class="(\w+)/g)].map((x) => x[1]);
  };
  assert.deepEqual(lati(2), ["su", "giu"]);
  assert.ok(lati(8).includes("muto"));
});
