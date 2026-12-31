import assert from "node:assert/strict";
import { test } from "node:test";
import { cheCose, comeSiChiama, nomiPropri } from "../src/cuore/nomi";

test("da un appunto escono i nomi propri, non le parole a inizio frase", () => {
  assert.deepEqual(nomiPropri(["Vendono la chiave al fabbro Oreste. Poi vanno a Porto Vecchio"]), [
    "Oreste",
    "Porto Vecchio",
  ]);
  assert.deepEqual(nomiPropri(["Incontrano Berta del Molo, che teme [[Vanni]]"]), ["Berta del Molo"]);
  assert.deepEqual(nomiPropri(["Berta Molo arriva tardi"]), ["Berta Molo"]);
  // «Oreste» a inizio riga è riconosciuto solo se ricorre all'interno di un'altra riga.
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

test("che cos'è un nome lo dicono le parole attorno", () => {
  const casi: [string, string, string][] = [
    ["Tolo", "La guardia Tolo chiede i documenti", "personaggio"],
    ["Arpi", "Scoprono che il sindaco Arpi vende le terre", "personaggio"],
    ["Gatto Nero", "Tolo li porta alla taverna del Gatto Nero", "luogo"],
    ["Borgofosco", "Arrivano a Borgofosco sotto la pioggia", "luogo"],
    ["Aster", "Partono per Aster", "luogo"],
    ["Torre dei Corvi", "Vedono Torre dei Corvi", "luogo"],
    ["Capitana Vesna", "Parlano con Capitana Vesna", "personaggio"],
    ["Mani Pulite", "Li ferma la gilda delle Mani Pulite", "fazione"],
    ["Fendinebbia", "Trovano la spada Fendinebbia", "oggetto"],
    ["Livia", "Livia mente sulla chiave", ""],
    ["Berta", "Chiedono aiuto a Berta", ""],
  ];
  for (const [nome, riga, che] of casi) assert.equal(cheCose(nome, [riga]), che, riga);
});
