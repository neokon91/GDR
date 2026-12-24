import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { stadio } from "../src/cuore/crescita";
import { leggiModello } from "../src/cuore/modello";

const BASE = readFileSync("dati/tipi.yaml", "utf8"),
  PROFONDO = readFileSync("dati/pacchetti/profondo.yaml", "utf8");

test("una voce cresce col testo, o con le risposte", () => {
  const v = { testo: 0, frase: false, risposte: 0, legami: 0 };
  assert.equal(stadio(v), "abbozzo");
  assert.equal(stadio({ ...v, frase: true }), "abbozzo");
  assert.equal(stadio({ ...v, frase: true, risposte: 3 }), "voce");
  assert.equal(stadio({ ...v, testo: 250 }), "voce");
  assert.equal(stadio({ ...v, testo: 5000 }), "voce");
  assert.equal(stadio({ testo: 1500, frase: true, risposte: 0, legami: 3 }), "approfondita");
});

test("domande e note da aggiungere si leggono, e quelle sbagliate si segnalano", () => {
  const guai: string[] = [];
  const modello = leggiModello(BASE, null, guai, [PROFONDO]);
  assert.deepEqual(guai, []);
  for (const id of ["luogo", "personaggio", "fazione"]) {
    const t = modello.tipi.find((t) => t.id === id)!;
    assert.ok(t.voce && t.voce.domande[0]?.campo === "in_breve" && t.voce.aggiungi.length > 2, id);
  }
  const altri: string[] = [];
  leggiModello(
    BASE,
    "tipi:\n  luogo:\n    voce:\n      domande: { boh: Che? }\n      aggiungi:\n        X: { tipo: personaggio, relazione: guida }",
    altri,
    [PROFONDO],
  );
  assert.ok(altri.some((g) => g.includes("«boh»")));
  assert.ok(altri.some((g) => g.includes("«X»")));
});
