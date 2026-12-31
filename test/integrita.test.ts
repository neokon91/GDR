import assert from "node:assert/strict";
import { test } from "node:test";
import {
  correggi,
  guasto,
  inFondo,
  leggiProprieta,
  originaleDi,
  scegliVersione,
  soloIn,
  unisci,
} from "../src/cuore/integrita";

test("le copie dei programmi di sincronizzazione si riconoscono, se la nota c'è ancora", () => {
  const ci = (p: string) => p === "Personaggi/Mara.md" || p === "Mara (la guardia).md";
  for (const copia of [
    "Personaggi/Mara.sync-conflict-20261231-101500-ABCDEFG.md",
    "Personaggi/Mara (Conflicted copy telefono 202612311015).md",
    "Personaggi/Mara (Andrea's conflicted copy 2026-12-31).md",
    "Personaggi/Mara (copia in conflitto di Andrea 2026-12-31).md",
  ])
    assert.equal(originaleDi(copia, ci), "Personaggi/Mara.md", copia);
  assert.equal(originaleDi("Mara (la guardia).md", ci), "");
  assert.equal(originaleDi("Personaggi/Tolo.sync-conflict-20261231-101500-ABCDEFG.md", ci), "");
  assert.equal(
    originaleDi("Eventi/Il conflitto.md", () => true),
    "",
  );
});

const nota = (fm: string) => `---\ntipo: personaggio\n${fm}\n---\n\nTesto: resta com'è\n`;
test("un guasto dice la riga, e se è uno solo si corregge", () => {
  assert.equal(guasto(nota("motto: Resta")), null);
  assert.equal(guasto("Una nota senza proprietà"), null);
  assert.equal(guasto("---\ntitolo: a: b\n---\nNon è nostra"), null);
  const casi: [string, string, unknown][] = [
    ["motto: Resta: sempre", "motto", "Resta: sempre"],
    ["motto: @tutti in piedi", "motto", "@tutti in piedi"],
    ['motto: "Resta', "motto", "Resta"],
    ["motto: 'Resta\nvuole: pace", "motto", "Resta"],
    ["amici:\n\t- Tolo", "amici", ["Tolo"]],
  ];
  for (const [fm, chiave, atteso] of casi) {
    const g = guasto(nota(fm));
    assert.ok(g && g.riga >= 3 && g.motivo, fm);
    const nuova = correggi(nota(fm));
    assert.ok(nuova, fm);
    assert.deepEqual(leggiProprieta(nuova)[chiave], atteso, fm);
    assert.ok(nuova.endsWith("---\n\nTesto: resta com'è\n"));
  }
  // Sono possibili due correzioni: la scelta spetta all'utente.
  for (const fm of ["<<<<<<< HEAD\nmotto: a\n=======\nmotto: b\n>>>>>>> altro", "motto: a\nmotto: b"]) {
    assert.ok(guasto(nota(fm)), fm);
    assert.equal(correggi(nota(fm)), null, fm);
  }
  assert.match(guasto("---\ntipo: luogo\nmotto: a\n\nTesto")!.motivo, /---/);
});

test("fra due versioni non unite se ne sceglie una", () => {
  const rotta = nota("<<<<<<< HEAD\nclima: umido\n=======\nclima: ventoso\n>>>>>>> telefono");
  assert.equal(scegliVersione(rotta, false), nota("clima: umido"));
  assert.equal(scegliVersione(rotta, true), nota("clima: ventoso"));
  assert.equal(inFondo("Testo\n\n```gdr-legami\n```\n", ["Altro"]), "Testo\n\nAltro\n\n```gdr-legami\n```\n");
  assert.equal(inFondo("Testo\n", ["Altro"]), "Testo\n\nAltro\n");
});

test("due versioni si uniscono senza perdere niente", () => {
  assert.deepEqual(unisci(["a"], ["a", "b"]), ["a", "b"]);
  assert.equal(unisci("", "nuovo"), "nuovo");
  assert.equal(unisci("mio", "tuo"), "mio");
  assert.deepEqual(soloIn("uno\ndue\n", "uno\n\ntre\n  due"), ["tre"]);
});
