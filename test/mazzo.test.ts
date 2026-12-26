import assert from "node:assert/strict";
import { test } from "node:test";
import { carteDi, corpo, dividi, paginaCarte } from "../src/cuore/mazzo";

const carta = { nome: "Spada <b>", riga: "arma, rara", testo: "Brilla.", immagine: "", colore: "#123456" };

test("un testo lungo continua su un'altra carta, senza perdere niente", () => {
  assert.deepEqual(dividi("Corto.", 1000), ["Corto."]);
  const lungo = Array.from({ length: 60 }, (_, i) => `Frase numero ${i} di questo incantesimo.`).join(" ");
  const parti = dividi(lungo, 600, 900);
  assert.ok(parti.length > 1 && parti.every((x) => x.length <= 900));
  assert.equal(parti.join(" ").replace(/\s+/g, " "), lungo);
  assert.ok(corpo(100, false) > corpo(1000, false));
  assert.ok(carteDi({ ...carta, testo: lungo })[0]!.includes("<small>1/"));
});

test("nove carte per foglio, e di chi sono i testi si dice", () => {
  const h = paginaCarte(
    "Carte",
    Array.from({ length: 10 }, () => carta),
    ["Testi CC-BY."],
  );
  assert.equal(h.split("<main>").length - 1, 2);
  assert.equal(h.split("<article").length - 1, 10);
  assert.equal(h.split("Testi CC-BY.").length - 1, 2);
  assert.ok(!h.includes("Spada <b>"));
});
