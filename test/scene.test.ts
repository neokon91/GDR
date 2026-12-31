import assert from "node:assert/strict";
import { test } from "node:test";
import { bloccoSano, scriviBlocco } from "../src/cuore/blocchi";
import { chiCe, conScene, dettagli, diScena, orfani, riscritte } from "../src/cuore/scene";
import { perIGiocatori } from "../src/cuore/sito";

const NOTA = "---\ntipo: avventura\n---\n\n```gdr-scheda\n```\n\nIl testo.\n\n```gdr-legami\n```\n";

test("i dettagli stanno fra il testo e i legami, e il blocco si aggiunge una volta sola", () => {
  const una = conScene(NOTA);
  assert.match(una, /Il testo\.\n\n```gdr-scene\n```\n\n```gdr-legami/);
  assert.equal(conScene(una), una);
  assert.match(conScene("Senza blocchi"), /^Senza blocchi\n\n```gdr-scene\n```\n$/);
});

test("una scena ritrova i suoi dettagli anche con un indizio in più, e quelli rimasti soli si vedono", () => {
  const nota = scriviBlocco(conScene(NOTA), "scene", (d) =>
      d.set(
        "scene",
        d.createNode([
          { scena: "Il banco del [[Mercante]]", leggi: "Puzza di cenere.", avversari: "goblin x3, un orco" },
          { scena: "Una scena tolta", master: "SEGRETO" },
        ]),
      ),
    ),
    dd = dettagli(bloccoSano(nota, "scene"));
  const sua = diScena(dd, "Il banco del [[Mercante]] (indizio: [[Una ricevuta]]) (succede comunque)");
  assert.equal(sua?.leggi, "Puzza di cenere.");
  assert.deepEqual(chiCe(sua!.avversari), ["goblin x3", "un orco"]);
  assert.deepEqual(
    orfani(dd, ["Il banco del [[Mercante]]"]).map((x) => x.scena),
    ["Una scena tolta"],
  );
  // I contenuti riservati non compaiono nel sito dei giocatori.
  assert.doesNotMatch(perIGiocatori(nota), /cenere|SEGRETO/);
});

test("una scena riscritta a mano si riconosce dal posto; spostare, aggiungere e togliere non riscrivono niente", () => {
  const prima = ["Il ponte", "La torre", "Il drago"];
  assert.deepEqual(riscritte(prima, ["Il ponte", "La torre crolla", "Il drago"]), [["La torre", "La torre crolla"]]);
  assert.deepEqual(riscritte(prima, ["Il ponte", "Tutt'altro", "Il drago"]), [["La torre", "Tutt'altro"]]);
  assert.deepEqual(riscritte(prima, ["La torre", "Il ponte", "Il drago"]), []);
  assert.deepEqual(riscritte(prima, ["Il ponte", "Il drago"]), []);
  assert.deepEqual(riscritte(prima, [...prima, "La fuga"]), []);
  assert.deepEqual(riscritte(prima, ["Il ponte", "La torre (indizio: [[Una chiave]])", "Il drago"]), []);
});
