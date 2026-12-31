import assert from "node:assert/strict";
import { test } from "node:test";
import { voci } from "../src/cuore/dicerie";
import { rapportoDi } from "../src/cuore/grafo";
import { leggiRighe } from "../src/cuore/meccaniche";
import { mosse, muovi, scegliMossa, type Fazione } from "../src/cuore/mosse";
import { perIGiocatori, perTutti } from "../src/cuore/sito";
import { trova, vocabolario } from "../src/cuore/vocabolario";

const fazione = (x: Partial<Fazione>): Fazione => ({
  progetti: [],
  debole: false,
  durezza: 3,
  unita: 3,
  influenza: 3,
  metodi: [],
  rivali: [],
  ...x,
});

test("una fazione muove il suo obiettivo, ostacola una rivale o si riprende, secondo com'è fatta", () => {
  assert.deepEqual(mosse(fazione({})), []);
  const progetti = leggiRighe(["[6/6] Il ponte", "[2/6] Comprare il porto"], 6);
  const [m] = mosse(fazione({ progetti, metodi: ["corruzione"] }));
  assert.equal(m!.testo, "Comprare il porto: 3 di 6. Metodo: corruzione");
  // Le fazioni forti avanzano più velocemente; quelle deboli si consolidano.
  assert.equal(mosse(fazione({ progetti, influenza: 5 }))[0]!.passi, 2);
  const debole = mosse(fazione({ progetti, influenza: 5, debole: true }));
  assert.deepEqual(
    debole.map((x) => [x.che, x.passi]),
    [
      ["avanza", 1],
      ["consolida", 0],
    ],
  );
  assert.ok(mosse(fazione({ progetti, unita: 1 })).some((x) => x.che === "frena" && x.passi === -1));
  const rivali = [
    { id: "a", nome: "Lega", progetti: leggiRighe(["[1/6] Il pozzo"], 6) },
    { id: "b", nome: "Nuovi", progetti: leggiRighe(["[0/6] Niente ancora"], 6) },
  ];
  const contro = mosse(fazione({ rivali, durezza: 5 }));
  assert.deepEqual(
    contro.map((x) => [x.chi, x.testo]),
    [["a", "Ostacola [[Lega]]. Il pozzo: 0 di 6"]],
  );
});

test("un'altra mossa è davvero un'altra, e un obiettivo resta fra zero e la fine", () => {
  const tutte = mosse(fazione({ progetti: leggiRighe(["[5/6] Il porto"], 6), debole: true }));
  for (const caso of [0, 0.5, 0.999])
    assert.notEqual(scegliMossa(tutte, caso, tutte[0]!.testo)!.testo, tutte[0]!.testo);
  assert.equal(tutte[0]!.testo, "Il porto: obiettivo raggiunto");
  assert.equal(scegliMossa([], 0.5), null);
  const [r] = leggiRighe(["[5/6] Il porto"], 6);
  assert.deepEqual([muovi(r!, 2).passi, muovi(r!, 2).fatta, muovi(r!, -9).passi], [6, true, 0]);
});

test("una diceria nomina solo quello che della missione si sa", () => {
  const modelli = ["{committente} cerca gente", "si va a {luogo}", "c'è un lavoro"];
  assert.deepEqual(voci(modelli, {}), ["c'è un lavoro"]);
  assert.deepEqual(voci(modelli, { luogo: "[[Il Faro]]" }), ["si va al [[Il Faro|Faro]]"]);
});

test("un brano mostrato ai giocatori va nella loro sezione, mai in quella di uno solo", () => {
  const nota = "Testo.\n\n## Per i giocatori\n\nUna torre.\n\n### Per Vesna\n\nSolo sua.\n\n```gdr-legami\n```\n";
  const dopo = perTutti(nota, "## La porta\nÈ aperta.")!;
  assert.equal(perIGiocatori(dopo, undefined, ["per vesna"]), "Una torre.\n\n**La porta**\nÈ aperta.");
  assert.ok(dopo.endsWith("Solo sua.\n\n```gdr-legami\n```\n"));
  assert.equal(perTutti(dopo, "Una torre."), null);
  assert.equal(perTutti(nota, "```gdr-scontro\n```"), null);
  const nuova = perTutti("Testo.\n\n```gdr-legami\n```\n", "Un brano.")!;
  assert.equal(nuova, "Testo.\n\n## Per i giocatori\n\nUn brano.\n\n```gdr-legami\n```\n");
  assert.equal(perIGiocatori(perTutti("Solo testo", "Un brano.")!), "Un brano.");
});

test("le parole delle lingue si riconoscono intere, le più lunghe per prime", () => {
  const v = vocabolario([
    { nome: "Marino", parole: ["seth = mare", "oru seth: casa sul mare", "a = e", "senza significato"] },
    { nome: "Antico", parole: ["Seth = fine"] },
  ]);
  assert.equal(v.size, 2);
  const t = "Seth, l'oru seth e Sethar.";
  assert.deepEqual(
    trova(t, v).map((x) => [t.slice(x.da, x.a), x.senso]),
    [
      ["Seth", "mare (Marino); fine (Antico)"],
      ["oru seth", "casa sul mare (Marino)"],
    ],
  );
  assert.deepEqual(trova(t, vocabolario([])), []);
});

test("ogni rapporto ha un suo genere nella mappa", () => {
  assert.equal(rapportoDi("ama", "amico"), "famiglia");
  assert.equal(rapportoDi("caccia", "ostile"), "conflitti");
  assert.equal(rapportoDi("deve_a", ""), "altri");
});
