import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { leggiFiltro } from "../src/cuore/filtro";
import { CAMPI, migra, MODELLO } from "../src/cuore/migrazioni";
import { finito, leggiModello } from "../src/cuore/modello";
import { BASE } from "../src/cuore/modello-base";
import { cambiaBlocchi, cambiaValore } from "../src/cuore/rinomina";

const cambia = (d: string) => (d === "Aster" ? "Porto d'Aster" : null);

test("gli assi con un nome contrario al loro verso cambiano chiave, e tengono il valore", () => {
  assert.deepEqual(migra({ tipo: "fazione", segretezza: 1, tradizione: "4", durezza: 5 }, 6), {
    tipo: "fazione",
    durezza: 5,
    notorieta: 1,
    innovazione: 4,
  });
  // Un testo con lo stesso nome appartiene all'utente; una nota aggiornata non è riscritta.
  assert.equal(migra({ tradizione: "Si brucia un fantoccio" }, 6), null);
  assert.equal(migra({ segretezza: 1 }, 7), null);
  assert.equal(MODELLO, 8);
});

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

test("una nota passa solo dai passi che le mancano, e l'originale non si tocca", () => {
  const passi = [
    (fm: Record<string, unknown>) => {
      if ("mossa" in fm) fm.progetti = [fm.mossa];
      delete fm.mossa;
    },
    (fm: Record<string, unknown>) => void (fm.visto = true),
  ];
  const fm = { tipo: "fazione", mossa: "prende il porto" };
  assert.deepEqual(migra(fm, 6, undefined, passi), { tipo: "fazione", progetti: ["prende il porto"], visto: true });
  assert.deepEqual(migra(fm, 7, undefined, passi), { ...fm, visto: true });
  assert.equal(migra(fm, 8, undefined, passi), null);
  assert.equal(migra(fm, MODELLO), null);
  assert.ok("mossa" in fm);
});

test("un legame finito si riconosce da come è scritto", () => {
  const passata = (d: string) => d !== "2000";
  assert.deepEqual(
    [
      "ex capitano",
      "capitano, fino al 1015",
      "capitano, fino al 2000",
      "esperto",
      "capitano",
      "re, dal 790 al 805",
      "dal 790 al 2000",
    ].map((m) => finito(m, passata)),
    [true, true, false, false, false, true, false],
  );
});

test("le chiavi rinominate conservano valore e posizione, e non toccano i campi dei moduli", () => {
  const fm = { tipo: "personaggio", vuole: "tornare a casa", sa: "dov'è il varco", ruolo: "oste", nomi: ["Ada"] };
  assert.deepEqual(Object.entries(migra(fm, 7, new Set(["nomi"]))!), [
    ["tipo", "personaggio"],
    ["obiettivo", "tornare a casa"],
    ["informazioni", "dov'è il varco"],
    ["ruolo", "oste"],
    ["nomi", ["Ada"]],
  ]);
  // Un valore già presente con il nome nuovo non viene sovrascritto.
  assert.equal(migra({ vuole: "a", obiettivo: "b" }, 7), null);
});

test("ogni chiave rinominata porta a un campo del modello, e non ne nasconde un altro", () => {
  const guai: string[] = [],
    m = leggiModello(BASE, null, guai, [readFileSync("dati/pacchetti/profondo.yaml", "utf8")]),
    campi = new Set(m.tipi.flatMap((t) => t.campi.map((c) => c.chiave)));
  for (const [prima, dopo] of Object.entries(CAMPI)) {
    assert.ok(campi.has(dopo), dopo);
    assert.ok(!campi.has(prima), prima);
  }
  assert.deepEqual(guai, []);
});

test("le estensioni e i filtri scritti con i nomi precedenti restano validi", () => {
  const guai: string[] = [],
    m = leggiModello(
      BASE,
      "tipi:\n  personaggio:\n    campi:\n      vuole: { etichetta: Scopo }\n    sezioni:\n      Piani: [vuole, mossa]\n",
      guai,
    ),
    t = m.tipi.find((x) => x.id === "personaggio")!;
  assert.deepEqual(guai, []);
  assert.equal(t.campi.find((c) => c.chiave === "obiettivo")!.etichetta, "Scopo");
  assert.deepEqual(t.sezioni.find((s) => s.titolo === "Piani")!.campi, ["obiettivo", "prossima_mossa"]);
  const f = leggiFiltro({ tipo: "fazione", dove: [{ campo: "verso_di_voi", valore: "ostile" }], mostra: ["mossa"] });
  assert.equal(f.dove[0]!.campo, "atteggiamento");
  assert.deepEqual(f.mostra, ["prossima_mossa"]);
});
