import assert from "node:assert/strict";
import { test } from "node:test";
import { comeSiChiama, nomiPropri } from "../src/cuore/nomi";

test("da un appunto escono i nomi propri, non le parole a inizio frase", () => {
  assert.deepEqual(nomiPropri(["Vendono la chiave al fabbro Oreste. Poi vanno a Porto Vecchio"]), [
    "Oreste",
    "Porto Vecchio",
  ]);
  assert.deepEqual(nomiPropri(["Incontrano Berta del Molo, che teme [[Vanni]]"]), ["Berta del Molo"]);
  assert.deepEqual(nomiPropri(["Berta Molo arriva tardi"]), ["Berta Molo"]);
  // «Oreste» a inizio riga non basta; se torna in mezzo a un'altra, sì.
  assert.deepEqual(nomiPropri(["Oreste mente"]), []);
  assert.deepEqual(nomiPropri(["Oreste mente", "seguono Oreste fino al molo"]), ["Oreste"]);
  assert.deepEqual(nomiPropri(["Tornano sabato, Sabato notte piove. CD 15 e 9 PF"]), []);
});

test("chi ha un titolo si chiama col nome che viene dopo", () => {
  assert.deepEqual(
    ["Mastra Orsola", "Capitana Vesna", "Tullia Ferro", "Re Torvald il Grigio", "Regina", "Vesna"].map(comeSiChiama),
    ["Orsola", "Vesna", "Tullia", "Torvald", "Regina", "Vesna"],
  );
});
