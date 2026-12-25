import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { leggiModello } from "../src/cuore/modello";
import { html, perIGiocatori, senzaMandanti, sito, type Pagina } from "../src/cuore/sito";

test("sito: esce solo quello che è svelato", () => {
  const nota =
    "---\ntipo: luogo\nsvelata: true\n---\n\n```gdr-scheda\n```\nSEGRETO1\n\n## Per i giocatori\nUn porto. %%SEGRETO2%%\n\n### Moli\n[[Korbin|Un tale]] e [[Aster]] <script>x</script>\n```gdr-legami\nSEGRETO3\n```\nSEGRETO4\n## Altro\nSEGRETO5\n";
  const t = perIGiocatori(nota);
  assert.ok(!/SEGRETO/.test(t) && /Moli/.test(t));
  assert.ok(!/SEGRETO/.test(perIGiocatori("## Per i giocatori\nciao %%SEGRETO\nancora")));
  assert.equal(perIGiocatori("SEGRETO"), "");
  const h = html(t, (l) => (l === "Aster" ? "Luoghi/Aster.md" : null));
  assert.ok(h.includes("Un tale e <a href=") && !h.includes("Korbin") && !h.includes("<script>"));
  assert.equal(
    html("- a\n- b\n\n1. c", () => null).replace(/\n/g, ""),
    "<ul><li>a</li><li>b</li></ul><ol><li>c</li></ol>",
  );
  assert.equal(
    html("*a* e 2 * 3 * 4 snake_case_x", () => null),
    "<p><em>a</em> e 2 * 3 * 4 snake_case_x</p>",
  );
  const p: Pagina = {
    id: "Luoghi/Città Alta.md",
    nome: 'A "b" <i>',
    tipo: "Luogo",
    gruppo: "Luoghi",
    testo: "x",
    fatti: [["Genere", "<b>"]],
    legami: [],
    immagine: "",
  };
  const s = sito("M</title>", [p], () => null);
  assert.ok(!s.includes("<i>") && !s.includes("M</title></title>"));
  const id = /article id="([^"]+)"/.exec(s)![1]!;
  assert.ok(s.includes(`href="#${id}"`) && /^[\w-]+$/.test(id));
});

test("sito: i campi che servono solo al master sono tutti riservati", () => {
  const m = leggiModello(
    readFileSync("dati/tipi.yaml", "utf8"),
    null,
    [],
    [readFileSync("dati/pacchetti/profondo.yaml", "utf8")],
  );
  const pubblici = m.tipi.flatMap((t) => t.campi.filter((c) => !c.segreto).map((c) => `${t.id}.${c.chiave}`));
  for (const k of [
    "campagna.cambia",
    "luogo.difese",
    "personaggio.addosso",
    "evento.testimoni",
    "fazione.manca",
    "legge.interesse",
  ])
    assert.ok(!pubblici.includes(k), k);
  // Nessun tipo ha un campo «Segreto», «Aggancio» o «Prossima mossa» che esca.
  for (const k of pubblici) assert.doesNotMatch(k, /\.(verita|gancio|mossa|debolezza|vuole|teme|sa)$/);
  // La difesa di una missione è quella che prepara il gruppo.
  assert.ok(pubblici.includes("missione.difese"));
});

test("sito: una scena non dice chi c'è dietro, se non è svelato", () => {
  const t = "- La campana tace ([[Lapo Senzaluce]])\n- Parlano con [[Agnese]] ([[Ponte Sordo|al ponte]])";
  assert.equal(
    senzaMandanti(t, (l) => l === "Ponte Sordo"),
    "- La campana tace\n- Parlano con [[Agnese]] ([[Ponte Sordo|al ponte]])",
  );
});
