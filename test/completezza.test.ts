import assert from "node:assert/strict";
import { test } from "node:test";
import { campiChiave, conTesto, quanto, tappe } from "../src/cuore/completezza";
import { leggiModello, riguarda } from "../src/cuore/modello";
import { BASE } from "../src/cuore/modello-base";

const { tipi } = leggiModello(BASE, null, []);
const tipo = (id: string) => tipi.find((t) => t.id === id)!;

test("la completezza conta quello che la scheda chiede, e niente altro", () => {
  const f = tipo("fazione"),
    vuota = tappe(f, {}, { legami: 0, lettere: 0 });
  assert.equal(quanto(vuota), 0);
  const fm = Object.fromEntries(campiChiave(f, { genere: "gilda" }).map((c) => [c.chiave, "scritto"]));
  const piena = { genere: "gilda", ...fm, durezza: 4, ideale: 2 };
  assert.deepEqual(
    tappe(f, piena, { legami: 1, lettere: 50 }).filter((t) => !t.fatta),
    [],
  );
  assert.equal(quanto(tappe(f, piena, { legami: 1, lettere: 50 })), 100);
  // Un campo facoltativo non modifica il conteggio.
  assert.equal(
    quanto(tappe(f, { ...piena, colpo: "x" }, { legami: 0, lettere: 50 })),
    quanto(tappe(f, piena, { legami: 0, lettere: 50 })),
  );
  // Un solo asse non costituisce un profilo.
  assert.ok(tappe(f, { durezza: 4 }, { legami: 0, lettere: 0 }).some((t) => t.id === "@profilo" && !t.fatta));
});

test("i campi chiesti riguardano il genere, e le domande vengono prima", () => {
  for (const t of tipi.filter((t) => t.voce))
    for (const g of t.generi.length ? t.generi.map((x) => x.nome) : [""]) {
      const campi = campiChiave(t, { genere: g });
      assert.ok(campi.length > 0 && campi.length <= 20, `${t.id} ${g}: ${campi.length}`);
      for (const c of campi) assert.ok(!c.asse && c.chiave !== "genere", `${t.id}.${c.chiave}`);
      assert.ok(campi.every((c) => riguarda(c, [g]) || c.per.length));
    }
  const primo = campiChiave(tipo("luogo"), { genere: "insediamento" })[0]!;
  assert.equal(primo.chiave, tipo("luogo").voce!.domande[0]!.campo);
});

test("il primo testo va fra la scheda e i legami", () => {
  const nota = "---\ntipo: luogo\n---\n\n```gdr-scheda\n```\n\n\n\n```gdr-legami\n```\n";
  assert.equal(
    conTesto(nota, " Un molo.\n"),
    "---\ntipo: luogo\n---\n\n```gdr-scheda\n```\n\nUn molo.\n\n```gdr-legami\n```\n",
  );
  assert.equal(conTesto("Solo testo", "Altro"), "Solo testo\n\nAltro\n\n");
});
