import assert from "node:assert/strict";
import { test } from "node:test";
import { migra, MODELLO } from "../src/cuore/migrazioni";
import { finito } from "../src/cuore/modello";
import { cambiaBlocchi, cambiaValore } from "../src/cuore/rinomina";

const cambia = (d: string) => (d === "Aster" ? "Porto d'Aster" : null);

test("rinominare aggiorna i link in una frase, negli elenchi e lascia stare gli altri", () => {
  const fm = { mossa: "corrompe [[Aster|la città]] e [[Voss]]", dentro: { a: ["[[Aster#Moli]]", 3] }, n: 1 };
  assert.deepEqual(cambiaValore(fm, cambia), {
    mossa: "corrompe [[Porto d'Aster|la città]] e [[Voss]]",
    dentro: { a: ["[[Porto d'Aster#Moli]]", 3] },
    n: 1,
  });
  const fermo = { a: ["[[Voss]]"] };
  assert.equal(cambiaValore(fermo, cambia), fermo);
});

test("nei blocchi il nome nuovo non rompe lo YAML, e la prosa resta a Obsidian", () => {
  const nota =
    "Testo [[Aster]].\n\n```gdr-stanze\nstanze:\n  # nota mia\n  - nome: '[[Aster]]'\n```\n\n```gdr-tabella\n[[Aster]]\n```\n\n```js\n[[Aster]]\n```\n";
  const x = cambiaBlocchi(nota, cambia);
  assert.ok(x.startsWith("Testo [[Aster]]."));
  assert.ok(x.includes("# nota mia"));
  assert.ok(/nome: .*\[\[Porto d''?Aster\]\]/.test(x), x);
  assert.ok(x.includes("```gdr-tabella\n[[Porto d'Aster]]\n"));
  assert.ok(x.includes("```js\n[[Aster]]\n"));
});

test("una nota vecchia si aggiorna, una nuova resta com'è", () => {
  assert.ok(MODELLO >= 2);
  assert.deepEqual(migra({ tipo: "personaggio", giocante: true, eta: 3 }, 1), {
    tipo: "personaggio",
    genere: "giocante",
    eta: 3,
  });
  assert.equal(migra({ tipo: "personaggio", genere: "comparsa" }, 1), null);
  assert.equal(migra({ tipo: "personaggio", giocante: true }, MODELLO), null);
});

test("un legame finito si riconosce da come è scritto", () => {
  const passata = (d: string) => d !== "2000";
  assert.deepEqual(
    ["ex capitano", "capitano, fino al 1015", "capitano, fino al 2000", "esperto", "capitano"].map((m) =>
      finito(m, passata),
    ),
    [true, true, false, false, false],
  );
});
