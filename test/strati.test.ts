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
