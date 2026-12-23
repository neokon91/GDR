import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { leggiGioco, scriviGioco, segueIlMondo } from "../src/cuore/gioco";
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
  const coppie = { dnd55: "Creatura 5.5e", cairn: "Creatura Cairn" };
  for (const [id, nome] of Object.entries(coppie)) {
    const m = leggiModulo(readFileSync(`dati/moduli/${id}.yaml`, "utf8"), id, [])!;
    const t = JSON.parse(readFileSync(`dati/atlas/${nome}.atlastemplate`, "utf8"));
    assert.equal(t.id, m.statblock.personaggio);
    // Atlas scarta in silenzio un modello il cui id non finisce con sei lettere o cifre.
    assert.match(t.id, /^[a-z0-9]+(-[a-z0-9]+)*-[a-z0-9]{6}$/);
    const nostri = new Set(m.campi.personaggio!.map((c) => c.gruppo || c.chiave));
    for (const { key } of t.fields) if (!["name", "image"].includes(key)) assert.ok(nostri.has(key), key);
    for (const k of mondo) assert.ok(!nostri.has(k), k);
  }
});

test("cambiare gioco non tocca lo statblock di quello di prima", () => {
  const cairn = leggiModulo(readFileSync("dati/moduli/cairn.yaml", "utf8"), "cairn", [])!;
  const fm: Dati = {};
  scriviGioco(fm, dnd, "personaggio", { pf: 144 }, "Strahd");
  assert.deepEqual(leggiGioco(fm, cairn, "personaggio"), {});
  scriviGioco(fm, cairn, "personaggio", { pf: 4 }, "Strahd");
  assert.deepEqual([leggiGioco(fm, dnd, "personaggio").pf, leggiGioco(fm, cairn, "personaggio").pf], [144, 4]);
});

test("il tipo nello statblock segue quello della nota, finché nessuno lo cambia a mano", () => {
  const fm: Dati = { genere: "drago" };
  scriviGioco(fm, dnd, "creatura", { pf: 9 }, "Verme");
  assert.equal(fm.creatura, "drago");
  const cambia = (g: string) => {
    const prima = fm.genere;
    fm.genere = g;
    segueIlMondo(fm, dnd, "creatura", "genere", prima);
  };
  cambia("melma");
  assert.equal(fm.creatura, "melma");
  fm.creatura = "melma (acida)";
  cambia("bestia");
  assert.equal(fm.creatura, "melma (acida)");
  const chi: Dati = { genere: "antagonista" };
  scriviGioco(chi, dnd, "personaggio", { pf: 9 }, "Voss");
  assert.equal(chi.creatura, undefined);
});
