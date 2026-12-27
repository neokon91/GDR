import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { leggiRaccolta, type Voce } from "../src/cuore/catalogo";
import { componi } from "../src/cuore/creazione";
import { leggiModulo } from "../src/cuore/modello";
import {
  aumentiFra,
  caCon,
  classeArmatura,
  classeDi,
  completa,
  dallaSottoclasse,
  eArmatura,
  finoA,
  lancia,
  livelloDi,
  pfMedi,
  privilegiFra,
  sali,
  slotScritti,
  sommati,
  sottoclassi,
  suo,
} from "../src/cuore/progressione";
import type { Dati } from "../src/cuore/valori";

const regole = leggiModulo(readFileSync("dati/moduli/dnd55.yaml", "utf8"), "dnd55", [])!.regole;
const SRD = "dist/contenuti/SRD 5.2.1 italiano.json";
const voci = existsSync(SRD) ? leggiRaccolta(readFileSync(SRD, "utf8"), SRD).voci : [];
const slot = (classe: string, l: number) => lancia(regole, voci, classe, l)?.slot.join(" ") ?? "";
const CLASSI = ["Barbaro", "Bardo", "Chierico", "Druido", "Guerriero", "Ladro", "Mago", "Monaco", "Paladino", "Ranger", "Stregone", "Warlock"]; // prettier-ignore

test("gli slot di ogni classe, per tutti i livelli", () => {
  // Le due tabelle di ogni manuale: chi lancia a pieno, e chi a metà.
  const pieno = ["2", "3", "4 2", "4 3", "4 3 2", "4 3 3", "4 3 3 1", "4 3 3 2", "4 3 3 3 1", "4 3 3 3 2", "4 3 3 3 2 1", "4 3 3 3 2 1", "4 3 3 3 2 1 1", "4 3 3 3 2 1 1", "4 3 3 3 2 1 1 1", "4 3 3 3 2 1 1 1", "4 3 3 3 2 1 1 1 1", "4 3 3 3 3 1 1 1 1", "4 3 3 3 3 2 1 1 1", "4 3 3 3 3 2 2 1 1"], // prettier-ignore
    mezzo = ["2", "2", "3", "3", "4 2", "4 2", "4 3", "4 3", "4 3 2", "4 3 2", "4 3 3", "4 3 3", "4 3 3 1", "4 3 3 1", "4 3 3 2", "4 3 3 2", "4 3 3 3 1", "4 3 3 3 1", "4 3 3 3 2", "4 3 3 3 2"]; // prettier-ignore
  for (let l = 1; l <= 20; l++) {
    for (const x of ["Bardo", "Chierico", "Druido", "Mago", "Stregone"])
      assert.equal(slot(x, l), pieno[l - 1], `${x} ${l}`);
    for (const x of ["Paladino", "Ranger"]) assert.equal(slot(x, l), mezzo[l - 1], `${x} ${l}`);
    // Il patto: pochi slot, tutti del livello più alto.
    const w = lancia(regole, voci, "Warlock", l)!;
    assert.equal(finoA(w), Math.min(5, Math.ceil(l / 2)), `Warlock ${l}`);
    assert.equal(w.slot.reduce((a, b) => a + b), l === 1 ? 1 : l < 11 ? 2 : l < 17 ? 3 : 4, `Warlock ${l}`); // prettier-ignore
    for (const x of ["Barbaro", "Guerriero", "Ladro", "Monaco"]) assert.equal(slot(x, l), "");
  }
  const preparati = (x: string, l: number) => lancia(regole, voci, x, l)!.preparati;
  assert.deepEqual(["Bardo", "Mago", "Stregone", "Warlock", "Ranger"].map((x) => preparati(x, 20)), [22, 25, 22, 15, 15]); // prettier-ignore
  assert.deepEqual(slotScritti(lancia(regole, voci, "Warlock", 5)), { 3: 2 });
  assert.equal(lancia(regole, voci, "Warlock", 5)!.breve, true);
  assert.equal(lancia(regole, voci, "mago", 5)!.caratteristica, "intelligenza");
});

test("gli aumenti cadono ai livelli della classe, e a tre si sceglie la sottoclasse", () => {
  for (const x of CLASSI) {
    const suoi = aumentiFra(regole, classeDi(voci, x), 0, 20);
    assert.deepEqual(suoi, x === "Guerriero" ? [4, 6, 8, 12, 14, 16, 19] : x === "Ladro" ? [4, 8, 10, 12, 16, 19] : [4, 8, 12, 16, 19], x); // prettier-ignore
    assert.equal(sottoclassi(voci, x).length, 1, x);
  }
  // Una classe che il catalogo non ha segue la regola di tutti.
  assert.deepEqual(aumentiFra(regole, null, 3, 8), [4, 8]);
  assert.deepEqual(sommati([{ dove: ["forza"], talento: "" }, { dove: ["forza", "saggezza"], talento: "" }, { dove: ["carisma"], talento: "Lottatore" }]), { forza: 3, saggezza: 1 }); // prettier-ignore
});

test("la classe armatura segue quello che si indossa", () => {
  assert.equal(caCon("16", 3), 16);
  assert.equal(caCon("14 + mod DES (max 2)", 3), 16);
  assert.equal(caCon("11 + Des", 3), 14);
  assert.equal(caCon("quella del drago", 3), null);
  // Con Destrezza +4 si vede chi ha un limite: la tabella delle armature.
  assert.deepEqual(Object.fromEntries(voci.filter(eArmatura).map((v) => [v.nome, caCon(String(v.gioco.ca), 4)])), {
    ...{ "Armatura Imbottita": 15, "Armatura di Cuoio": 15, "Armatura di Cuoio Borchiato": 16 },
    ...{ "Armatura di Pelle": 14, "Giaco di Maglia": 15, "Corazza a Scaglie": 16, "Corazza di Piastre": 16, "Mezza Armatura": 17 }, // prettier-ignore
    ...{ "Corazza ad Anelli": 14, "Cotta di Maglia": 16, "Corazza a Strisce": 17, "Armatura a Piastre": 18 },
  });
  const di = (d: Dati) => classeArmatura(regole, voci, { classe: "Chierico", destrezza: 16, ...d });
  assert.deepEqual([di({}), di({ armatura: "cotta di maglia", scudo: true }), di({ armatura: "Corazza a scaglie" }), di({ armatura: "Ignota" })], [13, 18, 16, null]); // prettier-ignore
  assert.equal(di({ classe: "Monaco", saggezza: 14 }), 15);
});

test("salire di livello cambia quello che deve, e niente di quello che si è corretto a mano", () => {
  const prima = {
    ...{ classe: "Ladro", livello: 4, bc: 2, pf: 20, pf_max: 27, ca: 15, iniziativa: 3 },
    ...{ forza: 8, destrezza: 17, costituzione: 13, intelligenza: 12, saggezza: 10, carisma: 14 },
    tiri_salvezza: { Destrezza: 5, Intelligenza: 3 },
    // In Furtività ha maestria; la Percezione è stata corretta.
    abilita: { Furtività: 7, Percezione: 3 },
    tratti: [{ nome: "Fortuna", testo: "…" }],
  };
  const d = sali(regole, voci, prima, { a: 5, pf: pfMedi(8, 13), aumenti: [], sottoclasse: "" });
  assert.deepEqual([d.livello, d.bc, d.pf_max, d.pf], [5, 3, 33, 26]);
  assert.deepEqual(d.abilita, { Furtività: 9, Percezione: 4 });
  assert.deepEqual(d.tiri_salvezza, { Destrezza: 6, Intelligenza: 4 });
  assert.ok(!("ca" in d) && !("destrezza" in d));
  assert.match(JSON.stringify(d.tratti), /Fortuna.*Privilegi \(Ladro\)/);
  // Due a Destrezza: iniziativa, CA e quello che ci si tira. La differenza di 2 nella CA era sua, e resta.
  const e = sali(regole, voci, { ...prima, livello: 7, bc: 3 }, { a: 8, pf: 6, aumenti: [{ dove: ["destrezza"], talento: "" }], sottoclasse: "" }); // prettier-ignore
  assert.deepEqual([e.destrezza, e.iniziativa, e.ca, (e.abilita as Dati).Furtività], [19, 4, 16, 8]);
  // La Costituzione che cresce vale anche per i livelli di prima.
  const f = sali(regole, voci, { ...prima, livello: 7, costituzione: 13, bc: 3 }, { a: 8, pf: 6, aumenti: [{ dove: ["costituzione"], talento: "" }], sottoclasse: "" }); // prettier-ignore
  assert.equal(f.pf_max, 27 + 6 + 8);
  // Oltre il 20 non si va.
  assert.equal(sali(regole, voci, { ...prima, destrezza: 20, livello: 7 }, { a: 8, pf: 6, aumenti: [{ dove: ["destrezza"], talento: "" }], sottoclasse: "" }).destrezza, 20); // prettier-ignore
});

test("un personaggio nuovo di quinto ha sottoclasse, aumenti, armatura e slot", () => {
  const v = (nome: string): Voce | null => voci.find((x) => x.nome === nome) ?? null,
    aumenti = [{ dove: ["saggezza"], talento: "" }];
  const d = completa(
    regole,
    voci,
    componi(regole, {
      classe: "Chierico",
      specie: "",
      background: "",
      livello: 5,
      base: { forza: 14, destrezza: 10, costituzione: 13, intelligenza: 8, saggezza: 15, carisma: 12 },
      aumenti: sommati(aumenti),
      abilita: [],
      voci: { classe: classeDi(voci, "Chierico"), specie: null, background: null },
    }),
    { sottoclasse: "Dominio della Vita", aumenti, armatura: "Cotta di Maglia", scudo: true },
  );
  assert.deepEqual([d.saggezza, d.ca, d.pf_max], [17, 18, 33]);
  assert.deepEqual(d.slot, { 1: 4, 2: 3, 3: 2 });
  assert.ok((d.preparati as string[]).length >= 6, JSON.stringify(d.preparati));
  assert.match(JSON.stringify(d.tratti), /Privilegi \(Chierico\).*Privilegi \(Dominio della Vita\)/);
  assert.ok(v("Dominio della Vita"));
});

test("gli incantesimi: di che livello, di chi, e quelli della sottoclasse sono nel catalogo", () => {
  const v = (n: string) => voci.find((x) => x.genere === "Incantesimi" && x.nome.toLowerCase() === n.toLowerCase());
  assert.equal(livelloDi(v("Palla di fuoco")!), 3);
  assert.equal(livelloDi(v("Luce")!), 0);
  assert.ok(suo(v("Palla di fuoco")!, "Mago") && !suo(v("Palla di fuoco")!, "Chierico"));
  const persi = CLASSI.flatMap((x) => dallaSottoclasse(sottoclassi(voci, x)[0]!, 20)).filter((n) => !v(n));
  assert.deepEqual(persi, []);
  const p = privilegiFra(classeDi(voci, "Mago"), 4, 5);
  assert.deepEqual(p.map((x) => x.nome), ["Memorizzare Incantesimo"]); // prettier-ignore
  assert.ok(p[0]!.testo.length > 20 && !p[0]!.testo.includes("º livello:"));
});
