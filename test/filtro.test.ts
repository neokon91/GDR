import assert from "node:assert/strict";
import { test } from "node:test";
import { parse } from "yaml";
import {
  confrontiDi,
  criteri,
  INVERSA,
  leggiFiltro,
  passa,
  scriviFiltro,
  soddisfa,
  type Condizione,
  type Guardata,
} from "../src/cuore/filtro";
import { leggiModello } from "../src/cuore/modello";
import { BASE } from "../src/cuore/modello-base";

const modello = leggiModello(BASE, null, []);
const di = (tipo: string) => {
  const t = modello.tipi.find((x) => x.id === tipo)!;
  return criteri(
    tipo,
    t.campi,
    [],
    modello.relazioni,
    t.profili.map((x) => x.nome),
  );
};
const guarda = (x: Partial<Guardata>): Guardata => ({ dati: {}, etichette: [], legami: {}, catene: () => [], ...x });

test("i criteri di un tipo: campi, relazioni nei due versi, voci comuni, senza doppioni", () => {
  const cc = di("luogo"),
    chiavi = cc.map((c) => c.chiave);
  assert.equal(new Set(chiavi).size, chiavi.length);
  assert.ok(chiavi.includes("si_trova_in") && chiavi.includes(`${INVERSA}si_trova_in`) && chiavi.includes("svelata"));
  assert.ok(confrontiDi(cc.find((c) => c.chiave === "si_trova_in")!).includes("dentro"));
  // I luoghi non prevedono relazioni di parentela.
  assert.ok(!chiavi.includes("genitore_di"));
  // Senza un tipo sono disponibili solo i criteri comuni.
  assert.ok(!criteri("", [], [], modello.relazioni, []).some((c) => c.campo));
});

test("ogni specie di campo si confronta a modo suo", () => {
  const cc = di("personaggio"),
    c = (k: string) => cc.find((x) => x.chiave === k)!,
    prova = (g: Partial<Guardata>, k: string, come: Condizione["come"], valore = "", a = "") =>
      soddisfa(guarda(g), c(k), { campo: k, come, valore }, a);
  assert.ok(prova({ dati: { ambizione: 4 } }, "ambizione", "almeno", "4"));
  assert.ok(!prova({ dati: { ambizione: 3 } }, "ambizione", "almeno", "4"));
  // Le note prive di valore non soddisfano i confronti numerici.
  assert.ok(!prova({}, "ambizione", "al_massimo", "5"));
  // Le scelte in scala seguono l'ordine delle opzioni.
  assert.ok(prova({ dati: { atteggiamento: "alleato" } }, "atteggiamento", "almeno", "amichevole"));
  assert.ok(prova({ dati: { ruolo: "Fabbro di [[Città Alta|Cittadella]]" } }, "ruolo", "contiene", "cittadella"));
  assert.ok(prova({ dati: { ruolo: "" } }, "ruolo", "vuoto"));
  assert.ok(prova({ legami: { fa_parte_di: ["Corsari.md"] } }, "fa_parte_di", "uguale", "", "Corsari.md"));
  assert.ok(!prova({ legami: { fa_parte_di: ["Corsari.md"] } }, "fa_parte_di", "uguale", "[[Persa]]", ""));
  assert.ok(prova({ catene: () => ["Molo.md", "Porto.md"] }, "si_trova_in", "dentro", "", "Porto.md"));
  assert.ok(prova({ legami: { guida: ["X.md"] } }, "legame", "uguale", "", "X.md"));
  assert.ok(prova({}, "svelata", "uguale", "no") && prova({ dati: { svelata: true } }, "svelata", "uguale", "si"));
});

test("più «è» sullo stesso campo sono un elenco, il resto restringe, e una condizione a metà non conta", () => {
  const c: Condizione[] = [
    { campo: "stato", come: "uguale", valore: "vivo" },
    { campo: "stato", come: "uguale", valore: "ferito" },
    { campo: "ambizione", come: "almeno", valore: "4" },
    { campo: "ruolo", come: "contiene", valore: "" },
  ];
  const con = (...vere: string[]) => passa(c, (x) => vere.includes(x.valore));
  assert.ok(con("ferito", "4"));
  assert.ok(!con("vivo", "ferito"));
  assert.ok(!con("4"));
  assert.ok(passa([], () => false));
});

test("un filtro torna com'era dal suo blocco, e quello che non si capisce si salta", () => {
  const f = leggiFiltro(
    parse(
      'tipo: personaggio\ndove:\n  - { campo: si_trova_in, come: dentro, valore: "[[Porto]]" }\n  - { campo: svelata, valore: true }\n  - { campo: x, come: boh }\n  - sbagliata\nmostra: [ruolo]\nordina: ruolo\n',
    ),
  );
  assert.deepEqual(
    f.dove.map((x) => [x.campo, x.come, x.valore]),
    [
      ["si_trova_in", "dentro", "[[Porto]]"],
      ["svelata", "uguale", "si"],
    ],
  );
  assert.deepEqual(leggiFiltro(scriviFiltro(f)), f);
  assert.deepEqual(leggiFiltro({}).dove, []);
});

test("una scelta multipla soddisfa «è» con una qualsiasi delle sue voci, e i filtri di prima valgono ancora", () => {
  const cc = di("luogo"),
    economia = cc.find((c) => c.chiave === "economia")!,
    clima = cc.find((c) => c.chiave === "clima")!,
    g = guarda({ dati: { economia: ["pesca", "porto"], clima: "freddo e ventoso" } });
  assert.ok(soddisfa(g, economia, { campo: "economia", come: "uguale", valore: "porto" }));
  assert.ok(soddisfa(g, economia, { campo: "economia", come: "diverso", valore: "miniere" }));
  assert.ok(soddisfa(g, economia, { campo: "economia", come: "contiene", valore: "pesc" }));
  assert.ok(confrontiDi(clima).includes("contiene"));
  assert.ok(soddisfa(g, clima, { campo: "clima", come: "contiene", valore: "ventoso" }));
});
