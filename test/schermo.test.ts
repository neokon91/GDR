import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { rendiCompleto } from "../src/cuore/modelli";
import { leggiModulo } from "../src/cuore/modello";
import { compatto, paginaSchermo } from "../src/cuore/schermo";

const guai: string[] = [];
const dnd = leggiModulo(readFileSync("dati/moduli/dnd55.yaml", "utf8"), "dnd55", guai)!;

test("la percezione passiva viene dall'abilità, o dalla Saggezza se non c'è", () => {
  assert.deepEqual(guai, []);
  const passiva = dnd.schermo.gruppo["Perc. passiva"]!;
  assert.equal(rendiCompleto(passiva, { saggezza: 14 }), "12");
  assert.equal(rendiCompleto(passiva, { saggezza: 14, abilita: { Percezione: 5 } }), "15");
  assert.equal(rendiCompleto(passiva, { saggezza: 8, abilita: { Furtività: 3 } }), "9");
  // Senza numeri la casella resta vuota, non a metà.
  assert.equal(rendiCompleto(passiva, {}), null);
});
test("una colonna sbagliata si dice, e le altre restano", () => {
  const g: string[] = [];
  const m = leggiModulo(
    "id: x\ncampi: { personaggio: { ca: { etichetta: CA } } }\nschermo: { gruppo: { CA: '{{ca}}', No: '{{boh}}' } }",
    "x",
    g,
  )!;
  assert.deepEqual(Object.keys(m.schermo.gruppo), ["CA"]);
  assert.match(g.join(), /«boh» non esiste/);
});
test("la pagina da stampare salta le sezioni vuote e non lascia passare codice", () => {
  const h = paginaSchermo(
    "Schermo",
    [
      { titolo: "Regole", schede: [{ titolo: "<b>Presa", riga: "", testo: "Testo con [[Nota segreta|un nome]]." }] },
      { titolo: "Note", schede: [] },
    ],
    ["SRD & altri"],
  );
  assert.match(h, /&#60;b&#62;Presa/);
  assert.doesNotMatch(h, /<h1>Note|\[\[/);
  assert.match(h, /SRD &#38; altri/);
});

test("i titoletti stanno sulla riga del loro testo, tranne davanti a un elenco", () => {
  assert.equal(
    compatto("### Danni\n\nLa CD è 10.\n\n**Velocità 0**\nNon ti muovi."),
    "**Danni.** La CD è 10.\n\n**Velocità 0.** Non ti muovi.",
  );
  assert.equal(compatto("### Esempi\n\n- uno"), "### Esempi\n\n- uno");
  assert.equal(compatto("**Rumore.** Termina se parli.\nPoi basta."), "**Rumore.** Termina se parli.\nPoi basta.");
});
