import assert from "node:assert/strict";
import { test } from "node:test";
import { estratto, mettiLink, nominati } from "../src/cuore/ricerca";
import { albero, gruppi } from "../src/cuore/sfoglia";

const NOTA = `---
tipo: personaggio
in_breve: "Ostessa di Pozzoalto"
si_trova_in:
  - "[[Il mulino secco]]"
---

\`\`\`gdr-scheda
\`\`\`

Tiene la chiave del mulino secco. Ne parla solo con [[Ilda Renner|Ilda]], perché teme Casa Tarsi.
Ogni sera conta i secchi.
`;

test("la ricerca legge il testo e la frase, non i legami né il tipo", () => {
  assert.match(estratto(NOTA, "chiave mulino")!, /^Tiene la chiave del mulino/);
  assert.equal(estratto(NOTA, "ostéssa"), "Ostessa di Pozzoalto");
  // Le parole cercate possono trovarsi in righe diverse.
  assert.ok(estratto(NOTA, "ostessa secchi"));
  assert.equal(estratto(NOTA, "personaggio"), null);
  assert.equal(estratto(NOTA, "drago"), null);
  assert.equal(estratto(NOTA, " "), null);
  const lunga = estratto(`${"parola ".repeat(60)}tesoro ${"coda ".repeat(60)}`, "tesoro")!;
  assert.match(lunga, /^… .*tesoro.* …$/);
  assert.ok(lunga.length < 200);
});

test("i nomi scritti senza link si riconoscono, e un clic ne fa uno", () => {
  const nomi = ["Il mulino secco", "Mulino secco", "Casa Tarsi", "Ilda Renner", "Ilda", "Pozzoalto", "Sera", "Tar"];
  assert.deepEqual(nominati(NOTA, nomi), ["Mulino secco", "Casa Tarsi"]);
  assert.deepEqual(nominati("Pozzoalto Vecchio brucia", ["Pozzoalto", "Pozzoalto Vecchio"]), ["Pozzoalto Vecchio"]);
  assert.match(mettiLink(NOTA, "Casa Tarsi", "Casa Tarsi"), /teme \[\[Casa Tarsi\]\]\./);
  assert.match(mettiLink(NOTA, "Mulino secco", "Mulino secco"), /del \[\[Mulino secco\|mulino secco\]\]\. Ne/);
  // Proprietà e collegamenti esistenti sono esclusi.
  assert.equal(mettiLink(NOTA, "Pozzoalto", "Pozzoalto"), NOTA);
  assert.deepEqual(nominati("Che cos'è C++ (nuovo)?", ["C++ (nuovo)"]), ["C++ (nuovo)"]);
});

test("i luoghi stanno uno dentro l'altro, e un giro in tondo non fa sparire niente", () => {
  const padre: Record<string, string> = { locanda: "paese", paese: "valle", a: "b", b: "a", c: "a" };
  const r = albero(["valle", "paese", "locanda", "a", "b", "c"], (x) => padre[x] ?? null);
  assert.deepEqual(r.map((x) => x.cosa).sort(), ["a", "b", "c", "valle"]);
  assert.equal(r.find((x) => x.cosa === "valle")!.figli[0]!.figli[0]!.cosa, "locanda");
  const g = gruppi([1, 2, 3], (x) => (x === 2 ? [] : x === 3 ? ["b", "a"] : ["b"]), String);
  assert.deepEqual(
    g.map((x) => [x.chiave, x.cose]),
    [
      ["a", [3]],
      ["b", [1, 3]],
      [null, [2]],
    ],
  );
});
