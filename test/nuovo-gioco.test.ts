import assert from "node:assert/strict";
import { test } from "node:test";
import { tira } from "../src/cuore/dadi";
import { rendi, rendiCompleto } from "../src/cuore/modelli";
import { leggiModulo } from "../src/cuore/modello";
import { scriviStatblock } from "../src/cuore/statblock";
import { BOZZA, chiaveDi, scriviGioco, type BozzaGioco } from "../src/cuore/nuovo-gioco";

const fai = (b: Partial<BozzaGioco>, presi: string[] = []) => {
  const guai: string[] = [],
    { id, yaml } = scriviGioco({ ...BOZZA, nome: "Prova", ...b }, new Set(presi)),
    m = leggiModulo(yaml, "prova.yaml", guai)!;
  assert.deepEqual(guai, [], yaml);
  assert.equal(m.id, id);
  return m;
};

test("un gioco dove si tira sotto il valore", () => {
  const m = fai({ nome: "Orrori d'archivio", modo: "sotto", valori: "Forza, Volontà", punti: "PF, Sanità" }),
    f = m.tiri.personaggio!.find((t) => t.nome === "Volontà")!;
  assert.deepEqual([m.id, m.dado], ["orrori_d_archivio", "1d100"]);
  assert.deepEqual([f.formula, rendiCompleto(f.riesce, { volonta: 55 })], ["1d100", "<= 55"]);
  assert.match(rendi(m.schede.creatura!, { sanita: 40, sanita_max: 60 }), /Sanità\*\* 40\/60/);
});

test("dado più valore, o più modificatore", () => {
  const formula = (modo: BozzaGioco["modo"], dado = "") => {
    const f = rendiCompleto(fai({ modo, dado, valori: "Mente" }).tiri.creatura![0]!.formula, { mente: 14 })!;
    assert.ok(tira(f), f);
    return f;
  };
  assert.deepEqual(
    [formula("somma"), formula("modificatore"), formula("somma", "2d6")],
    ["1d20+14", "1d20+2", "2d6+14"],
  );
});

test("nomi strani, doppi o già del nucleo non rompono niente", () => {
  const m = fai({ valori: 'Tipo, Passi, 4x4, 4 x 4, "Mira", Mira, —', punti: "PF, pf", altro: "Danno, Note: varie" });
  const chiavi = m.campi.personaggio!.map((c) => c.chiave);
  assert.equal(new Set(chiavi).size, chiavi.length);
  assert.ok(!chiavi.includes("tipo") && chiavi.includes("tipo_2") && chiavi.includes("v_4x4"));
  assert.equal(chiaveDi("Prova", new Set(["prova"])), "prova_2");
  fai({ valori: "", punti: "", altro: "" });
  fai({ nome: "Yes: # strano", modo: "nessuno", valori: "Uno" });
});

test("una parola sbagliata in un modulo si dice, e lo YAML rotto dice la riga", () => {
  const guai: string[] = [];
  leggiModulo("id: x\ncampo: {}\n", "x.yaml", guai);
  assert.equal(leggiModulo("id: x\nnome: [a\ndado: 1d6\n", "x.yaml", guai), null);
  assert.equal(guai[0], "x.yaml: «campo» non è riconosciuto. Forse «campi»?");
  assert.match(guai[1]!, /^x\.yaml: verificare la riga \d+$/);
});

test("lo statblock di Atlas si ricava dal gioco: punti col loro massimo, danno coi dadi, niente nomi del mondo", () => {
  const guai: string[] = [],
    { yaml } = scriviGioco(
      { ...BOZZA, nome: "Marea nera", valori: "Forza, Ruolo", punti: "Fiato", altro: "Rango" },
      new Set(),
      ["ruolo"],
    ),
    m = leggiModulo(yaml, "x", guai)!,
    t = JSON.parse(scriviStatblock(m)) as {
      id: string;
      fields: { key: string; label: string; type: string; meaning?: string }[];
    };
  assert.deepEqual(guai, []);
  assert.match(t.id, /^creatura-marea-nera-it-gdr[a-z0-9]{3}$/);
  assert.deepEqual([m.statblock.creatura, m.statblock.personaggio], [t.id, t.id]);
  assert.deepEqual(
    t.fields.slice(2).map((f) => [f.key, f.label, f.type, f.meaning]),
    [
      ["forza", "Forza", "number", undefined],
      ["ruolo_2", "Ruolo", "number", undefined],
      ["fiato_max", "Fiato", "number", "hit-points"],
      ["rango", "Rango", "text", undefined],
      ["danno", "Danno", "dice", undefined],
    ],
  );
});
