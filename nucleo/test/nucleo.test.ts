import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { racconta, riesce, tira } from "../src/dadi";
import { destinazione, leggiModello, leggiModulo, nomeFile, notaNuova, relazioniFra } from "../src/modello";
import { aggiungi, leggiBlocco, rendi, rendiCompleto, scriviBlocco } from "../src/motore";

const NOTA = "---\ntipo: sessione\n---\nprima\n\n```gdr-sessione\n# mio commento\nscene:\n  - testo: Il molo # qui\n    fatta: false\n```\n\ndopo ``` strano\n";
const BASE = readFileSync("dati/tipi.yaml", "utf8");

test("un'azione cambia solo il suo blocco", () => {
  const y = scriviBlocco(NOTA, "sessione", (d) => d.setIn(["scene", 0, "fatta"], true));
  assert.equal(y.replace("fatta: true", "fatta: false"), NOTA);
  const z = scriviBlocco(y, "sessione", (d) => aggiungi(d, "note", 'Dice: "no" # davvero\n``` ciao'));
  assert.deepEqual(leggiBlocco(z, "sessione")?.note, ['Dice: "no" # davvero\n``` ciao']);
  assert.ok(z.endsWith("dopo ``` strano\n") && z.includes("# mio commento"));
});
test("blocco vuoto, assente o rotto", () => {
  const v = "```gdr-sessione\n```\n";
  assert.equal(scriviBlocco(v, "sessione", (d) => aggiungi(d, "note", "a")), "```gdr-sessione\nnote:\n  - a\n```\n");
  assert.equal(scriviBlocco("ciao", "sessione", (d) => d.set("a", 1)), "ciao");
  const rotto = "```gdr-sessione\na: [1\n```\n";
  assert.equal(scriviBlocco(rotto, "sessione", (d) => d.set("a", 1)), rotto);
  assert.throws(() => leggiBlocco(rotto, "sessione"));
});
test("dadi", () => {
  assert.equal(tira("2d6+3", () => 0.999)?.totale, 15);
  assert.equal(tira("d20", () => 0)?.totale, 1);
  assert.equal(tira("1d6 - 1d4 + 2", () => 0)?.totale, 2);
  let i = 0; const v = [0, 0.5, 0.9, 0.2];
  const t = tira("4d6kh3", () => v[i++]!)!;
  assert.equal(t.totale, 4 + 6 + 2); assert.equal(racconta(t), "(1) + 4 + 6 + 2");
  for (const f of ["", "ciao", "3", "2d", "d1", "2d6x", "999d6", "2d6 3", "1d20+", "2d63d4"]) assert.equal(tira(f), null, f);
  assert.equal(riesce(12, "<= 12"), true); assert.equal(riesce(13, "<= 12"), false); assert.equal(riesce(1, ""), null);
});
test("modelli: Markdown, senza accesso al codice e senza numeri inventati", () => {
  assert.equal(rendi("{{nome}} {{mod 16}} {{mod 7}}", { nome: "[[A&B]]" }), "[[A&B]] +3 -2");
  assert.equal(rendiCompleto("1d20{{mod forza}}", {}), null);
  assert.equal(rendiCompleto("<= {{for}}", { for: 12 }), "<= 12");
  assert.equal(rendiCompleto("{{danno}}", {}), null);
  assert.ok(!/function|native/.test(rendi("{{constructor}}{{__proto__}}{{constructor.constructor}}", {})));
});
test("una scheda con valori mancanti non inventa e non lascia pezzi a metà", () => {
  const s = leggiModulo(readFileSync("dati/moduli/cairn.yaml", "utf8"), "cairn", [])!.schede.personaggio!;
  assert.equal(rendi(s, { for: 12, pf: 4 }), "**FOR** 12 · **DES** \u2014 · **VOL** \u2014 · **PF** 4/\u2014");
});
test("il modello del nucleo è integro e l'utente lo estende", () => {
  const guai: string[] = [];
  const m = leggiModello(BASE, null, guai);
  assert.deepEqual(guai, []); assert.equal(m.tipi.length, 6);
  const u = leggiModello(BASE, "tipi:\n  nave: { nome: Nave, cartella: ../Navi, campi: { ciurma: { tipo: numero } } }\n  luogo: { campi: { odore: { etichetta: Odore } } }\nrelazioni:\n  salpa_da: { da: [nave], a: [luogo, boh] }\n", guai);
  assert.equal(u.tipi.length, 7); assert.equal(u.tipi.find((t) => t.id === "nave")!.cartella, "Navi");
  assert.ok(u.tipi.find((t) => t.id === "luogo")!.campi.some((c) => c.chiave === "tensione"));
  assert.equal(guai.length, 1);
  assert.equal(leggiModello(BASE, "tipi: [", []).tipi.length, 6);
});
test("il nucleo non nomina un gioco", () => {
  assert.ok(!/d&d|5\.5e|cairn|classe armatura|punti ferita|\bgs\b/i.test(BASE.replace(/#.*/g, "")));
});
test("i moduli sono integri e i loro tiri tirano", () => {
  const m = leggiModello(BASE, null, []);
  for (const f of readdirSync("dati/moduli")) {
    const guai: string[] = [], mod = leggiModulo(readFileSync(`dati/moduli/${f}`, "utf8"), f, guai)!;
    assert.deepEqual(guai, [], f); assert.ok(tira(mod.dado), f);
    for (const [tipo, prove] of Object.entries(mod.tiri)) {
      assert.ok(m.tipi.some((t) => t.id === tipo));
      const dati = Object.fromEntries((mod.campi[tipo] ?? []).map((c) => [c.chiave, c.tipo === "numero" ? 12 : "1d8"]));
      for (const p of prove) { assert.ok(tira(rendiCompleto(p.formula, dati)!), p.nome); if (p.riesce) assert.notEqual(riesce(5, rendiCompleto(p.riesce, dati)), null); }
    }
    for (const s of Object.values(mod.schede)) assert.doesNotThrow(() => rendi(s, {}));
  }
});
test("relazioni nei due versi, le simmetriche una volta", () => {
  const m = leggiModello(BASE, null, []);
  const pl = relazioniFra(m, "personaggio", "luogo").map((r) => (r.inversa ? r.relazione.inversa : r.relazione.etichetta));
  assert.deepEqual(pl, ["Si trova in", "Controlla"]);
  assert.equal(relazioniFra(m, "fazione", "fazione").filter((r) => r.relazione.id === "nemico_di").length, 1);
  assert.equal(relazioniFra(m, "fazione", "fazione").filter((r) => r.relazione.id === "fa_parte_di").length, 2);
});
test("nomi e note nuove", () => {
  assert.equal(nomeFile('  La "Torre" / di [[Sale]]: #1. '), "La Torre di Sale 1");
  assert.equal(nomeFile("../..//"), ""); assert.equal(destinazione("[[Luoghi/Aster|la città]]"), "Luoghi/Aster");
  const t = leggiModello(BASE, null, []).tipi[0]!;
  const n = notaNuova(t, { atmosfera: 'dice "ciao": sì', si_trova_in: ["[[Costa]]"] }, "Testo.");
  assert.ok(n.startsWith('---\ntipo: luogo\natmosfera: "dice \\"ciao\\": sì"\nsi_trova_in:\n  - "[[Costa]]"\n---\n'));
});
