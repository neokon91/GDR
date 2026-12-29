import assert from "node:assert/strict";
import { test } from "node:test";
import { daChat, inChat, inSospeso, riassumi, voci } from "../src/cuore/sessione";

test("il riassunto dice solo quello che è stato spuntato", () => {
  const dati = {
    scene: [{ testo: "Il molo", fatta: true }, "Il faro"],
    segreti: [{ testo: "SEGRETO", svelato: false }],
  };
  assert.deepEqual(
    voci(dati.scene, "fatta").map((v) => [v.testo, v.si, v.semplice]),
    [
      ["Il molo", true, false],
      ["Il faro", false, true],
    ],
  );
  const r = riassumi("Sessione 1", dati, ["Sangue sulle reti"]);
  assert.ok(
    r.includes("Il molo") && r.includes("Sangue sulle reti") && !r.includes("Il faro") && !r.includes("SEGRETO"),
  );
});

test("per la chat restano le parole, senza segni", () => {
  assert.equal(
    inChat(
      "## Sessione 3\n\n- Parlano con [[Luoghi/Vesna|la capitana]]\n- Trovano **la chiave** e *scappano*\n\n\n\n2 * 3 * 4 e nome_di_file_x",
    ),
    "Sessione 3\n\n• Parlano con la capitana\n• Trovano la chiave e scappano\n\n2 * 3 * 4 e nome_di_file_x",
  );
});

test("i messaggi incollati perdono orari ed elenchi, non le parole", () => {
  assert.deepEqual(
    daChat(
      "[27/12/26, 21:04:11] Marta: Vesna mente!\n27/12/26, 21:05 - Teo: secondo me no\n\n- la chiave ce l'ho io\n12 lupi - forse 13\n21.30 ci vediamo",
    ),
    ["Marta: Vesna mente!", "Teo: secondo me no", "la chiave ce l'ho io", "12 lupi - forse 13", "21.30 ci vediamo"],
  );
});

test("il riassunto non anticipa l'indizio da trovare né chi c'è dietro", () => {
  const dati = {
    scene: [{ testo: "Il banco (indizio: [[Carbone]]) ([[Il conto]])", fatta: true }],
  };
  assert.doesNotMatch(riassumi("Sessione 1", dati), /Carbone|conto/);
  assert.match(
    riassumi("Sessione 1", dati, [], () => true),
    /Il banco \(\[\[Il conto\]\]\)/,
  );
});

test("resta in sospeso quello che non è successo, finché non si riprende o si lascia perdere", () => {
  const prima = {
    scene: [{ testo: "Il molo", fatta: true }, { testo: "Il faro", fatta: false }, "La cripta"],
    segreti: [
      { testo: "Il custode mente", svelato: false },
      { testo: "La nave è vuota", svelato: true },
    ],
  };
  assert.deepEqual(inSospeso(prima, {}), {
    scene: ["Il faro", "La cripta"],
    segreti: ["Il custode mente"],
    lasciati: [],
  });
  const ora = { scene: [{ testo: "Il faro", fatta: false }], lasciati: ["Il custode mente"] };
  assert.deepEqual(inSospeso(prima, ora), { scene: ["La cripta"], segreti: [], lasciati: ["Il custode mente"] });
});
