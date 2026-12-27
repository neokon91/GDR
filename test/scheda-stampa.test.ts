import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { leggiModulo } from "../src/cuore/modello";
import { paginaScheda } from "../src/cuore/scheda-stampa";

const vuoto = {
  nome: "Ilsa <x>",
  dove: "Cortia",
  immagine: "",
  frase: "",
  oggetti: [],
  carattere: [["Credenza", "Tutto <si> paga"]] as [string, string][],
  storia: "",
  fonti: [],
  magia: null,
};
const modulo = (id: string) => leggiModulo(readFileSync(`dati/moduli/${id}.yaml`, "utf8"), id, [])!;

test("la scheda stampata dice chi è, coi segni al posto giusto e i PF da scrivere a matita", () => {
  const h = paginaScheda(
    {
      ...vuoto,
      numeri: {
        classe: "Ladra",
        livello: 4,
        destrezza: 16,
        iniziativa: 3,
        pf: 7,
        pf_max: 31,
        abilita: { Furtività: 7 },
      },
    },
    modulo("dnd55"),
  );
  assert.match(h, /<p>Ladra, livello 4<\/p>/);
  assert.match(h, /DES<\/small><b>.3<\/b><i>16/);
  assert.match(h, /Iniziativa<\/small><b>.3</);
  assert.match(h, /PF adesso<\/small><b><\/b>/);
  assert.match(h, /Furtività .7/);
  assert.doesNotMatch(h, /Ilsa <x>/);
});
test("vale per ogni gioco, e anche senza", () => {
  assert.match(paginaScheda({ ...vuoto, numeri: { for: 12 } }, modulo("cairn")), /FOR<\/small><b>12/);
  assert.match(
    paginaScheda({ ...vuoto, numeri: {}, storia: "Nata sul molo." }, null),
    /Credenza\.<\/b> Tutto &#60;si[^]*Nata sul molo/,
  );
});

test("un incantatore ha sul foglio gli slot da barrare e gli incantesimi pronti", () => {
  const h = paginaScheda(
    {
      ...vuoto,
      numeri: { classe: "Mago", slot: { 1: 4 }, slot_usati: { 1: 2 }, preparati: ["Luce"] },
      magia: { cd: "CD 14", slot: [["1º", 4]], pronti: [["Trucchetti", ["Luce"]]] },
    },
    modulo("dnd55"),
  );
  // Quelli spesi oggi non si stampano: si parte riposati.
  assert.match(h, /1º (?:<i><\/i>){4}<\/span>/);
  assert.match(h, /<b>Trucchetti<\/b> Luce/);
  assert.doesNotMatch(h, /Slot usati|Slot incantesimo/);
});

test("le risorse di classe si barrano a matita", () => {
  const h = paginaScheda({ ...vuoto, numeri: { classe: "Barbaro" }, risorse: [["Ira", 3]] }, modulo("dnd55"));
  assert.match(h, /Ira (?:<i><\/i>){3}<\/span>/);
});
