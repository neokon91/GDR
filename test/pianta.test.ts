import assert from "node:assert/strict";
import { test } from "node:test";
import { conStanzeScritte, notaDellaScena, nuove, stanzeDiAtlas } from "../src/cuore/pianta";
import { stanze } from "../src/cuore/stanze";

// Come la scrive il generatore di Atlas 0.24, in italiano.
const NOTA = `# Mulino sommerso

## 1

Uscite: 2 porte a est e sud. Terreno: Statua.

## 9 · Stanza del boss

Uscite: gradini che salgono a est. Terreno: Piattaforma, 10 ft di altezza e Pilastro ×4.

## B2

Uscite: una porta a nord.
`;

test("da un dungeon di Atlas vengono le stanze, col loro numero e in metri", () => {
  const s = stanzeDiAtlas(NOTA);
  assert.deepEqual(
    s.map((x) => [x.numero, x.nome]),
    [
      ["1", "Stanza 1"],
      ["9", "Stanza del boss"],
      ["B2", "Stanza B2"],
    ],
  );
  assert.match(s[1]!.pianta, /Piattaforma, 3 m di altezza/);
  assert.deepEqual(
    nuove(s, stanze({ stanze: [{ numero: "1", nome: "Atrio" }] })).map((x) => x.numero),
    ["9", "B2"],
  );
});

test("quello che si scrive delle stanze torna nella nota di Atlas, e solo lì", () => {
  const tutte = stanze({
    stanze: [
      { numero: "1", nome: "Atrio", vista: "Acqua alle caviglie", nasconde: "Una botola" },
      { numero: "9", nome: "Stanza del boss", bottino: "40 mo" },
      { nome: "Senza numero", vista: "x" },
    ],
  });
  const una = conStanzeScritte(NOTA.replace("## 9", "Appunto mio.\n\n## 9"), tutte);
  assert.match(
    una,
    /^## 1\n\nUscite: 2 porte.*\n\nAppunto mio\.\n\n%%gdr:[^%]*%%\n\*\*Atrio\*\*\n\nAcqua alle caviglie/m,
  );
  assert.match(una, /## 9 · Stanza del boss\n\n.*\n\n%%gdr:[^%]*%%\n\*Tesoro:\* 40 mo\n%%\/gdr%%/);
  assert.equal(conStanzeScritte(una, tutte), una);
  // Rileggerla non raccoglie quello che ci abbiamo messo noi.
  assert.doesNotMatch(stanzeDiAtlas(una)[0]!.pianta, /Atrio|gdr/);
  const vuote = stanze({ stanze: stanzeDiAtlas(NOTA) });
  assert.equal(conStanzeScritte(conStanzeScritte(NOTA, tutte), vuote), NOTA);
});

test("si riconosce solo una scena generata", () => {
  const scena = (pins: object) => JSON.stringify({ state: { objects: { pins } } });
  assert.equal(
    notaDellaScena(scena({ a: { id: "pin_dungeon_1", notePath: "x/notes/Mulino.md#1" } })),
    "x/notes/Mulino.md",
  );
  assert.equal(notaDellaScena(scena({ a: { id: "pin_1", notePath: "Mulino.md" } })), null);
  assert.equal(notaDellaScena("rotto"), null);
});
