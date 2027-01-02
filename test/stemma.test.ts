import assert from "node:assert/strict";
import test from "node:test";
import {
  blasona,
  contrasta,
  disegnaStemma,
  FIGURE,
  inParole,
  leggiStemma,
  pocoVisibile,
  proponiStemma,
  type Stemma,
} from "../src/cuore/stemma";
import { DISEGNI } from "../src/esterni/game-icons/disegni";

const base: Stemma = {
  scudo: "gotico",
  campo: "pieno",
  colori: ["azzurro", "argento"],
  pezza: "",
  colore_pezza: "argento",
  figura: "torre",
  colore_figura: "oro",
  quante: 1,
};
/** Generatore casuale deterministico. */
const caso = (n: number) => () => (n = (n * 16807) % 2147483647) / 2147483647;

test("lo stemma si dice in italiano, da araldo e da chiunque", () => {
  assert.equal(blasona(base), "D'azzurro, alla torre d'oro");
  assert.equal(inParole(base), "torre d'oro su campo azzurro");
  const s: Stemma = { ...base, campo: "partito", colori: ["oro", "argento"], colore_figura: "rosso", quante: 3 };
  assert.equal(
    blasona({ ...s, pezza: "capo", colore_pezza: "nero" }),
    "Partito d'oro e d'argento, al capo di nero, a tre torri di rosso",
  );
  assert.equal(inParole(s), "tre torri rosse su campo d'oro e d'argento");
  assert.equal(blasona({ ...base, figura: "anello" }), "D'azzurro, all'anello d'oro");
  assert.equal(inParole({ ...base, figura: "occhio", colore_figura: "nero" }), "occhio nero su campo azzurro");
  assert.equal(
    inParole({ ...base, figura: "testa di lupo", colore_figura: "nero", quante: 2 }),
    "due teste di lupo nere su campo azzurro",
  );
});

test("una proposta segue il simbolo, il nome, o il genere, e si legge da lontano", () => {
  for (let i = 1; i < 300; i++) {
    const s = proponiStemma({ genere: "famiglia", simbolo: "Sole nero su campo bianco" }, "Casa Vai", caso(i));
    assert.deepEqual([s.figura, s.colore_figura, s.campo, s.colori[0]], ["sole", "nero", "pieno", "argento"]);
    assert.equal(proponiStemma({ genere: "famiglia" }, "Casa Corvini", caso(i)).figura, "corvo");
    const libero = proponiStemma({ genere: "culto" }, "Gli Attenti", caso(i));
    assert.ok(["sole", "luna", "occhio", "fiamma", "mano"].includes(libero.figura));
    assert.equal(pocoVisibile(libero), "", JSON.stringify(libero));
    assert.ok(contrasta(libero.colori[0], libero.colore_figura));
  }
});

test("una parola dentro un'altra non è una figura", () => {
  const nomi = new Set(
    Array.from(
      { length: 60 },
      (_, i) => proponiStemma({ genere: "gilda" }, "Marea Rosata dei Solerti", caso(i + 1)).figura,
    ),
  );
  assert.ok(!nomi.has("sole") && !nomi.has("rosa") && !nomi.has("ancora"));
});

test("nella nota restano solo valori conosciuti, e ogni figura si disegna", () => {
  assert.equal(leggiStemma({}), null);
  const s = leggiStemma({ stemma: { campo: "boh", colori: ["oro"], figura: "torre", quante: 9 } })!;
  assert.deepEqual([s.campo, s.colori, s.quante], ["pieno", ["oro", "argento"], 3]);
  assert.deepEqual(leggiStemma({ stemma: base }), base);
  for (const f of Object.keys(FIGURE)) assert.match(disegnaStemma({ ...base, figura: f }), /^<svg .*<\/svg>$/);
  assert.equal(Object.keys(DISEGNI).length, 27);
});

test("un colore uguale al campo si dice", () => {
  assert.match(pocoVisibile({ ...base, colore_figura: "azzurro" }), /stesso colore/);
  assert.match(pocoVisibile({ ...base, colore_figura: "nero" }), /si confonde/);
  assert.equal(pocoVisibile(base), "");
});
