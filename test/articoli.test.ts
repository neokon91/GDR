import assert from "node:assert/strict";
import { test } from "node:test";
import { conArticolo, riempi } from "../src/cuore/articoli";

test("un nome del mondo prende l'articolo che gli serve", () => {
  const casi: [string, string, string][] = [
    ["a", "[[Ordine del Prisma]]", "all'[[Ordine del Prisma]]"],
    ["per", "[[Ordine del Prisma]]", "per l'[[Ordine del Prisma]]"],
    ["di", "[[Il Sodalizio]]", "del [[Il Sodalizio|Sodalizio]]"],
    ["da", "[[Le Sorelle di Cenere]]", "dalle [[Le Sorelle di Cenere|Sorelle di Cenere]]"],
    ["da", "[[Gli Orfani]]", "dagli [[Gli Orfani|Orfani]]"],
    ["di", "[[L'Assemblea]]", "dell'[[L'Assemblea|Assemblea]]"],
    ["con", "[[Gilda dei Fari]]", "con la [[Gilda dei Fari]]"],
    ["in", "[[Mar di Quarzo]]", "nel [[Mar di Quarzo]]"],
    ["da", "[[Accademia]]", "da [[Accademia]]"],
    ["a", "[[Specchia]]", "a [[Specchia]]"],
    ["di", "[[Marta Lagorio]]", "di [[Marta Lagorio]]"],
    ["a", "[[Porto Cenere]]", "a [[Porto Cenere]]"],
    ["a", "[[Luoghi/Torre Alta|Torre Alta]]", "alla [[Luoghi/Torre Alta|Torre Alta]]"],
    ["da", "chi comanda da queste parti", "da chi comanda da queste parti"],
  ];
  for (const [prep, link, atteso] of casi) assert.equal(conArticolo(prep, link), atteso);
});

test("riempire un modello tocca solo i nomi, e solo dove serve", () => {
  const chi = (k: string) => ({ fazione: "[[Ordine del Prisma]]", luogo: "[[Specchia]]", "2d6": "7" })[k] ?? "";
  assert.equal(riempi("a {fazione}, che riscuote le multe", chi), "all'[[Ordine del Prisma]], che riscuote le multe");
  assert.equal(
    riempi("{fazione} nomina un uomo a {luogo}", chi),
    "l'[[Ordine del Prisma]] nomina un uomo a [[Specchia]]",
  );
  assert.equal(riempi("il caso {fazione}", chi), "il caso [[Ordine del Prisma]]");
  assert.equal(riempi("{fazione}", chi), "[[Ordine del Prisma]]");
  assert.equal(riempi("Per {2d6} giorni", chi), "Per 7 giorni");
});
