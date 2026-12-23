import assert from "node:assert/strict";
import { test } from "node:test";
import { html, perIGiocatori, sito, type Pagina } from "../src/cuore/sito";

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
