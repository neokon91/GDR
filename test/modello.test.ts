import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { destinazione, leggiModello, nomeFile, notaNuova, relazioniFra, senzaLink, eMappa } from "../src/cuore/modello";

const BASE = readFileSync("dati/tipi.yaml", "utf8");

test("il modello del nucleo è integro e l'utente lo estende", () => {
  const guai: string[] = [];
  const m = leggiModello(BASE, null, guai);
  assert.deepEqual(guai, []);
  assert.equal(m.tipi.length, 9);
  const u = leggiModello(
    BASE,
    "tipi:\n  nave: { nome: Nave, cartella: ../Navi, campi: { ciurma: { tipo: numero } } }\n  luogo: { campi: { odore: { etichetta: Odore } } }\nrelazioni:\n  salpa_da: { da: [nave], a: [luogo, boh] }\n",
    guai,
  );
  assert.equal(u.tipi.length, 10);
  assert.equal(u.tipi.find((t) => t.id === "nave")!.cartella, "Navi");
  assert.ok(u.tipi.find((t) => t.id === "luogo")!.campi.some((c) => c.chiave === "tensione"));
  assert.equal(guai.length, 1);
  assert.equal(leggiModello(BASE, "tipi: [", []).tipi.length, 9);
});

test("il nucleo non nomina un gioco", () => {
  assert.ok(!/d&d|5\.5e|cairn|classe armatura|punti ferita|\bgs\b/i.test(BASE.replace(/#.*/g, "")));
});

test("relazioni nei due versi, le simmetriche una volta", () => {
  const m = leggiModello(BASE, null, []);
  const pl = relazioniFra(m, "personaggio", "luogo").map((r) =>
    r.inversa ? r.relazione.inversa : r.relazione.etichetta,
  );
  assert.deepEqual(pl, ["Si trova in", "Controlla"]);
  assert.equal(relazioniFra(m, "fazione", "fazione").filter((r) => r.relazione.id === "nemico_di").length, 1);
  assert.equal(relazioniFra(m, "fazione", "fazione").filter((r) => r.relazione.id === "fa_parte_di").length, 2);
});

test("nomi e note nuove", () => {
  assert.equal(nomeFile('  La "Torre" / di [[Sale]]: #1. '), "La Torre di Sale 1");
  assert.equal(nomeFile("../..//"), "");
  assert.equal(destinazione("[[Luoghi/Aster|la città]]"), "Luoghi/Aster");
  const t = leggiModello(BASE, null, []).tipi[0]!;
  const n = notaNuova(t, { atmosfera: 'dice "ciao": sì', si_trova_in: ["[[Costa]]"] }, "Testo.");
  assert.ok(n.startsWith('---\ntipo: luogo\natmosfera: "dice \\"ciao\\": sì"\nsi_trova_in:\n  - "[[Costa]]"\n---\n'));
});

test("i pacchetti si sommano al nucleo", () => {
  const guai: string[] = [],
    m = leggiModello(BASE, null, guai, [readFileSync("dati/pacchetti/profondo.yaml", "utf8")]);
  assert.deepEqual(guai, []);
  assert.equal(m.tipi.length, 13);
  const r = m.relazioni.find((x) => x.id === "si_trova_in")!;
  assert.ok(r.da.includes("personaggio") && r.da.includes("cultura") && r.svelabile);
});

test("fuori da Obsidian i link diventano parole, e si riconosce una mappa", () => {
  assert.equal(senzaLink("[[Luoghi/Aster|la città]] e [[Luoghi/Porto#Moli]]"), "la città e Porto Moli");
  assert.deepEqual(["a.png", "b.excalidraw.md", "c.atlasmap", "d.md", "e.gif"].map(eMappa), [
    true,
    true,
    true,
    false,
    false,
  ]);
});
