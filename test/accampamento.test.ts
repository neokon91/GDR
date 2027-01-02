import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parse } from "yaml";
import { domande, notte, pertinenti, pescaDomanda, turni, turnoDopo } from "../src/cuore/accampamento";
import { delleNote, scriviDelGruppo } from "../src/cuore/campagne";
import { BASE } from "../src/cuore/modello-base";
import { oggetto, type Dati } from "../src/cuore/valori";

test("i turni di guardia coprono la notte e conservano le assegnazioni", () => {
  assert.deepEqual(turni(["a", "b", "c", "d", "e"]), { a: 1, b: 2, c: 3, d: 4, e: 1 });
  // Chi è già assegnato, anche al riposo completo, mantiene il turno; gli assenti sono esclusi.
  assert.deepEqual(turni(["a", "b", "c"], { a: 2, b: 0, z: 3 }), { a: 2, b: 0, c: 1 });
  assert.deepEqual(
    [1, 2, 3, 4, 0].map((t) => turnoDopo(t)),
    [2, 3, 4, 0, 1],
  );
});

test("il rischio determina la probabilità di un evento notturno", () => {
  const caso =
    (...x: number[]) =>
    () =>
      x.shift() ?? 0;
  assert.equal(notte("basso", caso(0.2, 0)).evento, 0);
  assert.deepEqual(notte("medio", caso(0.2, 0.5, 0.99)), { d6: 2, turno: 3, evento: 3 });
  assert.equal(notte("alto", caso(0.5, 0)).evento, 0);
});

test("le domande dipendono dalla scheda e dai compagni presenti", () => {
  const tutte = domande([
    { chiedi: "Che cosa ti manca?" },
    { chiedi: "Che cosa pensi di {compagno}?" },
    { se: "paura", chiedi: "Che cosa fai?" },
    { se: "paura" },
  ]);
  assert.equal(tutte.length, 3);
  assert.deepEqual(
    pertinenti(tutte, {}, "").map((d) => d.chiedi),
    ["Che cosa ti manca?"],
  );
  const mie = pertinenti(tutte, { paura: "il mare" }, "Ada");
  assert.equal(mie[1]!.chiedi, "Che cosa pensi di Ada?");
  assert.notEqual(pescaDomanda(mie, "Che cosa ti manca?", () => 0)!.chiedi, "Che cosa ti manca?");
  assert.equal(pescaDomanda([]), undefined);
});

test("le domande dell'accampamento usano campi esistenti", () => {
  const d = parse(readFileSync("dati/accampamento.yaml", "utf8")) as Dati,
    tipi = oggetto(oggetto(BASE as any).tipi),
    campi = new Set(Object.keys(oggetto(oggetto(tipi.personaggio).campi)));
  for (const x of [...domande(d.domande), ...domande(d.compagni)]) assert.ok(!x.se || campi.has(x.se), x.se);
});

test("i compagni di viaggio appartengono alla singola campagna", () => {
  const fm: Dati = {},
    e = (v: unknown) => v === "[[Ilda]]",
    link = () => "[[Ilda]]";
  scriviDelGruppo(fm, "compagno", true, [], e, link);
  assert.deepEqual(fm, { compagni: ["[[Ilda]]"] });
  assert.deepEqual(delleNote(fm, [], (l) => l).get("Ilda"), { compagno: true });
  scriviDelGruppo(fm, "compagno", false, [], e, link);
  assert.deepEqual(fm, {});
});
