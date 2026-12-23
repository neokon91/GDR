import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { controlla, rendi, rendiCompleto } from "../src/cuore/modelli";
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

test("un trattino scritto dall'utente è suo, non un valore che manca", () => {
  assert.equal(rendiCompleto("{{danno}}", { danno: "1d6 \u2014 1d4" }), "1d6 \u2014 1d4");
  assert.equal(rendi("{{a}}/{{b}}", { a: 1 }), "1/\u2014");
});

test("un modello si controlla prima di giocarci", () => {
  const campi = ["forza", "danno"];
  assert.deepEqual(
    controlla("1d20{{mod forza}} {{#if danno includeZero=true}}{{segno danno}}{{else}}{{piu forza 2}}{{/if}}", campi),
    [],
  );
  assert.match(controlla("{{#if forza}}{{forza}", campi)[0]!, /errore di scrittura alla riga 1/);
  assert.match(controlla("{{mod forze}}", campi)[0]!, /«forze» non esiste/);
  assert.match(controlla("{{dimezza forza}}", campi)[0]!, /«dimezza» non è un aiutante/);
  assert.deepEqual(controlla("{{#each cose}}{{nome}}{{/each}}", ["cose"]), []);
});

test("gli aiutanti delle schede saltano quello che manca", () => {
  const m = '{{fila "CA" ca "Iniziativa" (segno iniziativa) "PF" (nota (su pf pf_max) dadi)}}';
  assert.equal(rendi(m, { ca: 16 }), "**CA** 16");
  assert.equal(rendi(m, { iniziativa: 0, pf: 4, pf_max: 9, dadi: "2d8" }), "**Iniziativa** +0 · **PF** 4/9 (2d8)");
  assert.equal(
    rendi("{{coppie abilita}}|{{coppie niente}}", { abilita: { Furtività: 6, Storia: -1 } }),
    "Furtività +6, Storia -1|",
  );
  assert.equal(
    rendi('{{voci "Azioni" a}}{{voci "Reazioni" b}}', { a: [{ nome: "Morso", testo: "+4" }] }),
    "### Azioni\n\n**Morso.** +4",
  );
});
