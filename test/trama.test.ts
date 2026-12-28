import assert from "node:assert/strict";
import { test } from "node:test";
import {
  conIndizio,
  conNota,
  eLibera,
  inScaletta,
  stessaScena,
  senzaIndizi,
  senzaNota,
  trama,
  type Filo,
  type Nodo,
} from "../src/cuore/trama";

const n = (id: string, tappe: string[], piu: Partial<Nodo> = {}): Nodo => ({
  id,
  tappe,
  indizi: [],
  fatta: false,
  libera: false,
  ...piu,
});
const f = (id: string, trovato: string[], porta: string[]): Filo => ({ id, trovato, porta, svelato: false });

test("gli indizi portano da una scena all'altra, e si vede dove manca la strada", () => {
  const t = trama(
    [n("molo", ["porto"]), n("covo", ["grotta"]), n("faro", ["faro"]), n("cripta", ["cripta"])],
    [f("mappa", ["porto"], ["grotta"]), f("chiave", [], ["faro"]), f("lettera", ["porto"], ["re lontano"])],
    [],
  );
  assert.deepEqual(t.passi, [{ a: "molo", b: "covo", filo: "mappa" }]);
  assert.deepEqual([t.isolate, t.fragili, t.sospesi], [["faro", "cripta"], ["covo"], ["chiave"]]);
  assert.deepEqual(t.colonne, [["molo"], ["covo"], ["faro"], ["cripta"]]);
});
test("chi nomina l'indizio è il posto dove si trova; una via basta per arrivare", () => {
  const t = trama(
    [n("festa", ["citta"]), n("vicolo", ["citta"], { indizi: ["guanto"] }), n("cantina", ["cantina"])],
    [f("guanto", ["citta"], ["cantina"])],
    [["citta", "cantina"]],
  );
  assert.ok(t.passi.some((p) => p.a === "vicolo" && p.b === "cantina" && p.filo === "guanto"));
  assert.ok(t.passi.some((p) => p.a === "festa" && p.b === "cantina" && !p.filo));
  assert.deepEqual([t.isolate, t.fragili], [["vicolo"], []]);
});
test("due scene che portano solo l'una all'altra sono lontane; quella che succede comunque no", () => {
  const giro = [f("x", ["b"], ["c"]), f("y", ["c"], ["b"])];
  assert.deepEqual(trama([n("a", ["a"]), n("b", ["b"]), n("c", ["c"])], giro, []).lontane, ["b", "c"]);
  const t = trama([n("a", ["a"]), n("b", ["b"], { libera: true }), n("c", ["c"])], giro, []);
  assert.deepEqual([t.lontane, t.isolate, t.fragili], [[], [], ["c"]]);
});
test("una scena già giocata non chiede niente, e senza scene non c'è niente", () => {
  const t = trama([n("a", []), n("b", [], { fatta: true })], [], []);
  assert.deepEqual(t.isolate, []);
  assert.deepEqual(trama([], [], []).colonne, []);
});
test("«succede comunque» si scrive e si toglie dal testo", () => {
  const t = conNota("L'assalto", true);
  assert.equal(t, "L'assalto (succede comunque)");
  assert.ok(eLibera(t));
  assert.equal(conNota(t, true), t);
  assert.equal(senzaNota(t), "L'assalto");
});

test("un indizio trovato in una scena si scrive fra parentesi, e non cambia il suo nome", () => {
  const t = conIndizio("L'assalto (succede comunque)", "[[Una ricevuta]]");
  assert.equal(t, "L'assalto (indizio: [[Una ricevuta]]) (succede comunque)");
  assert.equal(senzaIndizi(senzaNota(t)), "L'assalto");
});

test("la scena in scaletta resta quella dell'avventura, anche se poi ci si aggiunge un indizio", () => {
  const s = inScaletta("Il conto", "Il banco (succede comunque)");
  assert.equal(s, "Il banco ([[Il conto]])");
  assert.equal(inScaletta("Il conto", "Il banco (succede comunque) ([[Il conto]])"), s, "una sessione vecchia");
  assert.ok(stessaScena(s, inScaletta("Il conto", conIndizio("Il banco", "[[Una ricevuta]]"))));
  assert.ok(!stessaScena(s, inScaletta("Un altro conto", "Il banco")));
});
