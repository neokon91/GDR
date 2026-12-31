import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const file = (dir: string): string[] =>
  readdirSync(dir).flatMap((x) => {
    const via = join(dir, x);
    return statSync(via).isDirectory() ? file(via) : [via];
  });

test("il cuore non conosce Obsidian, né i servizi, né le viste", () => {
  const fuori = file("src/cuore").filter((f) =>
    /from "(?:obsidian|preact[^"]*|(?:\.\.\/)+(?:servizi|viste|finestre|main)[^"]*)"/.test(readFileSync(f, "utf8")),
  );
  assert.deepEqual(fuori, []);
});

/** I servizi che aprono ancora una finestra da soli. L'elenco si può solo accorciare: gli altri rispondono a chi chiede. */
const APRONO = ["atlas", "contenuti", "esagoni", "legami", "note", "pacchi", "pagine", "qui", "schede", "scontri"];
test("i servizi non dipendono dalle viste, e quelli che aprono finestre non aumentano", () => {
  const di = (cosa: string) =>
    file("src/servizi")
      .filter((f) => new RegExp(`from "(?:\\.\\./)+${cosa}/`).test(readFileSync(f, "utf8")))
      .map((f) => f.replace(/^.*\/|\.tsx?$/g, ""))
      .sort();
  assert.deepEqual(di("finestre"), [...APRONO, "tempo"]);
  assert.deepEqual(di("viste"), []);
});

test("nessuna espressione guarda all'indietro: sugli iPhone con iOS precedente al 16.4 fermerebbe tutto il plugin", () => {
  const con = file("src").filter((f) => /\(\?<[=!]/.test(readFileSync(f, "utf8")));
  assert.deepEqual(con, []);
});
