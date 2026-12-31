import assert from "node:assert/strict";
import { test } from "node:test";
import { parseDocument } from "yaml";
import { disegna, distanza, inventa, leggiEsagoni, scriviEsagoni, vicini } from "../src/cuore/esagoni";
import { aggiungi, cammino, fiumi, intera, senza, strade, viaggio } from "../src/cuore/percorsi";
import { conNebbia } from "../src/cuore/segnaposti";

const leggi = (y: string) => leggiEsagoni(parseDocument(y).toJS() as never)!;
const vuota = (colonne: number, righe: number) =>
  leggi(`terreno:\n${Array.from({ length: righe }, () => `  - "${".".repeat(colonne)}"`).join("\n")}`);
const continua = (l: string[]) => l.every((x, i) => !i || distanza(l[i - 1]!, x) === 1);

test("fiumi e strade si leggono, si riscrivono e si correggono a mano", () => {
  const y = 'terreno: ["pppp", "pppp", "pppa"]\nfiumi: ["0101 0102 0103"]\nvie: ["0101 0401", "9999 0101"]\n',
    g = leggi(y);
  assert.deepEqual(g.fiumi, [["0101", "0102", "0103"]]);
  // Un tratto definito dagli estremi è completato; gli esagoni esterni sono ignorati.
  assert.equal(g.vie.length, 1);
  assert.ok(continua(g.vie[0]!));
  const d = parseDocument(y);
  scriviEsagoni(d, g);
  assert.deepEqual(leggiEsagoni(d.toJS() as never), g);
  scriviEsagoni(d, { ...g, fiumi: [], vie: [] });
  assert.doesNotMatch(d.toString(), /fiumi|vie/);
});
test("una linea si allunga, non si ripete, e la gomma la divide", () => {
  const uno = aggiungi([], ["0101", "0102", "0103"]);
  assert.deepEqual(aggiungi(uno, ["0103", "0104"]), [["0101", "0102", "0103", "0104"]]);
  assert.deepEqual(aggiungi(uno, ["0102", "0101"]), uno);
  assert.deepEqual(
    senza([["0101", "0102", "0103", "0104", "0105"]], (i) => i === "0103"),
    [
      ["0101", "0102"],
      ["0104", "0105"],
    ],
  );
  assert.deepEqual(intera({ colonne: 4, righe: 4 }, ["0101", "0101", "0909"]), ["0101"]);
});
test("il mare lascia sempre della terra, e i fiumi scendono fino in fondo", () => {
  let coste = 0;
  for (const mare of ["costa", "isola", "arcipelago"] as const)
    for (let seme = 1; seme < 30; seme++) {
      const g = vuota(14, 12),
        t = inventa(g, "temperato", seme, mare),
        acqua = [...t.values()].filter((x) => x === "a").length / t.size;
      assert.ok(acqua > 0.08 && acqua < 0.85, `${mare} ${seme}: ${acqua}`);
      if ([...t.values()].includes("k")) coste++;
      for (const f of fiumi({ ...g, terreno: t }, seme)) {
        assert.ok(continua(f) && f.length > 2 && new Set(f).size === f.length);
        assert.ok(!f.slice(0, -1).some((i) => t.get(i) === "a"), "un fiume non attraversa il mare");
      }
    }
  // Sono ammessi pochi esagoni di bosco adiacenti all'acqua.
  assert.ok(coste > 80, String(coste));
  assert.ok(![...inventa(vuota(14, 12), "temperato", 3).values()].includes("a"));
});
test("le strade uniscono i luoghi per terra, e chi viaggia le segue quando fa prima", () => {
  const g = leggi('km: 10\nterreno: ["pmmmp", "pmmmp", "ppppp", "ppppp"]'),
    vie = strade(g, ["0101", "0501"]);
  assert.equal(vie.length, 1);
  assert.ok(vie[0]!.length > 5, "gira intorno ai monti");
  const massimo = (t: string) => (t === "montagna" ? "lento" : "veloce");
  const senzaVie = viaggio(g, "0101", "0501", "normale", massimo),
    con = viaggio({ ...g, vie: [["0101", "0201", "0301", "0401", "0501"]] }, "0101", "0501", "normale", massimo);
  assert.equal(senzaVie.via.length, 4);
  assert.ok(con.ore < senzaVie.ore);
  // Due isole non sono collegate da strade.
  const isole = leggi('terreno: ["paap", "paap"]');
  assert.deepEqual(strade(isole, ["0101", "0401"]), []);
  assert.deepEqual(
    cammino(
      g,
      "0101",
      (i) => i === "0101",
      () => 1,
    ),
    ["0101"],
  );
});
test("ai giocatori si mostra solo il pezzo di strada che hanno percorso", () => {
  const g = leggi('terreno: ["pppp"]\nvie: ["0101 0201 0301 0401"]\nvisti: ["xx.."]'),
    quanti = (s: string) => (s.match(/stroke-dasharray="6 3.5"/g) ?? []).length;
  assert.equal(quanti(disegna(g, { per: "giocatori" })), 1);
  assert.equal(quanti(disegna({ ...g, visti: new Set(["0101", "0301"]) }, { per: "giocatori" })), 0);
  assert.ok(vicini(g, "0201").includes("0301"));
});
test("la nebbia di Atlas si apre dove il gruppo è stato, e quella del master resta", () => {
  const p = [{ x: 0, y: 0 }],
    fog = (j: string) => JSON.parse(j).state.objects.fog,
    vuoto = '{"state":{"objects":{"fog":{"fog_mia":{"id":"fog_mia"}},"pins":{}}}}',
    nata = conNebbia(vuoto, new Map([["0101", p]]), 100, [50, 40]);
  assert.deepEqual(Object.keys(fog(nata)), ["fog_mia", "fog_gdr_tutto", "fog_gdr_0101"]);
  assert.equal(fog(nata).fog_gdr_tutto.width, 50);
  const dopo = conNebbia(nata, new Map([["0102", p]]), 200);
  assert.deepEqual(Object.keys(fog(dopo)), ["fog_mia", "fog_gdr_tutto", "fog_gdr_0102"]);
  assert.ok(fog(dopo).fog_gdr_0102.timestamp > 200 && fog(dopo).fog_gdr_0102.isErasing);
  // La nebbia rimossa dal master non è ripristinata.
  assert.equal(conNebbia(vuoto, new Map([["0101", p]]), 300), vuoto);
});
