import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parse } from "yaml";
import { farebbe, TONO } from "../src/cuore/assi";
import { finitoDavvero, frase } from "../src/cuore/conseguenze";
import { genera, leggiGeneratori, nomiDa } from "../src/cuore/generatori";
import { chiModifica, leggiModello, leggiModulo, riguarda } from "../src/cuore/modello";
import { BASE } from "../src/cuore/modello-base";
import { punti, SENZA_REGOLE } from "../src/cuore/regole";
import { atteggiamento, muovi, riflesso } from "../src/cuore/reputazione";
import { colpisci, influenza, inMedia, sfida, valgono } from "../src/cuore/sfida";
import { annata, inFamiglia } from "../src/cuore/stagione";
import { tiraTabella } from "../src/cuore/tabelle";
import { argomenta, comincia, esito, finita } from "../src/cuore/trattativa";
import { evento } from "../src/cuore/viaggio";
import { leggiTutti } from "./aiuti";

const DND = readFileSync("dati/moduli/dnd55.yaml", "utf8");
const dnd = leggiModulo(DND, "dnd", [])!;

test("chi non ha un'opinione sua prende quella del gruppo più vicino", () => {
  const lega = { nota: "Lega", peso: 4, come: "fa parte di", valore: "ostile" },
    porto = { nota: "Porto", peso: 1, come: "vive a", valore: "alleato" };
  assert.deepEqual(atteggiamento("", [porto, lega]), { valore: "ostile", da: "Lega", come: "fa parte di" });
  assert.deepEqual(atteggiamento("amichevole", [lega]), { valore: "amichevole", da: null, come: "" });
  assert.equal(atteggiamento("", []).valore, "");
  // A parità di distanza prevale l'atteggiamento più marcato.
  assert.equal(atteggiamento("", [{ ...lega, nota: "Altra", valore: "diffidente" }, lega]).da, "Lega");
  assert.deepEqual([muovi("", 1), muovi("ostile", -1), muovi("alleato", -1)], ["amichevole", "ostile", "amichevole"]);
  assert.deepEqual([riflesso("alleato_di", -1), riflesso("nemico_di", -1), riflesso("ama", 1)], [-1, 1, 0]);
});

test("una trattativa finisce, e da ogni punto si sa com'è andata", () => {
  let t = comincia("neutrale");
  assert.deepEqual([t.interesse, t.pazienza], [2, 3]);
  for (let i = 0; i < 3; i++) t = argomenta(t, "tocca");
  assert.ok(finita(t));
  assert.match(esito(t), /più di quanto/);
  assert.equal(argomenta(t, "irrita"), t);
  let male = comincia("ostile", 1);
  while (!finita(male)) male = argomenta(male, "irrita");
  assert.match(esito(male), /dito/);
});

test("ogni faccia dei dadi vuol dire qualcosa", () => {
  assert.equal(new Set([1, 2, 3, 4, 5, 6].map(evento)).size, 6);
  assert.equal(new Set([1, 2, 3, 4, 5, 6].map(inFamiglia)).size, 6);
  assert.deepEqual([annata(1).verso, annata(7).verso, annata(12).verso], [-1, 0, 1]);
  const coraggio = leggiModello(BASE, null, [])
    .tipi.find((t) => t.id === "personaggio")!
    .campi.find((c) => c.chiave === "coraggio")!;
  assert.deepEqual([farebbe(coraggio, 5, 5), farebbe(coraggio, 5, 6)], [coraggio.poli[1], coraggio.poli[0]]);
});

test("la difficoltà di D&D 5.5 torna con gli esempi del manuale", () => {
  // Cinque personaggi di livello 5, difficoltà moderata: 750 × 5.
  const s = sfida(dnd.regole, [5, 5, 5, 5, 5], 3750)!;
  assert.deepEqual([s.nome, s.soglie[1]!.punti], ["moderata", 3750]);
  assert.equal(sfida(dnd.regole, [5, 5, 5, 5, 5], 3751)!.nome, "alta");
  assert.equal(sfida(dnd.regole, [15, 15, 15, 15, 15, 15], 46801)!.nome, "più che alta");
  assert.equal(sfida(SENZA_REGOLE, [5], 100), null);
  assert.deepEqual([punti("5.900"), punti("1/4"), punti("200")], [5900, undefined, 200]);
  assert.deepEqual([valgono(dnd.regole, { gs: "1/4" }), valgono(dnd.regole, { pe: "1.100", gs: "1" })], [50, 1100]);
  assert.equal(valgono(dnd.regole, {}), undefined);
  assert.deepEqual([inMedia("3"), inMedia("2d4"), inMedia("1d6+1")], [3, 5, 4.5]);
  for (let l = 1; l <= 20; l++) assert.ok(sfida(dnd.regole, [l], 1), `livello ${l}`);
});

test("resistenze, vulnerabilità e concentrazione", () => {
  const r = dnd.regole;
  assert.deepEqual(colpisci(r, { resistenze: "freddo, fuoco" }, 7, "fuoco"), {
    danni: 3,
    perche: "resistenza",
    concentrazione: 10,
  });
  assert.equal(colpisci(r, { vulnerabilita: "tuono" }, 15, "tuono").concentrazione, 15);
  assert.equal(colpisci(r, { immunita: "veleno" }, 40, "veleno").danni, 0);
  assert.equal(colpisci(r, {}, 90, "").concentrazione, 30);
  assert.deepEqual(influenza(r, { intelligenza: 18 }, "ostile"), {
    cd: 18,
    nota: "con svantaggio",
    prove: influenza(r, {}, "")!.prove,
  });
  assert.equal(influenza(r, {}, "neutrale")!.cd, 15);
});

test("le regole della casa cambiano solo quello che nominano", () => {
  const casa =
    "modifica: dnd55\nregole: { influenza: { cd: 13 } }\ncampi: { personaggio: { sanita: { etichetta: Sanità, tipo: numero } } }";
  assert.equal(chiModifica(casa), "dnd55");
  assert.equal(chiModifica(DND), "");
  const guai: string[] = [],
    m = leggiModulo(DND, "casa", guai, casa)!;
  assert.deepEqual(guai, []);
  assert.equal(influenza(m.regole, {}, "")!.cd, 13);
  assert.equal(influenza(m.regole, { intelligenza: 16 }, "")!.cd, 16);
  assert.ok(m.campi.personaggio!.some((c) => c.chiave === "sanita"));
  assert.ok(m.campi.personaggio!.some((c) => c.chiave === "ca"));
  assert.equal(m.id, "dnd55");
  // Il file iniziale, interamente commentato, non modifica le regole.
  assert.deepEqual(
    leggiModulo(DND, "casa", [], "modifica: dnd55\nregole:\n  # influenza: { cd: 13 }\n")!.regole,
    dnd.regole,
  );
});

test("i generatori riempiono campi che esistono, e non lasciano graffe", () => {
  const tutti = leggiTutti();
  const { tipi } = leggiModello(BASE, null, [], [readFileSync("dati/pacchetti/profondo.yaml", "utf8")]);
  const mostri = readFileSync("dist/contenuti/SRD 5.2.1 italiano.json", "utf8");
  const dal = (k: string) => {
    assert.ok(k === "nome" || tipi.some((t) => t.id === k), `«${k}» non pesca da niente`);
    return `[[${k}]]`;
  };
  for (const g of tutti.filter((x) => x.nome)) {
    const t = tipi.find((t) => t.id === g.tipo);
    if (g.tipo) {
      for (const k of Object.keys(g.campi))
        assert.ok(
          t!.campi.some((c) => c.chiave === k),
          `${g.id}.${k}`,
        );
      for (const x of g.generi)
        assert.ok(
          t!.generi.some((y) => y.nome === x),
          `${g.id}: ${x}`,
        );
      // Una condizione su un asse non previsto dal tipo né dal tono non sarebbe mai valutabile.
      const suoi = [...t!.campi.filter((c) => c.asse).map((c) => c.chiave), ...TONO];
      for (const v of Object.values(g.colonne).flat()) {
        const asse = /^\[([a-z_]+)[<>]/.exec(v)?.[1];
        assert.ok(!asse || suoi.includes(asse), `${g.id}: ${v}`);
      }
      // I valori generati corrispondono alle opzioni del campo.
      for (const [k, m] of Object.entries(g.campi)) {
        const c = t!.campi.find((c) => c.chiave === k)!,
          colonna = /^\{(\w+)\}$/.exec(m)?.[1];
        if (c.tipo === "scelta" && !c.libera)
          for (const v of g.colonne[colonna!]!)
            assert.ok(
              c.opzioni.some((o) => o.valore === v),
              `${g.id}.${k}: ${v}`,
            );
        for (const x of g.generi) assert.ok(riguarda(c, [x]), `${g.id}: ${k} non riguarda ${x}`);
      }
    }
    // Le corrispondenze sono definite dal modulo e le voci esistono nel catalogo.
    const suo = dnd.generatori[g.id];
    if (suo) {
      assert.deepEqual(Object.keys(suo.voci).sort(), [...g.colonne[suo.colonna]!].sort());
      for (const voce of Object.values(suo.voci)) assert.ok(mostri.includes(`"nome":"${voce}"`), voce);
    }
    for (const v of Object.values(g.colonne)) assert.ok(v.length > 3, `${g.id}: una colonna quasi vuota`);
    const assi = Object.fromEntries((t?.campi ?? []).filter((c) => c.asse).map((c) => [c.chiave, 5]));
    for (let i = 0; i < 60; i++) {
      const x = genera(g, dal, Math.random, i % 2 ? assi : {});
      assert.doesNotMatch(JSON.stringify([x.titolo, x.campi]), /[{}](?!")(?=\w)|\{\w|\[\w+[<>]/);
      assert.ok(x.titolo);
    }
  }
  assert.deepEqual(nomiDa("Es. Marek, Ilse Torvald; finiscono in -ar"), ["Marek", "Ilse Torvald"]);
});

test("una tabella pesca dal mondo, e quello che non conosce lo lascia com'è", () => {
  const dal = (k: string) => (k === "creatura" ? "[[Lupo]]" : "");
  const e = tiraTabella({ corpo: "{2d4} volte {creatura} e {boh}" }, { dal, caso: () => 0 })!;
  assert.equal(e.testo, "2 volte [[Lupo]] e {boh}");
});

test("solo una fine vera ha conseguenze, e ognuna si legge", () => {
  assert.ok(finitoDavvero("morto") && finitoDavvero("sciolta") && !finitoDavvero("ferito") && !finitoDavvero(""));
  const { relazioni } = leggiModello(BASE, null, []);
  for (const id of ["guida", "ama", "controlla", "ha_sede_in", "affidata_da"])
    assert.ok(relazioni.some((r) => r.id === id) && (frase(id, false) || frase(id, true)), id);
  assert.equal(frase("alleato_di", true, true), frase("alleato_di", false));
});
test("chi esce da un generatore non si contraddice: una nota è nominata una volta sola", () => {
  const g = leggiGeneratori(
    parse(
      `persona: { titolo: X, campi: { a: "{vuole}", b: "{irrita}" }, colonne: { vuole: ["piacere a {fazione}"], irrita: ["{fazione}", "chi ha fretta"] } }`,
    ),
  )[0]!;
  for (let i = 0; i < 20; i++) assert.equal(genera(g, () => "[[Gilda]]").campi.b, "Chi ha fretta");
});
