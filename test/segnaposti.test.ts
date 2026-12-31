import assert from "node:assert/strict";
import { test } from "node:test";
import { conSegnaposti, iconaDi, leggiSegnaposti } from "../src/cuore/segnaposti";

const SCENA = JSON.stringify({
  version: 4,
  state: {
    background: "atlas-vtt/assets/valle.webp",
    camera: { x: 1 },
    objects: {
      tokens: { t: { id: "t" } },
      pins: {
        a: { id: "a", kind: "pin", x: 10, y: 20, notePath: "Luoghi/Faro.md", icon: "tower", readable: true },
        b: { id: "b", kind: "pin", x: 1, y: 2, notePath: "", link: { book: 1 } },
      },
    },
  },
});

test("i luoghi entrano nella scena e il resto non si tocca", () => {
  const poi = conSegnaposti(
    SCENA,
    [
      { path: "Luoghi/Borgo.md", icona: "village", x: 0.5, y: 0.25 },
      { path: "Luoghi/Faro.md", icona: "lighthouse", x: 0.1, y: 0.1 },
    ],
    [],
    2000,
    1000,
  );
  const { state, version } = JSON.parse(poi);
  assert.equal(version, 4);
  assert.deepEqual([state.camera, state.objects.tokens], [{ x: 1 }, { t: { id: "t" } }]);
  // I segnaposti esistenti sono spostati e conservano le personalizzazioni di Atlas.
  assert.deepEqual(state.objects.pins.a, {
    ...JSON.parse(SCENA).state.objects.pins.a,
    x: 200,
    y: 100,
  });
  assert.ok(state.objects.pins.b);
  const { id, x, y, icon, gmOnly } = state.objects.pins.pin_gdr_1;
  assert.deepEqual([id, x, y, icon, gmOnly], ["pin_gdr_1", 1000, 250, "village", true]);
  assert.deepEqual(
    leggiSegnaposti(poi)!.segnaposti.map((s) => s.path),
    ["Luoghi/Faro.md", "Luoghi/Borgo.md"],
  );
  assert.equal(leggiSegnaposti(conSegnaposti(poi, [], ["Luoghi/Faro.md"], 1, 1))!.segnaposti.length, 1);
  assert.equal(leggiSegnaposti("rotto"), null);
  assert.equal(leggiSegnaposti("{}"), null);
});

test("l'icona viene da quello che il luogo è, o da come si chiama", () => {
  const i = (nome: string, genere: string, dimensione = "") => iconaDi(nome, { genere, dimensione });
  assert.equal(i("Ponte Nero", "insediamento", "città"), "city");
  assert.equal(i("Pontescuro", "insediamento"), "village");
  assert.equal(i("Fucina di Ruggero", "edificio"), "smithy");
  assert.equal(i("Casa di Marga", "edificio"), "house");
  assert.equal(i("Bosco dei nomi", "natura"), "forest");
  assert.equal(i("Mulino annegato", "dungeon"), "dungeon");
  assert.equal(i("Senza niente", ""), "location");
});

test("il numero di una stanza si legge, l'etichetta di un altro segnaposto no", () => {
  const pin = (icon: string) => ({ x: 1, y: 2, notePath: "N.md#3", icon, label: "3" }),
    scena = { state: { background: "b.webp", objects: { pins: { a: pin("number"), b: pin("tower") } } } };
  assert.deepEqual(
    leggiSegnaposti(JSON.stringify(scena))?.segnaposti.map((s) => s.numero),
    ["3", undefined],
  );
});
