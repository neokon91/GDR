import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parse } from "yaml";
import { basi } from "../src/cuore/basi";
import { lacune, type Guardata } from "../src/cuore/lacune";
import { leggiModello } from "../src/cuore/modello";
import { scegliProposte } from "../src/cuore/proposte";

const modello = leggiModello(readFileSync("dati/tipi.yaml", "utf8"), null, []);

test("ogni tipo ha la sua tabella, coi nomi che si leggono nella scheda", () => {
  const b = parse(basi(modello));
  const viste: { name: string; order: string[] }[] = b.views;
  assert.equal(new Set(viste.map((v) => v.name)).size, viste.length);
  assert.ok(!viste.some((v) => v.name === "Mondo"));
  assert.ok(viste.find((v) => v.name === "Missioni")!.order.includes("entro"));
  assert.ok(viste.find((v) => v.name === "Missioni")!.order.includes("formula.status"));
  assert.ok(b.formulas.status.startsWith('if(status == "hidden", "nascosta", if('));
  for (const v of viste) {
    assert.ok(v.order.length <= (v.name.endsWith(", assi") ? 11 : 7), v.name);
    for (const k of v.order.slice(1)) assert.ok(b.properties[k.includes(".") ? k : `note.${k}`], `${v.name}: ${k}`);
  }
});

test("si dice che cosa manca, una volta per nota", () => {
  const nota = (tipo: string, fm = {}, legami: Guardata["legami"] = []): Guardata => ({
    tipo,
    fm,
    orologio: null,
    indizi: () => 0,
    legami,
  });
  const vuoto = nota("personaggio", { genere: "antagonista" }),
    citta = nota("luogo", { genere: "insediamento" }, [{ id: "si_trova_in", inversa: true, tipo: "oggetto" }]),
    abitata = nota("luogo", { genere: "insediamento" }, [{ id: "si_trova_in", inversa: true, tipo: "personaggio" }]),
    chiusa = nota("missione", { status: "done" }, [{ id: "coinvolge", inversa: false, tipo: "luogo" }]);
  assert.deepEqual(
    lacune([vuoto, citta, abitata, chiusa, nota("mondo")]).map((x) => [x.titolo, x.note.length]),
    [
      ["Antagonisti senza piano", 1],
      ["Luoghi senza abitanti", 1],
    ],
  );
});

test("le proposte: le più urgenti, senza ripetere quello che c'è già", () => {
  const a = { nome: "A" },
    b = { nome: "B" };
  const tutte = [
    { nota: a, perche: "", scena: "", peso: 1 },
    { nota: a, perche: "", scena: "Arriva", peso: 9 },
    { nota: b, perche: "", scena: "", peso: 5 },
  ];
  assert.deepEqual(
    scegliProposte(tutte, { note: new Set(), scene: [] }).map((x) => x.peso),
    [9, 5],
  );
  assert.deepEqual(
    scegliProposte(tutte, { note: new Set([b]), scene: ["Arriva"] }).map((x) => x.peso),
    [1],
  );
  // Le scene pronte di una missione stanno accanto alla missione, e una già presa non torna.
  const pronte = [
    { nota: a, perche: "", scena: "", peso: 7 },
    { nota: a, perche: "", scena: "Crolla", pronta: "Crolla", peso: 6 },
    { nota: a, perche: "", scena: "Brucia", pronta: "Brucia", peso: 6 },
  ];
  assert.equal(scegliProposte(pronte, { note: new Set(), scene: ["Brucia"] }).length, 2);
});
