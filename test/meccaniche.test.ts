import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { lacune, type Guardata } from "../src/cuore/lacune";
import {
  avanza,
  caselle,
  conclude,
  consuma,
  gradino,
  inCorsoOra,
  leggiRiga,
  leggiRighe,
  perTappa,
  pesoAtteggiamento,
  PIENO,
  prossimaRitorsione,
  reazione,
  scriviRiga,
  soglia,
  sposta,
} from "../src/cuore/meccaniche";
import { migra } from "../src/cuore/migrazioni";
import { aParte, leggiModello, leggibile } from "../src/cuore/modello";

const BASE = readFileSync("dati/tipi.yaml", "utf8"),
  PROFONDO = readFileSync("dati/pacchetti/profondo.yaml", "utf8");

test("una riga si legge e si riscrive uguale, anche scritta a mano", () => {
  for (const s of ["Bruciano il molo", "[x] Bruciano il molo", "[2/6] Comprare il [[Porto]]"])
    assert.equal(scriviRiga(leggiRiga(s)), s);
  assert.deepEqual(leggiRiga("Comprare il porto", 6), {
    testo: "Comprare il porto",
    fatta: false,
    passi: 0,
    totali: 6,
  });
  assert.equal(leggiRiga("[9/6] Troppo").passi, 6);
  assert.equal(leggiRiga("[6/6] Fatto").fatta, true);
  assert.equal(leggiRiga("[X] Fatto").fatta, true);
  // Un link in testa non è un segno.
  assert.equal(leggiRiga("[[Porto]] brucia").testo, "[[Porto]] brucia");
  assert.deepEqual(
    leggiRighe(["", null, "[ ] uno"]).map((r) => r.testo),
    ["uno"],
  );
  assert.equal(prossimaRitorsione({ ritorsioni: ["[x] minacce", "un incendio"] }), "un incendio");
});

test("i tiri coprono tutti i risultati", () => {
  assert.deepEqual([pesoAtteggiamento("ostile"), pesoAtteggiamento("alleato"), pesoAtteggiamento("")], [-2, 2, 0]);
  assert.equal(new Set([0, 2, 5, 8, 11, 14].map(reazione)).size, 5);
  assert.deepEqual(
    [1, 3, 4, 5, 6].map((d) => avanza(d, false)),
    [0, 0, 1, 1, 2],
  );
  assert.equal(avanza(3, true), 1);
  assert.equal(consuma("d8", 3), "d8");
  assert.equal(consuma("d8", 2), "d6");
  assert.equal(consuma("d4", 1), "esaurito");
  assert.deepEqual(soglia("3: apre l'archivio"), { punti: 3, testo: "apre l'archivio" });
  assert.equal(soglia("apre l'archivio"), null);
});

test("una fazione sale e scende un passo alla volta, e torna dov'era", () => {
  const da = { influenza: 3, tenuta: "salda" as const };
  assert.deepEqual(sposta(da, 1), { influenza: 4, tenuta: "debole" });
  assert.deepEqual(sposta(da, -1), { influenza: 3, tenuta: "debole" });
  assert.deepEqual(sposta(sposta(da, -1), 1), da);
  assert.deepEqual(sposta({ influenza: 1, tenuta: "debole" }, -1), { influenza: 1, tenuta: "debole" });
  assert.deepEqual(sposta({ influenza: 5, tenuta: "salda" }, 1), { influenza: 5, tenuta: "salda" });
});

test("una missione avanza secondo la difficoltà", () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(perTappa), [20, 12, 8, 6, 4]);
  assert.deepEqual(caselle(6).slice(0, 3), [4, 2, 0]);
  assert.equal(
    caselle(PIENO).every((q) => q === 4),
    true,
  );
  assert.equal(conclude(PIENO, 10, 10), "riesce");
  assert.match(conclude(20, 3, 8), /prezzo/);
  assert.match(conclude(4, 3, 8), /fallisce/);
  assert.deepEqual(
    ["a", "b", "c"].map((x) => gradino(["a", "b", "c"], x, 1)),
    ["b", "c", "c"],
  );
});

test("ogni campo di un pannello ha il suo pannello, riservato al master", () => {
  const guai: string[] = [];
  const { tipi } = leggiModello(BASE, null, guai, [PROFONDO]);
  assert.deepEqual(guai, []);
  for (const t of tipi) {
    const pannelli = [...t.pannelli, ...t.linguette.flatMap((l) => l.pezzi)];
    for (const c of t.campi.filter((c) => c.pannello)) {
      assert.ok(pannelli.includes(c.pannello), `${t.id}.${c.chiave}`);
      assert.ok(c.segreto && aParte(c), `${t.id}.${c.chiave}`);
    }
  }
  const progetti = tipi.find((t) => t.id === "fazione")!.campi.find((c) => c.chiave === "progetti")!;
  assert.equal(leggibile(progetti, ["[2/6] uno", "[x] due"]), "uno; due");
});

test("a una rivelazione servono tre indizi; se la soluzione si decide giocando, no", () => {
  const nota = (fm: object): Guardata => ({
    tipo: "missione",
    fm: { genere: "indagine", ...fm },
    orologio: null,
    indizi: (t) => (t.match(/\[\[Indizio/g) ?? []).length,
    legami: [{ id: "affidata_da", inversa: false, tipo: "personaggio" }],
  });
  const titoli = (fm: object) => lacune([nota(fm)]).map((x) => x.titolo);
  assert.deepEqual(titoli({}), ["Indagini con meno di tre indizi"]);
  assert.deepEqual(titoli({ aperto: true }), []);
  assert.deepEqual(titoli({ aperto: true, rivelazioni: ["È vivo"] }), []);
  assert.deepEqual(titoli({ rivelazioni: ["È vivo [[Indizio A]] [[Indizio B]] [[Ilda]]"] }), [
    "Rivelazioni con meno di tre indizi",
  ]);
  assert.deepEqual(
    titoli({ rivelazioni: ["È vivo [[Indizio A]] [[Indizio B]] [[Indizio C]]", "[x] Sapeva tutto"] }),
    [],
  );
});

test("la mossa di una fazione diventa il suo primo obiettivo, e non va persa", () => {
  const prima = { tipo: "fazione", mossa: "Comprano il porto", progetti: ["[1/4] Un matrimonio"] };
  assert.deepEqual(migra(prima, 2), { tipo: "fazione", progetti: ["Comprano il porto", "[1/4] Un matrimonio"] });
  assert.equal(migra({ tipo: "personaggio", mossa: "fugge" }, 2), null);
  assert.equal(inCorsoOra({ progetti: ["[4/4] Fatto", "[1/4] Un matrimonio"] }), "Un matrimonio");
  assert.equal(inCorsoOra({ progetti: ["Comprano il porto"] }), "Comprano il porto");
});
