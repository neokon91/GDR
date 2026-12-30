import assert from "node:assert/strict";
import { test } from "node:test";
import { sorti } from "../src/cuore/sorte";

test("un appunto dice che fine ha fatto chi nomina, e si nega o si riferisce a un altro", () => {
  const casi: [string, string][] = [
    ["[[Oste Bruno]] è morto sugli scogli", "Oste Bruno mort"],
    ["Il gruppo uccide [[Oste Bruno]]", "Oste Bruno mort"],
    ["[[Tessa]] uccide [[Oste Bruno]]", "Oste Bruno mort"],
    ["[[Mara|la guardia]] viene catturata dai pirati", "Mara prigionier"],
    ["[[Fratelli Nasse]] si scioglie", "Fratelli Nasse sciolt"],
    ["[[Scogliera]] è sotto assedio", "Scogliera sotto assedio"],
    ["[[Oste Bruno]] non è morto", ""],
    ["[[Oste Bruno]] parla. Il cane è morto", ""],
    ["Trovato un morto vicino a [[Scogliera]]", ""],
    ["Osvaldo libera l'annegato", ""],
  ];
  for (const [t, atteso] of casi)
    assert.equal(
      sorti(t)
        .map((s) => `${s.link} ${s.opzione}`)
        .join(", "),
      atteso,
      t,
    );
});
