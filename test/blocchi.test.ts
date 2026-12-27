import assert from "node:assert/strict";
import { test } from "node:test";
import { aggiungi, aggiungiRiga, leggiBlocco, scriviBlocco, bloccoSano, proprietaRotte } from "../src/cuore/blocchi";

const NOTA =
  "---\ntipo: sessione\n---\nprima\n\n```gdr-sessione\n# mio commento\nscene:\n  - testo: Il molo # qui\n    fatta: false\n```\n\ndopo ``` strano\n";

test("un'azione cambia solo il suo blocco", () => {
  const y = scriviBlocco(NOTA, "sessione", (d) => d.setIn(["scene", 0, "fatta"], true));
  assert.equal(y.replace("fatta: true", "fatta: false"), NOTA);
  const z = scriviBlocco(y, "sessione", (d) => aggiungi(d, "note", 'Dice: "no" # davvero\n``` ciao'));
  assert.deepEqual(leggiBlocco(z, "sessione")?.note, ['Dice: "no" # davvero\n``` ciao']);
  assert.ok(z.endsWith("dopo ``` strano\n") && z.includes("# mio commento"));
});

test("blocco vuoto, assente o rotto", () => {
  const v = "```gdr-sessione\n```\n";
  assert.equal(
    scriviBlocco(v, "sessione", (d) => aggiungi(d, "note", "a")),
    "```gdr-sessione\nnote:\n  - a\n```\n",
  );
  assert.equal(
    scriviBlocco("ciao", "sessione", (d) => d.set("a", 1)),
    "ciao",
  );
  const rotto = "```gdr-sessione\na: [1\n```\n";
  assert.equal(
    scriviBlocco(rotto, "sessione", (d) => d.set("a", 1)),
    rotto,
  );
  assert.throws(() => leggiBlocco(rotto, "sessione"));
});

test("una riga in fondo a una tabella, senza chiudere il blocco per sbaglio", () => {
  const t = "```gdr-tabella\nPioggia\n```\ndopo\n";
  assert.equal(aggiungiRiga(t, "tabella", "```Nebbia"), "```gdr-tabella\nPioggia\nNebbia\n```\ndopo\n");
  assert.equal(aggiungiRiga("```gdr-tabella\n```", "tabella", "a $& b"), "```gdr-tabella\na $& b\n```");
  assert.equal(aggiungiRiga("ciao", "tabella", "a"), "ciao");
});

test("un blocco rotto dice la riga, e a chi raccoglie da molte note non dice niente", () => {
  const nota = "```gdr-sessione\nscene: [aperta\n  x: : y\n```\n";
  assert.throws(() => leggiBlocco(nota, "sessione"), /verificare la riga \d/);
  assert.deepEqual(bloccoSano(nota, "sessione"), {});
  assert.deepEqual(bloccoSano("niente", "sessione"), {});
});

test("si sa a quale riga le proprietà di una nota sono scritte male", () => {
  assert.equal(proprietaRotte("---\ntipo: personaggio\nin_breve: uno: due\n---\nTesto"), 3);
  assert.equal(proprietaRotte('---\ntipo: personaggio\nin_breve: "uno: due"\n---\n'), 0);
  assert.equal(proprietaRotte("Testo\n---\na: b: c\n---\n"), 0);
  assert.equal(proprietaRotte(""), 0);
});
