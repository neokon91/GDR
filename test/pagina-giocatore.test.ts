import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { leggiModulo } from "../src/cuore/modello";
import { personale } from "../src/cuore/pagina-giocatore";
import { perIGiocatori, sito, titoliDi } from "../src/cuore/sito";

const NOTA =
  "RISERVATO1\n\n## Per i giocatori\nIl faro è spento.\n\n### Per Ysolde\nRiconosci la voce.\n\n### Moli\nPieni di reti.\n\n## Per Bram\nIl guardiano ti deve dei soldi. %%RISERVATO2%%\n\n## Appunti\nRISERVATO3\n";
const tutti = [...titoliDi("Ysolde Ravn"), ...titoliDi("Bram Holt")];

test("quello che è per uno solo non esce per tutti, nemmeno dentro «Per i giocatori»", () => {
  assert.deepEqual(titoliDi("Ysolde Ravn"), ["per ysolde ravn", "per ysolde"]);
  assert.equal(perIGiocatori(NOTA, undefined, tutti), "Il faro è spento.\n\n### Moli\nPieni di reti.");
  assert.equal(perIGiocatori(NOTA, titoliDi("Ysolde Ravn")), "Riconosci la voce.");
  assert.equal(perIGiocatori(NOTA, titoliDi("Bram Holt")), "Il guardiano ti deve dei soldi.");
});

const m = leggiModulo(readFileSync("dati/moduli/dnd55.yaml", "utf8"), "dnd55", [])!;
const foglio = {
  ...{ nome: "Ysolde <Ravn>", dove: "Brina", immagine: "", frase: "", oggetti: [{ nome: "Lanterna", testo: "" }] },
  ...{
    carattere: [] as [string, string][],
    storia: "",
    fonti: ["Fonte."],
    magia: { cd: "CD 15", slot: [], pronti: [] },
  },
  numeri: { classe: "Mago", livello: 5, intelligenza: 18, pf: 20, pf_max: 27 },
};
const pagina = () =>
  personale(
    {
      foglio,
      slot: [{ nome: "Slot di 1º livello", quante: 4, usate: 1, breve: 0 }],
      risorse: [{ nome: "Punti", quante: 12, usate: 0, breve: 12 }],
      incantesimi: [
        { livello: "3º", voci: [{ nome: "Palla di fuoco", riga: "invocazione", testo: "Subisce **8d6**." }] },
      ],
      percorso: [{ sessione: "Sessione 2", cambi: ["livello 1 → 2"] }],
      soloLui: [{ titolo: "Il faro", testo: "Riconosci la voce di [[Tomas]]." }],
    },
    m,
    () => null,
  );
test("la pagina del giocatore ha i segni da tenere e il testo degli incantesimi", () => {
  const h = pagina().html;
  assert.match(h, /Mago, livello 5/);
  assert.match(h, /data-n="Punti ferita" data-q="27" data-u="7"/);
  assert.equal(h.match(/aria-label="Slot di 1º livello"/g)?.length, 4);
  assert.match(h, /Riposo breve/);
  // I punti ferita stanno nel contatore, e una casella vuota qui non serve.
  assert.doesNotMatch(h, /PF massimi|PF adesso|Velocità/);
  assert.match(h, /<strong>8d6<\/strong>/);
  assert.match(h, /Solo per te[^]*voce di Tomas/);
  assert.match(h, /Percorso[^]*Sessione 2[^]*livello 1 → 2/);
  assert.ok(!h.includes("<Ravn>"));
});
test("senza note pubblicate la pagina è solo la scheda; il sito di tutti resta com'era", () => {
  const da = (prima: ReturnType<typeof pagina> | null) => sito("Brina", [], () => null, { prima });
  assert.match(da(pagina()), /<header hidden>/);
  assert.match(da(pagina()), /<title>Ysolde/);
  assert.doesNotMatch(da(null), /class="io"|gdr "/);
});
test("la storia ha un posto suo, e con un momento solo non c'è", () => {
  const m = { id: "a", nome: "L'assedio", quando: "1003", cosa: "", frase: "Con [[Voss]] alle porte", epoca: false },
    con = (storia: (typeof m)[]) => sito("Brina", [], () => null, { storia });
  assert.match(
    con([m, { ...m, id: "b", epoca: true }]),
    /href="#storia"[\s\S]*<article id="storia">[\s\S]*Con Voss alle porte/,
  );
  assert.doesNotMatch(con([m]), /id="storia"/);
});
