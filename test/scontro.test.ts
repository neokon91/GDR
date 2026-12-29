import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cambiaQuanti,
  nuoviPf,
  giraTurno,
  leggiTurni,
  combattenti,
  contaQuanti,
  incontro,
  leggiQuanti,
} from "../src/cuore/scontro";

test("scontro: chi c'è e quanti, anche coi dadi", () => {
  assert.deepEqual(leggiQuanti("Goblin x3"), { nome: "Goblin", quanti: "3" });
  assert.deepEqual(leggiQuanti("Goblin capo × 2d4 + 1"), { nome: "Goblin capo", quanti: "2d4+1" });
  assert.deepEqual(leggiQuanti("Lupo xd6"), { nome: "Lupo", quanti: "d6" });
  assert.deepEqual(leggiQuanti("Lupo x0"), { nome: "Lupo", quanti: "1" });
  assert.deepEqual(leggiQuanti("2 Goblin"), { nome: "Goblin", quanti: "2" });
  assert.deepEqual(leggiQuanti("Tre lupi"), { nome: "lupi", quanti: "3" });
  assert.deepEqual(leggiQuanti("2d4 + 1 topi"), { nome: "topi", quanti: "2d4+1" });
  assert.deepEqual(leggiQuanti("un ogre"), { nome: "ogre", quanti: "1" });
  assert.deepEqual(leggiQuanti("La Rossa"), { nome: "La Rossa", quanti: "1" });
  assert.deepEqual(leggiQuanti("Seinere"), { nome: "Seinere", quanti: "1" });
  assert.deepEqual(leggiQuanti(" Max "), { nome: "Max", quanti: "1" });
  assert.equal(leggiQuanti(" x3").nome, "");
  assert.equal(cambiaQuanti("3", 1), "4");
  assert.equal(cambiaQuanti("1", -1), "1");
  assert.equal(cambiaQuanti("2d4", 1), "2d4");
});

test("uno scontro scritto prima, coi turni, si legge ancora", () => {
  const cc = combattenti({
    round: 2,
    combattenti: [
      { id: "c1", nome: "Orco", iniziativa: 12, punti: 5 },
      { nome: "Topo", quanti: 4 },
    ],
  });
  assert.deepEqual(
    cc.map((c) => [c.nome, c.quanti]),
    [
      ["Orco", "1"],
      ["Topo", "4"],
    ],
  );
});

test("un incontro di Atlas ha una pedina per ogni partecipante, su caselle diverse", () => {
  const t = (id: string) => ({ id, name: id, imagePath: `${id}.webp` });
  const x = incontro("a", "Moli", [
    { token: t("goblin"), quanti: contaQuanti("2d4", () => 0.99) },
    { token: t("orco"), quanti: contaQuanti("1") },
  ]);
  assert.equal(x.tokens.length, 9);
  assert.equal(new Set(x.tokens.map((p) => `${p.cell.q},${p.cell.r}`)).size, 9);
  assert.equal(contaQuanti("boh"), 1);
});

test("i punti ferita si scrivono interi o come differenza, tra zero e il massimo", () => {
  assert.equal(nuoviPf("12", 30, 75), 12);
  assert.equal(nuoviPf("-7", 30, 75), 23);
  assert.equal(nuoviPf("−7", undefined, 75), 68);
  assert.equal(nuoviPf("+90", 30, 75), 75);
  assert.equal(nuoviPf("-90", 30, 75), 0);
  assert.equal(nuoviPf("boh", 30, 75), undefined);
});

test("i turni vanno dal tiro più alto, saltano chi è a terra e contano i round", () => {
  const dati = {
    turni: {
      round: 1,
      ora: "",
      ordine: [
        { nome: "Lupo", tiro: 9 },
        { nome: "Pip", tiro: 15 },
        { nome: "Andato", tiro: 20 },
      ],
    },
  };
  let t = leggiTurni(dati, ["Lupo", "Pip", "Ombra"])!;
  assert.deepEqual(
    t.ordine.map((x) => x.nome),
    ["Pip", "Lupo", "Ombra"],
    "chi se n'è andato non c'è più, chi arriva è in fondo",
  );
  const giro = [];
  for (let i = 0; i < 4; i++) giro.push(`${(t = giraTurno(t, 1, (n) => n === "Lupo")).round} ${t.ora}`);
  assert.deepEqual(giro, ["1 Pip", "1 Ombra", "2 Pip", "2 Ombra"]);
  t = giraTurno(giraTurno(t, -1), -1);
  assert.equal(`${t.round} ${t.ora}`, "2 Pip");
  t = giraTurno(t, -1);
  assert.equal(`${t.round} ${t.ora}`, "1 Ombra");
  assert.equal(leggiTurni({}, ["Lupo"]), null);
});
