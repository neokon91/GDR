import assert from "node:assert/strict";
import { test } from "node:test";
import { aTesta, esperienza, leggiPresa, perVolta, pezziDiBottino, quantiNe, scriviPresa } from "../src/cuore/bottino";
import { alPlurale } from "../src/cuore/catalogo";

test("il bottino scritto come si parla diventa un pezzo per volta", () => {
  const nomi = (t: string) => pezziDiBottino(t).map((x) => x.nome);
  assert.deepEqual(nomi("200 mo, una spada d'argento e un elmo; l'anello di Voss."), [
    "200 mo",
    "Spada d'argento",
    "Elmo",
    "Anello di Voss",
  ]);
  assert.deepEqual(nomi("corda e rampino\n[[Oggetti/Lama, la vecchia|la lama]] e 30 mo"), [
    "30 mo",
    "Corda e rampino",
    "Lama, la vecchia",
  ]);
  assert.deepEqual(nomi("pozione, una pozione"), ["Pozione"]);
  assert.deepEqual(nomi("20 mo\n20 monete d'oro, 3 ma"), ["40 mo", "3 ma"]);
  assert.deepEqual(nomi("100 mo e la barca di Nereo"), ["100 mo", "Barca di Nereo"]);
  assert.deepEqual(nomi("30 monete d'oro e gioielli"), ["30 mo", "Gioielli"]);
  assert.deepEqual(nomi(""), []);
  // Una gemma «da 50 mo» è un oggetto e non una somma.
  assert.equal(pezziDiBottino("una gemma da 50 mo")[0]!.monete, undefined);
});
test("le monete si dividono, e il resto si dice", () => {
  assert.deepEqual(pezziDiBottino("1.200 mo")[0]!.monete, { quante: 1200, che: "mo" });
  assert.deepEqual(pezziDiBottino("50 monete d'argento")[0]!.monete, { quante: 50, che: "ma" });
  assert.equal(aTesta(200, 3), "66 a testa, ne restano 2");
  assert.equal(aTesta(90, 3), "30 a testa");
  assert.equal(aTesta(90, 1), "");
});
test("«2 pozioni» sono due pozioni, e si riconoscono al plurale", () => {
  const p = (t: string) => pezziDiBottino(t).map((x) => `${x.quanti} ${x.nome}`);
  assert.deepEqual(p("60 mo e 2 pozioni di guarigione, un anello di ferro, tre torce"), [
    "1 60 mo",
    "2 Pozioni di guarigione",
    "1 Anello di ferro",
    "3 Torce",
  ]);
  assert.ok(alPlurale("Pozione di guarigione", "pozioni di guarigione"));
  assert.ok(alPlurale("Spada lunga", "Spade lunghe") && alPlurale("Freccia", "frecce") && alPlurale("Arco", "archi"));
  assert.ok(alPlurale("Scheletro", "scheletri") && !alPlurale("Scheletro", "Scheletro di minotauro"));
  assert.ok(!alPlurale("Pozione di guarigione", "Pozioni di gittata"));
});
test("chi ha preso che cosa si scrive e si rilegge", () => {
  const riga = "[[Leandro]] 2 × Pozione di guarigione (Ruota rotta)";
  assert.equal(scriviPresa(leggiPresa(riga)!), riga);
  assert.equal(leggiPresa("Leandro ha la pozione"), null);
  assert.deepEqual([quantiNe(""), quantiNe("×3"), quantiNe("eredità del nonno")], [1, 3, null]);
  assert.deepEqual([perVolta(2, 3), perVolta(20, 3)], [1, 7]);
});

test("l'esperienza in una ricompensa non è un oggetto", () => {
  assert.deepEqual(esperienza("200 mo, 1.200 PE e una spada"), { quanti: 1200, aTesta: false });
  assert.deepEqual(esperienza("150 PE a testa"), { quanti: 150, aTesta: true });
  assert.deepEqual(esperienza("50 punti esperienza ciascuno, un anello"), { quanti: 50, aTesta: true });
  assert.equal(esperienza("tre perle e 20 pezzi di stoffa"), null);
  assert.deepEqual(
    pezziDiBottino("200 mo, 1.200 PE a testa e una spada").map((x) => x.nome),
    ["200 mo", "Spada"],
  );
});
