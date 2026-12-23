import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { rendi, rendiCompleto } from "../src/cuore/modelli";
import { leggiModulo } from "../src/cuore/modello";

test("modelli: Markdown, senza accesso al codice e senza numeri inventati", () => {
  assert.equal(rendi("{{nome}} {{mod 16}} {{mod 7}}", { nome: "[[A&B]]" }), "[[A&B]] +3 -2");
  assert.equal(rendiCompleto("1d20{{mod forza}}", {}), null);
  assert.equal(rendiCompleto("<= {{for}}", { for: 12 }), "<= 12");
  assert.equal(rendiCompleto("{{danno}}", {}), null);
  assert.ok(!/function|native/.test(rendi("{{constructor}}{{__proto__}}{{constructor.constructor}}", {})));
});

test("una scheda con valori mancanti non inventa e non lascia pezzi a metà", () => {
  const s = leggiModulo(readFileSync("dati/moduli/cairn.yaml", "utf8"), "cairn", [])!.schede.personaggio!;
  assert.equal(rendi(s, { for: 12, pf: 4 }), "**FOR** 12 · **DES** \u2014 · **VOL** \u2014 · **PF** 4/\u2014");
});
