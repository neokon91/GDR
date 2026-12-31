import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const FOGLI = "src/stile";
const fogli = readdirSync(FOGLI)
  .sort()
  .map((f) => ({ f, css: readFileSync(join(FOGLI, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "") }));
const file = (dir: string): string[] =>
  readdirSync(dir).flatMap((x) => {
    const via = join(dir, x);
    return statSync(via).isDirectory() ? file(via) : [via];
  });
const codice = [...file("src"), ...file("dati/modello")]
  .filter((f) => /\.(tsx?|yaml)$/.test(f))
  .map((f) => readFileSync(f, "utf8"))
  .join("\n");

test("il foglio di stile non ha regole per classi che nessuno usa", () => {
  // `gdr-con-${x}` comprende tutte le classi con quel prefisso; per `gdr-${x}` la parola deve comparire nel codice.
  const composte = [...codice.matchAll(/(gdr-[\w-]+-)\$\{/g)].map((m) => m[1]!);
  const usata = (c: string) =>
    new RegExp(`${c}(?![\\w-])`).test(codice) ||
    composte.some((x) => c.startsWith(x)) ||
    new RegExp(`(?<![\\w-])${c.slice("gdr-".length)}(?![\\w-])`).test(codice);
  const classi = new Set(fogli.flatMap(({ css }) => css.match(/(?<=\.)gdr-[\w-]+/g) ?? []));
  assert.deepEqual(
    [...classi].filter((c) => !usata(c)),
    [],
  );
});

test("una classe è definita in un file solo: due componenti non possono chiamarsi allo stesso modo", () => {
  const dove = new Map<string, Set<string>>();
  for (const { f, css } of fogli)
    for (const [, c] of css.matchAll(/^(?:\.gdr )?\.(gdr-[\w-]+) \{/gm))
      dove.set(c!, (dove.get(c!) ?? new Set()).add(f));
  assert.deepEqual(
    [...dove].filter(([, x]) => x.size > 1).map(([c, x]) => `${c}: ${[...x].join(", ")}`),
    [],
  );
});
