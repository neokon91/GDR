import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { leggiCalendario, leggiData } from "../src/cuore/calendario";
import type { Dati } from "../src/cuore/valori";
import { dubbi, eta, inAnni, leggiArco, type Datata } from "../src/cuore/vita";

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
