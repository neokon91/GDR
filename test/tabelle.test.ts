import assert from "node:assert/strict";
import { test } from "node:test";
import { cambiaRiga } from "../src/cuore/blocchi";
import { daElenco, leggiTabella, tiraTabella } from "../src/cuore/tabelle";

test("tabelle: pesi, dadi dentro la voce, rimandi che non girano in tondo", () => {
  assert.deepEqual(
    leggiTabella("- Pioggia\n3x Nebbia\n\n# nota\n2 lupi").map((r) => [r.testo, r.da, r.a]),
    [
      ["Pioggia", 1, 1],
      ["Nebbia", 2, 4],
      ["2 lupi", 5, 5],
    ],
  );
  const caso = () => 0;
  assert.equal(tiraTabella({ corpo: "{2d4+1} lupi e {boh}" }, { caso })!.testo, "3 lupi e {boh}");
  const t: Record<string, string> = { A: "[[B]]", B: "[[A]]", C: "oro", D: "una spada {[[C]]}" };
  const altra = (n: string) => (t[n] ? { corpo: t[n] } : null);
  assert.equal(tiraTabella({ corpo: "[[C]]" }, { altra, caso })!.testo, "oro");
  assert.ok(tiraTabella({ corpo: "[[A]]" }, { altra, caso }));
  assert.equal(tiraTabella({ corpo: "[[Manca]]" }, { caso })!.testo, "[[Manca]]");
  // In mezzo a una frase, anche attraverso un'altra tabella: così se ne fa un generatore.
  assert.equal(
    tiraTabella({ corpo: "Trovate {[[D]]}, e {[[Manca]]}" }, { altra, caso })!.testo,
    "Trovate una spada oro, e {[[Manca]]}",
  );
  assert.equal(tiraTabella({ corpo: "\n" }), null);
});

test("i numeri scritti valgono come nei manuali, col dado della tabella", () => {
  const corpo = "1-4 Niente\n5–9 Un lupo\n10 Il drago";
  assert.deepEqual(
    leggiTabella(corpo).map((r) => [r.testo, r.da, r.a, r.peso]),
    [
      ["Niente", 1, 4, 4],
      ["Un lupo", 5, 9, 5],
      ["Il drago", 10, 10, 1],
    ],
  );
  assert.equal(leggiTabella("01-95 Sì\n96-00 No").at(-1)!.a, 100);
  assert.deepEqual(
    leggiTabella("1. Sale\n2. Pepe").map((r) => r.testo),
    ["Sale", "Pepe"],
  );
  // Quantità, non numeri di riga; e un elenco fuori ordine resta com'è scritto.
  assert.deepEqual(
    leggiTabella("2 lupi\n3 orsi").map((r) => [r.testo, r.a]),
    [
      ["2 lupi", 1],
      ["3 orsi", 2],
    ],
  );
  assert.equal(leggiTabella("5. Sale\n2. Pepe")[0]!.testo, "5. Sale");
  const con = (n: number) => tiraTabella({ corpo, dado: "1d10" }, { caso: () => n })!;
  assert.deepEqual([con(0).testo, con(0.45).testo, con(0.99).testo], ["Niente", "Un lupo", "Il drago"]);
  // Un dado che va oltre l'ultima voce si ferma lì, uno che resta sotto parte dalla prima.
  assert.equal(tiraTabella({ corpo, dado: "2d10+20" }, { caso: () => 0.99 })!.testo, "Il drago");
  assert.equal(tiraTabella({ corpo: "2-6 A\n7-12 B", dado: "2d6" }, { caso: () => 0 })!.testo, "A");
  assert.equal(tiraTabella({ corpo: "2-6 A\n7-12 B" }, { caso: () => 0 })!.testo, "A");
});

test("una voce può valere solo per certi profili", () => {
  const corpo = "[durezza>3] fuoco\n[durezza<3] parole";
  assert.equal(tiraTabella({ corpo }, { profilo: { durezza: 5 } })!.testo, "fuoco");
  assert.equal(tiraTabella({ corpo }, { profilo: { durezza: 1 }, caso: () => 0.99 })!.testo, "parole");
  assert.equal(tiraTabella({ corpo }, { caso: () => 0 })!.testo, "fuoco");
});

test("un elenco si incolla com'è: tabella Markdown, punti o righe", () => {
  assert.deepEqual(daElenco("| d6 | Incontro |\n|---|---|\n| 1–2 | Lupi |\n| 3-6 | Niente |"), [
    "1–2 Lupi",
    "3-6 Niente",
  ]);
  assert.deepEqual(daElenco("- Sale\n* Pepe\n\n• Olio\nPane"), ["Sale", "Pepe", "Olio", "Pane"]);
});

test("una voce si corregge e si toglie senza toccare le altre", () => {
  const nota = "Testo\n\n```gdr-tabella\n- Pioggia\n2x Nebbia\n```\nFine\n";
  const [prima, seconda] = leggiTabella("- Pioggia\n2x Nebbia\n");
  const cambia = (r: { riga: number; scritta: string }, t: string) => cambiaRiga(nota, "tabella", r.riga, r.scritta, t);
  assert.equal(cambia(prima!, "Grandine"), nota.replace("Pioggia", "Grandine"));
  assert.equal(cambia(seconda!, ""), nota.replace("2x Nebbia\n", ""));
  assert.equal(cambiaRiga(nota, "tabella", 1, "altro", "x"), nota);
});
