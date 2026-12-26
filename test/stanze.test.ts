import assert from "node:assert/strict";
import { test } from "node:test";
import { leggiBlocco } from "../src/cuore/blocchi";
import { perIGiocatori } from "../src/cuore/sito";
import { conStanze, stanze } from "../src/cuore/stanze";

test("stanze: anche scritte a mano, solo col nome", () => {
  const s = stanze({ stanze: ["Atrio", { nome: "Cripta", vista: "gelo", nasconde: "un varco", visitata: true }, {}] });
  assert.deepEqual(s[0], {
    i: 0,
    numero: "",
    nome: "Atrio",
    pianta: "",
    vista: "",
    nasconde: "",
    bottino: "",
    visitata: false,
  });
  assert.deepEqual(s[1], {
    i: 1,
    numero: "",
    nome: "Cripta",
    pianta: "",
    vista: "gelo",
    nasconde: "un varco",
    bottino: "",
    visitata: true,
  });
  assert.equal(s[2]!.nome, "Senza nome");
  assert.deepEqual(stanze({}), []);
});

test("l'elenco entra sotto la scheda, una volta sola, e non esce nel sito", () => {
  const nota =
    "---\ntipo: luogo\n---\n\n```gdr-scheda\n```\n\nProsa.\n\n## Per i giocatori\n\nUna grotta.\n\n```gdr-legami\n```\n";
  const con = conStanze(nota);
  assert.ok(con.indexOf("gdr-stanze") > con.indexOf("gdr-scheda") && con.indexOf("gdr-stanze") < con.indexOf("Prosa."));
  assert.equal(conStanze(con), con);
  assert.equal(con.replace("```gdr-stanze\n```\n", "").replace(/\n{3,}/g, "\n\n"), nota);
  assert.deepEqual(leggiBlocco(con, "stanze"), {});
  assert.equal(perIGiocatori(con).trim(), "Una grotta.");
  assert.ok(conStanze("solo testo").endsWith("```gdr-stanze\n```\n"));
});
