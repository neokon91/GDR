import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { classeTema, conTema, TEMA_INIZIALE, TEMI } from "../src/cuore/temi";

const css = readFileSync("src/stile/28-temi.css", "utf8");
const colori = (id: string, modo: string) => {
  const blocco =
    new RegExp(`\\.${classeTema(id)}\\.theme-${modo} \\{([^}]*--color-base-00[^}]*)\\}`).exec(css)?.[1] ?? "";
  return Object.fromEntries([...blocco.matchAll(/--([\w-]+): (#[0-9a-f]{6})/g)].map((m) => [m[1]!, m[2]!]));
};
const luce = (c: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const x = parseInt(c.slice(i, i + 2), 16) / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrasto = (a: string, b: string) => {
  const [x, y] = [luce(a), luce(b)].sort((m, n) => n - m) as [number, number];
  return (x + 0.05) / (y + 0.05);
};

test("ogni tema si legge, di giorno e di notte", () => {
  for (const { id } of TEMI.filter((t) => t.id))
    for (const modo of ["light", "dark"]) {
      const c = colori(id, modo);
      const almeno = (sopra: string, sotto: string, quanto: number) => {
        const v = contrasto(c[sopra]!, c[sotto]!);
        assert.ok(v >= quanto, `${id} ${modo}: ${sopra} su ${sotto} ha contrasto ${v.toFixed(2)}`);
      };
      for (const foglio of ["color-base-00", "color-base-20"]) {
        almeno("color-base-100", foglio, 7);
        almeno("color-base-70", foglio, 4.5);
        almeno("text-accent", foglio, 4.5);
      }
      almeno("text-on-accent", "interactive-accent", 4.5);
      almeno("text-on-accent", "interactive-accent-hover", 4.5);
      if (id === "contrasto") almeno("color-base-30", "color-base-00", 4.5);
    }
});

test("cambiare tema toglie quello di prima e lascia il resto", () => {
  assert.deepEqual(conTema(["theme-dark", "gdr-tema-bosco", "gdr-app"], "brace"), [
    "theme-dark",
    "gdr-app",
    "gdr-tema-brace",
  ]);
  assert.deepEqual(conTema(["theme-dark", "gdr-tema-bosco"], ""), ["theme-dark"]);
  assert.deepEqual(conTema(["theme-dark"], "tolto-in-futuro"), ["theme-dark"]);
  assert.ok(classeTema(TEMA_INIZIALE));
});
