import assert from "node:assert/strict";
import { test } from "node:test";
import { libro, prosa, type VoceLibro } from "../src/cuore/libro";

const una = (id: string, piu: Partial<VoceLibro> = {}): VoceLibro => ({
  id,
  nome: id,
  sotto: "Luogo",
  frase: "",
  testo: "",
  fatti: [],
  segreti: [],
  legami: [],
  immagine: "",
  stemma: false,
  ...piu,
});

test("del testo di una nota resta la prosa: niente proprietà, blocchi, commenti e immagini incorporate", () => {
  const nota =
    "---\ntipo: luogo\n---\n\n```gdr-scheda\n```\nUn porto.\n%% da rivedere %%\n![[foto.png]]\n\n## Moli\nDue.\n```gdr-legami\nx\n```\n";
  assert.equal(prosa(nota), "Un porto.\n\n## Moli\nDue.");
});

test("il libro salta i capitoli vuoti, collega solo ciò che contiene e separa i segreti", () => {
  const h = libro(
    {
      mondo: "Terre <d'Ambra>",
      premessa: "Un mare di [[dune]]",
      copertina: "",
      sottotitolo: "",
      storia: [],
      capitoli: [
        {
          nome: "Luoghi",
          voci: [una("Aster", { testo: "Vicino a [[Moli]] e [[Fuori]]", segreti: [["Retroscena", "x"]] }), una("Moli")],
        },
        { nome: "Oggetti", voci: [] },
      ],
    },
    (l) => l,
  );
  assert.ok(!h.includes("Oggetti") && !h.includes("Cronologia") && !h.includes("<d'Ambra>"));
  assert.match(h, /<a href="#[^"]+">Moli<\/a> e Fuori/);
  assert.match(h, /Riservato al master<\/p><dl><div><dt>Retroscena/);
  assert.equal(h.match(/Riservato al master/g)?.length, 1);
});
