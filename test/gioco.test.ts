import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { leggiGioco, scriviGioco } from "../src/cuore/gioco";
import { leggiModello, leggiModulo } from "../src/cuore/modello";
import type { Dati } from "../src/cuore/valori";

const leggi = (id: string) => leggiModulo(readFileSync(`dati/moduli/${id}.yaml`, "utf8"), id, [])!;
const dnd = leggi("dnd55");

test("uno statblock di Atlas ha i suoi valori fra le proprietà, una volta sola", () => {
  const fm: Dati = { tipo: "personaggio", gioco: { dnd55: { ca: 13, forza: 10 }, cairn: { for: 9 } } };
  assert.deepEqual(leggiGioco(fm, dnd, "personaggio"), { ca: 13, forza: 10 });
  scriviGioco(fm, dnd, "personaggio", { ca: 15, destrezza: 0, pf: null }, "Kara");
  assert.deepEqual(fm, {
    tipo: "personaggio",
    gioco: { cairn: { for: 9 } },
    statblock: true,
    "atlas-template": "creatura-55-it-gdr55e",
    name: "Kara",
    ca: 15,
    caratteristiche: { forza: 10, destrezza: 0 },
  });
  scriviGioco(fm, dnd, "personaggio", { ca: null }, "Altro");
  assert.deepEqual([fm.ca, fm.name], [undefined, "Kara"]);
});

test("un gioco senza statblock tiene i valori sotto la sua chiave", () => {
  const fm: Dati = {};
  scriviGioco(fm, dnd, "oggetto", { danno: "1d8" }, "Lama");
  assert.deepEqual(fm, { gioco: { dnd55: { danno: "1d8" } } });
});

test("il modello di Atlas e il modulo parlano degli stessi campi", () => {
  const t = JSON.parse(readFileSync("dati/atlas/Creatura 5.5e.atlastemplate", "utf8"));
  assert.equal(t.id, dnd.statblock.personaggio);
  const nostri = new Set(dnd.campi.personaggio!.map((c) => c.gruppo || c.chiave));
  for (const { key } of t.fields) if (!["name", "image"].includes(key)) assert.ok(nostri.has(key), key);
  // Fra le proprietà della nota ci sono anche i campi del mondo: nessuno può avere lo stesso nome.
  const modello = leggiModello(
    readFileSync("dati/tipi.yaml", "utf8"),
    null,
    [],
    [readFileSync("dati/pacchetti/profondo.yaml", "utf8")],
  );
  const mondo = [
    ...modello.tipi.find((x) => x.id === "personaggio")!.campi.map((c) => c.chiave),
    ...modello.relazioni.map((r) => r.id),
  ];
  for (const k of mondo) assert.ok(!nostri.has(k), k);
});
