import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { leggiCalendario, leggiData } from "../src/cuore/calendario";
import type { Dati } from "../src/cuore/valori";
import {
  chiudi,
  comincia,
  dubbi,
  esisteva,
  eta,
  inAnni,
  inCarica,
  leggiArco,
  periodo,
  type Datata,
} from "../src/cuore/vita";

const c = leggiCalendario(readFileSync("dati/calendario.yaml", "utf8"), null, []),
  oggi = leggiData(c, "10 marzo 1021"),
  VITA = { inizio: "nascita", fine: "morte" };
const una = (nome: string, tipo: string, fm: Dati = {}, quando = ""): Datata => ({
  nome,
  tipo,
  fm,
  arco: leggiArco(c, fm, VITA),
  quando: leggiData(c, quando),
  legami: [],
});
const che = (...note: Datata[]) => dubbi(c, note, oggi).map((d) => d.testo);
const anni = (nascita: string, morte = "") => eta(c, leggiArco(c, { nascita, morte }, VITA), oggi);

test("l'età si conta dal giorno di nascita, o dall'anno se si sa solo quello", () => {
  assert.equal(anni("10 marzo 980"), 41);
  assert.equal(anni("11 marzo 980"), 40);
  assert.equal(anni("980"), 41);
  assert.equal(anni("980", "1010"), 30);
  assert.equal(anni("980", "1050"), 41, "chi morirà ha gli anni di oggi");
  assert.equal(anni("1030"), null);
  assert.equal(anni("tanto tempo fa"), null);
  assert.deepEqual([0, 1, 2].map(inAnni), ["meno di un anno", "1 anno", "2 anni"]);
});
test("una data si segnala solo se si contraddice di sicuro", () => {
  assert.equal(che(una("a", "personaggio", { nascita: "1000", morte: "980" })).length, 1);
  assert.deepEqual(che(una("a", "personaggio", { nascita: "12 marzo 1000", morte: "1000" })), []);
  assert.deepEqual(che(una("a", "personaggio", { nascita: "tanto tempo fa", morte: "980" })), []);
});
test("genitori, eventi e contemporanei", () => {
  const madre = una("madre", "personaggio", { nascita: "980", morte: "1000" }),
    figlio = una("figlio", "personaggio", { nascita: "970" }),
    postumo = una("postumo", "personaggio", { nascita: "1001" }),
    tardi = una("tardi", "personaggio", { nascita: "1010" });
  madre.legami = [figlio, postumo, tardi].map((altra) => ({ id: "genitore_di", altra }));
  const piccola = una("piccola", "personaggio", { nascita: "985" });
  madre.legami.push({ id: "genitore_di", altra: piccola });
  assert.match(che(madre)[2]!, /5 anni/);
  madre.legami.pop();
  assert.equal(che(madre).length, 2, "chi nasce dopo la morte del padre non è un errore");
  const festa = una("festa", "evento", {}, "1015");
  festa.legami = [{ id: "coinvolge", altra: madre }];
  assert.match(che(festa)[0]!, /segue la fine/);
  const allieva = una("allieva", "personaggio", { nascita: "1005" });
  madre.legami = [{ id: "maestro_di", altra: allieva }];
  assert.match(che(madre)[0]!, /stesso periodo/);
  const guerra = una("guerra", "evento", {}, "1010");
  guerra.legami = [{ id: "causa", altra: una("pace", "evento", {}, "1005") }];
  assert.match(che(guerra)[0]!, /effetto precede/);
});
test("l'età scritta si confronta con quella calcolata", () => {
  assert.deepEqual(che(una("a", "personaggio", { nascita: "980", eta: "40 anni" })), []);
  assert.match(che(una("a", "personaggio", { nascita: "980", eta: "60 anni" }))[0]!, /60 anni.*41 anni/);
  assert.match(che(una("a", "personaggio", { nascita: "980", morte: "1010", stato: "vivo" }))[0]!, /in vita/);
});

test("il periodo di un legame si legge dal suo dettaglio", () => {
  const p = (t: string) => {
    const { dal, al, ruolo } = periodo(t);
    return [dal, al, ruolo];
  };
  assert.deepEqual(p("capitano, dal 790 all'805"), ["790", "805", "capitano"]);
  assert.deepEqual(p("dal 12 marzo 790 al 3 aprile 805"), ["12 marzo 790", "3 aprile 805", ""]);
  assert.deepEqual(p("990–1010"), ["990", "1010", ""]);
  assert.deepEqual(p("re (990-1010)"), ["990", "1010", "re"]);
  assert.deepEqual(p("guardia, fino al 1015"), ["", "1015", "guardia"]);
  assert.deepEqual(p("dall'811"), ["811", "", ""]);
  assert.deepEqual(p("ex capitano"), ["", "", "capitano"]);
  for (const t of [
    "gli ha ucciso il fratello",
    "a 3 giorni di marcia",
    "×3",
    "devoto al padre",
    "da bambini, amici",
    "alleati, anni 805",
  ])
    assert.deepEqual(p(t), ["", "", t]);
});
test("un posto passa di mano: si chiude un periodo e se ne apre un altro", () => {
  assert.equal(chiudi("capitano, dal 790", "805"), "capitano, dal 790 all'805");
  assert.equal(chiudi("capitano", "3 aprile 805"), "capitano, fino al 3 aprile 805");
  assert.equal(chiudi("", "805"), "fino all'805");
  assert.equal(chiudi("dal 790 all'800", "805"), "dal 790 all'800", "chi ha già finito resta com'è");
  assert.equal(chiudi("capitano", ""), "ex capitano");
  assert.equal(comincia("811"), "dall'811");
  assert.equal(periodo(chiudi(comincia("790"), "8 marzo 805")).al, "8 marzo 805");
});
test("chi c'era in una data, e chi guidava", () => {
  const a = (nascita: string, morte = "") => leggiArco(c, { nascita, morte }, VITA),
    nel = leggiData(c, "800")!;
  assert.deepEqual(
    [a("780"), a("780", "790"), a("810"), a("800"), a("")].map((x) => esisteva(c, x, nel)),
    ["si", "no", "no", "si", "forse"],
  );
  const chi = (motivo: string, arco = a("")) => ({ motivo, arco, periodo: periodo(motivo) }),
    guide = (...x: ReturnType<typeof chi>[]) => inCarica(c, x, nel).map((y) => y.motivo);
  assert.deepEqual(guide(chi("dal 790 all'805"), chi("regina")), ["dal 790 all'805"]);
  assert.deepEqual(guide(chi("fino al 790"), chi("regina")), ["regina"]);
  assert.deepEqual(guide(chi("regina", a("805")), chi("ex capitano")), []);
  // Nel giorno del passaggio vale il nuovo titolare; per l'anno intero sono riportati entrambi.
  const passaggio = [chi("dal 780 al 20 marzo 811"), chi("dal 20 marzo 811")],
    quel = (quando: string) => inCarica(c, passaggio, leggiData(c, quando)!).map((y) => y.motivo);
  assert.deepEqual([quel("20 marzo 811"), quel("19 marzo 811")], [["dal 20 marzo 811"], ["dal 780 al 20 marzo 811"]]);
  assert.equal(quel("811").length, 2);
});
test("un periodo fuori dalla vita di chi lo ha si segnala", () => {
  const re = una("re", "personaggio", { nascita: "980", morte: "1010" }),
    regno = una("regno", "fazione");
  const dal = (inizio: string, fine: string) => {
    re.legami = [{ id: "guida", altra: regno, durata: { inizio: leggiData(c, inizio), fine: leggiData(c, fine) } }];
    return che(re).length;
  };
  assert.deepEqual([dal("1000", "1010"), dal("970", "1010"), dal("1000", "1015"), dal("1005", "1000")], [0, 1, 1, 1]);
});
