import assert from "node:assert/strict";
import { test } from "node:test";
import { legate, righeDi, sorti, unisciRami, type Esito, type Ramo } from "../src/cuore/diramazioni";

const ramo = (a: string, b: string, esito: Esito = "riesce"): Ramo => ({ a, b, esito });
// Il faro: il successo conduce alle grotte, il fallimento all'asta, da cui le grotte restano raggiungibili.
const RAMI = [ramo("faro", "grotte"), ramo("faro", "asta", "fallisce"), ramo("asta", "processo", "fallisce")];
const come = (stati: Record<string, string>, rami = RAMI) =>
  Object.fromEntries(sorti(["faro", "grotte", "asta", "processo"], rami, (id) => stati[id] ?? "hidden"));

test("una missione si apre secondo com'è andata quella prima", () => {
  assert.deepEqual(come({}), { faro: "aperta", grotte: "attende", asta: "attende", processo: "attende" });
  assert.deepEqual(come({ faro: "done" }), { faro: "chiusa", grotte: "aperta", asta: "persa", processo: "persa" });
  assert.deepEqual(come({ faro: "failed" }), { faro: "chiusa", grotte: "persa", asta: "aperta", processo: "attende" });
  // Con due percorsi verso la stessa missione è sufficiente che uno resti aperto.
  const due = [...RAMI, ramo("asta", "grotte")];
  assert.equal(come({ faro: "failed" }, due).grotte, "attende");
  assert.equal(come({ faro: "failed", asta: "done" }, due).grotte, "aperta");
  // Una missione accettata è sempre giocabile.
  assert.equal(come({ faro: "done", asta: "active" }).asta, "aperta");
});
test("un giro in tondo non blocca niente", () => {
  const giro = [ramo("a", "b"), ramo("b", "a")];
  assert.equal(sorti(["a", "b"], giro, () => "hidden").size, 2);
  assert.equal(righeDi(["a", "b"], giro).flat().length, 2);
});
test("lo stesso ramo sotto i due esiti vale in ogni caso", () => {
  assert.deepEqual(unisciRami([ramo("a", "b"), ramo("a", "b", "fallisce"), ramo("a", "a")]), [
    ramo("a", "b", "comunque"),
  ]);
});
test("ogni riga sta sotto quelle da cui si apre, e chi riesce a sinistra", () => {
  assert.deepEqual(righeDi(["processo", "asta", "grotte", "faro"], RAMI), [["faro"], ["grotte", "asta"], ["processo"]]);
  // Con due percorsi la posizione dipende dal più lungo.
  assert.deepEqual(
    righeDi(["faro", "asta", "grotte", "processo"], [...RAMI, ramo("processo", "grotte")]).map((r) => r.length),
    [1, 1, 1, 1],
  );
  assert.deepEqual([...legate(["processo"], RAMI)].sort(), ["asta", "faro", "grotte", "processo"]);
});
