import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { leggiAggiunta, segna, stato } from "../src/cuore/aggiunte";
import { conta, tira, type Tiro } from "../src/cuore/dadi";
import { grado, leggiCondizione, leggiGradi } from "../src/cuore/gradi";
import { rendiCompleto } from "../src/cuore/modelli";
import { leggiModulo } from "../src/cuore/modello";
import { BOZZA, scriviGioco, type BozzaGioco } from "../src/cuore/nuovo-gioco";

const uscito = (totale: number, valore = totale, facce = 20): Tiro => ({
  formula: "",
  totale,
  bonus: totale - valore,
  dadi: [{ facce, valore, tenuto: true }],
});
const gioco = (b: Partial<BozzaGioco>) => {
  const guai: string[] = [],
    m = leggiModulo(scriviGioco({ ...BOZZA, nome: "Prova", valori: "Mente", ...b }, new Set()).yaml, "p", guai)!;
  assert.deepEqual(guai, []);
  return m;
};

test("si contano i successi invece di sommare", () => {
  const caso = [0.99, 0.5, 0.99, 0].values(),
    t = tira("4d6s6", () => caso.next().value!)!;
  assert.deepEqual([t.totale, t.dadi.map((d) => d.tenuto)], [2, [true, false, true, false]]);
  assert.ok(conta("5d10s8") && !conta("5d10kh3") && !tira("0d6s6"));
  const f = gioco({ modo: "mucchio", dado: "d10", da: "8" }).tiri.creatura![0]!;
  assert.deepEqual([rendiCompleto(f.formula, { mente: 3 }), f.gradi], ["3d10s8", true]);
});

test("sotto il valore: metà, un quinto, e il disastro di chi ne sa poco", () => {
  const { gradi, tiri } = gioco({ modo: "sotto", gradi: true }),
    dice = (n: number, v: number) => grado(uscito(n, n, 100), gradi, v);
  assert.ok(tiri.personaggio![0]!.gradi && !tiri.personaggio!.at(-1)!.gradi);
  assert.deepEqual(
    [dice(1, 65), dice(13, 65), dice(32, 65), dice(33, 65), dice(65, 65), dice(66, 65), dice(96, 65), dice(100, 65)],
    ["Critico", "Successo estremo", "Successo arduo", "Riesce", "Riesce", "Fallisce", "Fallisce", "Disastro"],
  );
  assert.deepEqual([dice(96, 49), dice(96, 50), dice(95, 49)], ["Disastro", "Fallisce", "Fallisce"]);
});

test("a fasce, e contro una difficoltà che si sa solo al tavolo", () => {
  const { gradi } = gioco({ modo: "fasce" });
  assert.deepEqual(
    [12, 9, 6].map((n) => grado(uscito(n), gradi, null)),
    ["Riesce", "Riesce, ma a un prezzo", "Fallisce"],
  );
  const dieci = gioco({ modo: "somma", gradi: true }).gradi;
  assert.equal(grado(uscito(25, 15), dieci, null), "critico fino a CD 15, riesce fino a 25, disastro da 35");
  assert.equal(grado(uscito(30, 20), dieci, null), "critico fino a CD 30, riesce fino a 39, mai un disastro");
  assert.equal(grado(uscito(11, 1), dieci, null), "riesce solo fino a CD 1, disastro oltre 11");
});

test("un grado scritto male si dice", () => {
  const guai: string[] = [];
  leggiGradi([{ nome: "Bene", se: "più di 3" }, { se: ">= 3" }], "x.yaml", guai);
  assert.equal(guai.length, 2);
  assert.equal(leggiCondizione("<= valore/0"), null);
});

test("le regole aggiuntive di serie sono integre", () => {
  for (const f of readdirSync("dati/aggiunte")) {
    const guai: string[] = [],
      a = leggiAggiunta(readFileSync(`dati/aggiunte/${f}`, "utf8"), f, guai)!;
    assert.deepEqual(guai, [], f);
    assert.ok(a.descrizione && a.tracce.length + a.domande.length, f);
    for (const t of a.tracce) for (const s of t.soglie) assert.ok(s.a <= t.massimo, `${f} ${s.a}`);
  }
});

test("le soglie contano salendo o scendendo, e ognuno può avere il suo massimo", () => {
  const leggi = (id: string) => leggiAggiunta(readFileSync(`dati/aggiunte/${id}.yaml`, "utf8"), id, [])!.tracce[0]!,
    stress = leggi("stress"),
    sanita = leggi("sanita");
  assert.deepEqual(stato(stress, {}), { ora: 0, massimo: 9, pesa: "" });
  assert.match(stato(stress, { tracce: { stress: 7 } }).pesa, /al limite/);
  assert.deepEqual(stato(sanita, { tracce: { sanita_max: 75 } }), { ora: 75, massimo: 75, pesa: "" });
  assert.match(stato(sanita, { tracce: { sanita: 20 } }).pesa, /Allucinazioni/);
  assert.equal(stato(stress, { tracce: { stress: 40 } }).ora, 9);
  const fm = {};
  segna(fm, "stress", 2);
  assert.deepEqual(fm, { tracce: { stress: 2 } });
  segna(fm, "stress", null);
  assert.deepEqual(fm, {});
});

test("una regola aggiuntiva scritta male dice che cosa correggere", () => {
  const guai: string[] = [];
  const a = leggiAggiunta("id: x\ntraccie: {}\ntracce: { paura: { masimo: 3 }, Oro: { massimo: 3 } }", "x.yaml", guai)!;
  assert.equal(a.tracce.length, 0);
  assert.deepEqual(guai, [
    "x.yaml: «traccie» non è riconosciuto. Forse «tracce»?",
    "x.yaml: paura: «masimo» non è riconosciuto. Forse «massimo»?",
    "x.yaml: a «paura» serve un massimo, da 1 a 999",
    "x.yaml: «Oro» non è un nome valido per una traccia: lettere minuscole, numeri e _",
  ]);
});

test("ogni sì di fine sessione ha dove finire", () => {
  const guai: string[] = [];
  assert.equal(leggiAggiunta(readFileSync("dati/aggiunte/bilancio.yaml", "utf8"), "b", guai)!.vale, "crescita");
  assert.equal(leggiAggiunta("id: x\ndomande: [a]\nvale: boh", "x", guai)!.vale, "");
  assert.match(guai.join(), /vale «boh»/);
});
