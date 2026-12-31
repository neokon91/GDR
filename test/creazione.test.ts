import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { leggiRaccolta } from "../src/cuore/catalogo";
import {
  componi,
  compra,
  daScegliere,
  delBackground,
  distribuisci,
  metodi,
  restano,
  scambia,
  tiraPunteggi,
  type Scelte,
} from "../src/cuore/creazione";
import { leggiModulo } from "../src/cuore/modello";
import { leggiRegole } from "../src/cuore/regole";

const modulo = (id: string) => leggiModulo(readFileSync(`dati/moduli/${id}.yaml`, "utf8"), id, [])!;
const dnd = modulo("dnd55"),
  c = dnd.regole.creazione!;
const SRD = "dist/contenuti/SRD 5.2.1 italiano.json";
const voci = existsSync(SRD) ? leggiRaccolta(readFileSync(SRD, "utf8"), SRD).voci : [];
const voce = (nome: string, genere: string) => voci.find((v) => v.nome === nome && v.genere === genere) ?? null;

test("i tre metodi: serie pronta, 27 punti, quattro dadi e si toglie il più basso", () => {
  assert.deepEqual(metodi(c), ["serie", "punti", "tiro"]);
  assert.equal(restano(c, compra(c)), 27);
  // La serie predefinita ha lo stesso costo dei punti disponibili.
  assert.equal(restano(c, distribuisci(c, c.serie)), 0);
  assert.equal(restano(c, { ...compra(c), forza: 16 }), null);
  const t = tiraPunteggi(c, () => 0.99);
  assert.equal(t.length, 6);
  assert.equal(t[0]!.valore, 18);
  assert.equal(t[0]!.dadi.filter((d) => d.tenuto).length, 3);
  for (const x of tiraPunteggi(c)) assert.ok(x.valore >= 3 && x.valore <= 18);
});
test("i punteggi alti vanno dove servono, e scambiarli non ne inventa", () => {
  const mago = distribuisci(c, [8, 15, 10, 14, 12, 13], "Mago");
  assert.equal(mago.intelligenza, 15);
  assert.equal(mago.forza, 8);
  const dopo = scambia(mago, "forza", 15);
  assert.deepEqual([dopo.forza, dopo.intelligenza], [15, 8]);
  assert.deepEqual(Object.values(dopo).sort(), Object.values(mago).sort());
  for (const [classe, ordine] of Object.entries(c.consigliate)) {
    assert.deepEqual([...ordine].sort(), [...c.caratteristiche].sort(), classe);
    assert.ok(classe in dnd.regole.giocante.dado_vita);
  }
});
test("un'abilità che non esiste, una serie corta o un tiro sbagliato si dicono", () => {
  const guai: string[] = [];
  leggiRegole({ creazione: { caratteristiche: ["a", "b"], serie: [1], tiro: "boh", altro: 1 } }, "x", guai);
  assert.equal(guai.length, 3, guai.join("\n"));
  assert.equal(leggiRegole({}).creazione, null);
});
const scelte = (x: Partial<Scelte>): Scelte => ({
  classe: "",
  specie: "",
  background: "",
  livello: 1,
  base: {},
  aumenti: {},
  abilita: [],
  voci: { classe: null, specie: null, background: null },
  ...x,
});
test("un guerriero nano soldato di 1º livello", { skip: !voci.length }, () => {
  const classe = voce("Guerriero", "Classi"),
    background = voce("Soldato", "Origini"),
    specie = voce("Nano", "Origini");
  assert.deepEqual(delBackground(c, background).caratteristiche, ["forza", "destrezza", "costituzione"]);
  assert.equal(daScegliere(c, classe).quante, 2);
  assert.ok(daScegliere(c, classe).fra.includes("percezione"));
  assert.equal(daScegliere(c, voce("Bardo", "Classi")).fra.length, 18);
  const d = componi(
    dnd.regole,
    scelte({
      classe: "Guerriero",
      specie: "Nano",
      background: "Soldato",
      base: distribuisci(c, c.serie, "Guerriero"),
      aumenti: { forza: 2, costituzione: 1 },
      abilita: ["percezione", "storia"],
      voci: { classe, specie, background },
    }),
  );
  assert.deepEqual([d.forza, d.costituzione, d.destrezza], [17, 14, 14]);
  // Dado vita d10, +2 di Costituzione, +1 della specie.
  assert.deepEqual([d.pf_max, d.pf, d.ca, d.bc, d.iniziativa], [13, 13, 12, 2, 2]);
  assert.deepEqual(d.tiri_salvezza, { Forza: 5, Costituzione: 4 });
  assert.deepEqual(Object.keys(d.abilita as object), ["Atletica", "Intimidire", "Percezione", "Storia"]);
  assert.equal(d.velocita, "9 m");
  assert.equal(d.creatura, "umanoide (nano)");
  assert.match(JSON.stringify(d.tratti), /Resilienza Nanica.*Stile di Combattimento.*Aggressore Selvaggio/);
  const sa = dnd.campi.personaggio!.map((x) => x.chiave);
  for (const k of Object.keys(d)) assert.ok(sa.includes(k), k);
});
test("ogni classe, specie e background del catalogo si legge", { skip: !voci.length }, () => {
  for (const nome of Object.keys(dnd.regole.giocante.dado_vita)) {
    const v = voci.find((x) => x.genere === "Classi" && x.nome.toLowerCase() === nome)!;
    assert.ok(daScegliere(c, v).quante >= 2, nome);
    const d = componi(
      dnd.regole,
      scelte({
        classe: v.nome,
        base: distribuisci(c, c.serie, nome),
        voci: { classe: v, specie: null, background: null },
      }),
    );
    assert.equal(Object.keys(d.tiri_salvezza as object).length, 2, nome);
    assert.ok((d.pf_max as number) >= 6, nome);
  }
  for (const v of voci.filter((x) => x.riga === "background")) {
    const b = delBackground(c, v);
    assert.deepEqual([b.caratteristiche.length, b.abilita.length], [3, 2], v.nome);
  }
});
test("senza scegliere niente non si scrive niente di inventato, e Cairn ha i suoi tiri", () => {
  assert.deepEqual(componi(dnd.regole, scelte({})), { livello: 1 });
  const cairn = modulo("cairn"),
    x = cairn.regole.creazione!;
  assert.deepEqual(metodi(x), ["tiro"]);
  const d = componi(
    cairn.regole,
    scelte({
      base: distribuisci(
        x,
        tiraPunteggi(x).map((t) => t.valore),
      ),
    }),
    () => 0,
  );
  assert.deepEqual(Object.keys(d).sort(), ["des", "for", "pf", "pf_max", "vol"]);
  assert.equal(d.pf_max, 1);
});
