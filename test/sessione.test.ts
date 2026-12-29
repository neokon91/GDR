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
  const solo = (x: { testo: string }[]) => x.map((v) => v.testo);
  const r = inSospeso([prima], {});
  assert.deepEqual([solo(r.scene), solo(r.segreti)], [["Il faro", "La cripta"], ["Il custode mente"]]);
  const ora = { scene: [{ testo: "Il faro", fatta: false }], lasciati: ["Il custode mente"] },
    dopo = inSospeso([prima], ora);
  assert.deepEqual([solo(dopo.scene), solo(dopo.segreti)], [["La cripta"], []]);
});

test("un segreto non scoperto resta in sospeso anche dopo molte sessioni, una scena no", () => {
  const vuota = { scene: [], segreti: [] },
    vecchia = {
      scene: [{ testo: "Il faro", fatta: false }],
      segreti: ["A", "B", "C"].map((testo) => ({ testo, svelato: false })),
    },
    // Fra allora e adesso: uno è uscito, uno è stato lasciato perdere.
    media = { segreti: [{ testo: "A", svelato: true }], lasciati: ["B"] };
  const r = inSospeso([vuota, media, vuota, vecchia], {});
  assert.deepEqual(r.scene, []);
  assert.deepEqual(r.segreti, [{ testo: "C", da: 3 }]);
});
