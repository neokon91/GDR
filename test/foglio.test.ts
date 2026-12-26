import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { leggiModello } from "../src/cuore/modello";
import { aspetto, foglio, FOGLI, paginaFoglio, titolato } from "../src/cuore/foglio";

const base = { aspetto: "lettera" as const, testo: "Ciao **tu**", immagine: "", stemma: "" };

test("un documento porta titolo, immagine e stemma al posto giusto", () => {
  assert.deepEqual(titolato("### Per ordine\n\nTutti"), { titolo: "Per ordine", resto: "\nTutti" });
  const lettera = foglio({ ...base, stemma: "s.svg" });
  // Il sigillo sta in fondo a una lettera, lo stemma in testa a un bando.
  assert.ok(lettera.indexOf("sigillo") > lettera.indexOf("<strong>tu</strong>"));
  const bando = foglio({ ...base, aspetto: "bando", testo: "# Avviso\nTutti", stemma: "s.svg" });
  assert.ok(bando.indexOf('class="stemma"') < bando.indexOf("<h2>Avviso</h2>"));
  // Una taglia senza titolo ha comunque il suo.
  assert.ok(foglio({ ...base, aspetto: "taglia" }).includes("<h2>Ricercato</h2>"));
  assert.equal(aspetto("boh"), "lettera");
  assert.ok(!foglio({ ...base, testo: "<script>x</script>" }).includes("<script>"));
});

test("i formati del modello sono quelli che si sanno disegnare", () => {
  const modello = leggiModello(readFileSync("dati/tipi.yaml", "utf8"), null, []);
  const campo = modello.tipi.find((t) => t.id === "oggetto")!.campi.find((c) => c.chiave === "foglio")!;
  assert.deepEqual(
    campo.opzioni.map((o) => o.valore),
    [...FOGLI],
  );
});

test("la pagina da stampare ha un foglio solo", () => {
  const h = paginaFoglio("Lettera <1>", foglio(base), "");
  assert.equal(h.split('class="foglio').length, 2);
  assert.ok(h.includes("size:A4") && !h.includes("Lettera <1>"));
});
