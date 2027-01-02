import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parse } from "yaml";
import {
  basta,
  cheBottega,
  costo,
  dalBanco,
  leggiMerce,
  leggiPrezzo,
  rifornisci,
  rischioFurto,
  ritocca,
  scriviMerce,
  siConsuma,
} from "../src/cuore/bottega";
import { leggiRaccolta } from "../src/cuore/catalogo";
import { componi, terreni, terrenoDi, vive } from "../src/cuore/incontri";
import { leggiRegole } from "../src/cuore/regole";
import { valgono } from "../src/cuore/sfida";
import { testo, type Dati } from "../src/cuore/valori";

const regole = leggiRegole((parse(readFileSync("dati/moduli/dnd55.yaml", "utf8")) as Dati).regole);
const { voci } = leggiRaccolta(readFileSync("dist/contenuti/SRD 5.2.1 italiano.json", "utf8"), "srd");
const VALE = regole.monete;
const cicla = () => {
  let i = 0;
  return () => (i = (i * 7 + 3) % 97) / 97;
};

test("la merce si legge come si scrive, e si riscrive uguale", () => {
  for (const r of [
    "3 × Pozione di guarigione, 50 mo",
    "Letto in camerata, 2 ma",
    "0 × Corda",
    "Mappa, vecchia e strappata",
  ])
    assert.equal(scriviMerce(leggiMerce(r)!), r);
  assert.deepEqual(dalBanco("3 pozioni di guarigione a 50 mo"), {
    nome: "Pozioni di guarigione",
    quanti: 3,
    prezzo: { quante: 50, che: "mo" },
  });
  assert.deepEqual(dalBanco("una mappa della costa, 5 corone"), {
    nome: "Mappa della costa",
    quanti: 1,
    prezzo: { quante: 5, che: "corone" },
  });
  assert.equal(dalBanco("un anello da 2 mo")!.prezzo!.quante, 2);
  assert.equal(dalBanco("corda")!.prezzo, undefined);
  assert.equal(leggiMerce(""), null);
});
test("i prezzi si dicono nelle monete che si usano, anche contrattando", () => {
  assert.deepEqual(leggiPrezzo("0,1 mo", VALE), { quante: 1, che: "ma" });
  assert.deepEqual(leggiPrezzo("1.500 mo", VALE), { quante: 1500, che: "mo" });
  assert.deepEqual(ritocca({ quante: 50, che: "mo" }, 0.9, VALE), { quante: 45, che: "mo" });
  assert.deepEqual(ritocca({ quante: 1, che: "mo" }, 0.5, VALE), { quante: 5, che: "ma" });
  assert.deepEqual(ritocca({ quante: 1, che: "mr" }, 0.5, VALE), { quante: 1, che: "mr" });
  assert.deepEqual(ritocca({ quante: 10, che: "corone" }, 1.1, {}), { quante: 11, che: "corone" });
});
test("ogni bottega si riconosce dal nome e ha qualcosa da vendere", () => {
  const tutte = regole.botteghe;
  const che = (...d: string[]) => cheBottega(tutte, ...d)?.id;
  assert.equal(che("Fucina di Gaspare"), "fabbro");
  assert.equal(che("Da Gaspare", "Erboristeria"), "erborista");
  assert.equal(che("Bottega di carte di Nella"), "cartoleria");
  assert.equal(che("La torre"), undefined);
  for (const b of tutte) {
    const m = rifornisci(b, voci, regole, cicla());
    assert.ok(m.length > 2, b.id);
    for (const x of m) assert.ok(x.prezzo && x.prezzo.quante >= 1, `${b.id}: ${x.nome}`);
  }
  assert.ok(
    !rifornisci(
      tutte.find((b) => b.id === "fabbro")!,
      voci,
      { ...regole, botteghe: [] },
    ).some((x) => x.nome === "Pistola"),
  );
  assert.ok(basta([{ quante: 1, che: "mo" }], { quante: 10, che: "ma" }, VALE));
  assert.ok(
    !basta([{ quante: 1, che: "mo" }], { quante: 11, che: "ma" }, VALE) && !basta([], { quante: 1, che: "mr" }, VALE),
  );
  assert.ok(basta([], { quante: 5, che: "corone" }, VALE));
  const letto = voci.find((v) => v.nome === "Locanda Modesto")!;
  assert.ok(
    siConsuma(regole, letto) &&
      !siConsuma(
        regole,
        voci.find((v) => v.nome === "Corda")!,
      ),
  );
  const rara = voci.find((v) => v.riga.startsWith("pozione, non comune"))!;
  assert.deepEqual(costo(regole, rara), { quante: 200, che: "mo" });
});
test("ogni nome dell'habitat trova un mostro, e gli scontri proposti stanno nella difficoltà chiesta", () => {
  const mostri = voci.filter((v) => v.tipo === "creatura");
  const { habitat } = regole;
  for (const [t, nomi] of Object.entries(habitat))
    for (const n of nomi)
      assert.ok(
        mostri.some((v) => vive({ ...regole, habitat: { x: [n] } }, "x", v.nome)),
        `${t}: ${n}`,
      );
  assert.ok(!vive(regole, "foresta", "Orca assassina") && vive(regole, "foresta", "Lupo feroce"));
  assert.equal(terrenoDi(regole, [{ genere: "stanza" }, { terreno: "foresta" }]), "sotterraneo");
  assert.equal(terrenoDi(regole, [{ genere: "natura", terreno: "palude" }]), "palude");
  for (const t of terreni(regole))
    for (const [min, max] of [
      [150, 300],
      [450, 800],
      [3000, 4400],
    ] as const) {
      const tra = mostri
        .filter((v) => vive(regole, t, v.nome))
        .map((v) => ({ nome: v.nome, pe: valgono(regole, v.gioco) ?? 0, famiglia: testo(v.campi.genere) }));
      const pp = componi(tra, min, max, 4);
      assert.ok(pp.length >= 2, `${t} ${max}: ${pp.length}`);
      for (const p of pp) assert.ok(p.pe >= min && p.pe <= max && p.chi.every((c) => c.quanti >= 1 && c.quanti <= 8));
    }
  // Gli abitanti del luogo hanno la priorità.
  const [prima] = componi(
    [
      { nome: "Bavoso", pe: 100, famiglia: "melma", suo: true },
      { nome: "Lupo", pe: 50, famiglia: "bestia" },
    ],
    150,
    300,
    4,
  );
  assert.equal(prima!.chi[0]!.nome, "Bavoso");
});

test("la merce rubata si riconosce in base alla notorietà, meno facilmente da un ricettatore", () => {
  assert.deepEqual(
    [1, 3, 5].map((n) => rischioFurto(n, false)),
    [1, 3, 5],
  );
  assert.deepEqual(
    [1, 3, 5].map((n) => rischioFurto(n, true)),
    [0, 0, 2],
  );
  assert.equal(rischioFurto(undefined, false), 2);
});
