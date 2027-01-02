import assert from "node:assert/strict";
import { test } from "node:test";
import { ACQUE, daPosto, disegna, figura, leggiCitta, proponi, RILIEVI } from "../src/cuore/citta";
import { toString } from "../src/esterni/mapsmith/render";

test("lo stesso seme disegna la stessa città, e ogni combinazione si disegna", () => {
  const c = proponi({ in_breve: "Un porto sulla costa" }, "salso");
  assert.deepEqual([c.acqua, c.mura], ["costa", true]);
  const una = toString(figura(disegna(c, "Borgo Salso", "città"), false, true));
  assert.equal(una, toString(figura(disegna(c, "Borgo Salso", "città"), false, true)));
  for (const acqua of Object.keys(ACQUE))
    for (const rilievi of Object.keys(RILIEVI))
      for (const dimensione of ["borgo", "villaggio", "metropoli"]) {
        const t = disegna({ ...c, acqua, rilievi, seme: acqua + rilievi }, "X", dimensione);
        assert.ok(t.places.length >= 3 && t.buildings.length > 5, `${acqua} ${rilievi} ${dimensione}`);
        assert.doesNotMatch(toString(figura(t, true, true)), /NaN|undefined/);
      }
});
test("i luoghi parlano italiano e diventano edifici numerati", () => {
  const nomi = new Set<string>();
  for (let i = 0; i < 60; i++)
    for (const x of disegna(proponi({}, `s${i}`), "X", "metropoli").places) {
      nomi.add(x.name);
      const d = daPosto(x);
      assert.deepEqual([d.genere, d.numero], ["edificio", x.n]);
      assert.ok(d.in_breve && d.aggancio);
      assert.doesNotMatch(x.name, /undefined|\bThe\b|'s\b|di il|di la/);
    }
  assert.ok(nomi.size > 80, String(nomi.size));
});
test("una pianta scritta male a mano torna ai valori di partenza", () => {
  assert.equal(leggiCitta({ citta: "x" }), null);
  assert.deepEqual(leggiCitta({ citta: { seme: 12, acqua: "vino", mura: false } }), {
    seme: "12",
    acqua: "fiume",
    lato: "sud",
    rilievi: "pianura",
    mura: false,
  });
});
