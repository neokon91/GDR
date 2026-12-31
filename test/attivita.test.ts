import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { attacchiDi, dadiDi, dopoRiposo, lancioDi, leggiRisorsa, risorseDi } from "../src/cuore/attivita";
import { leggiRaccolta, type Voce } from "../src/cuore/catalogo";
import { livelloDi } from "../src/cuore/progressione";

const SRD = "dist/contenuti/SRD 5.2.1 italiano.json";
const voci = existsSync(SRD) ? leggiRaccolta(readFileSync(SRD, "utf8"), SRD).voci : [];
const senza = !voci.length && "servono i contenuti: npm run generate:srd";
const di = (nome: string) => voci.find((v) => v.nome === nome && v.genere === "Incantesimi")!;
/** I danni di un incantesimo lanciato con uno slot, da un personaggio di quel livello, con +3. */
const con = (nome: string, slot: number, pg = 5) =>
  dadiDi(lancioDi(di(nome)), livelloDi(di(nome)) ?? 0, slot, pg, 3).map((x) => x.join(" ").trim());

test("i danni di un incantesimo crescono con lo slot", { skip: senza }, () => {
  assert.deepEqual(con("Palla di fuoco", 3), ["8d6 fuoco"]);
  assert.deepEqual(con("Palla di fuoco", 5), ["10d6 fuoco"]);
  assert.deepEqual(con("Cura ferite", 2), ["4d8+3"]);
  assert.deepEqual(con("Disintegrazione", 7), ["13d6+40 forza"]);
  assert.deepEqual(con("Guarigione", 8), ["90"]);
  // Crescono solo i danni che lo dicono.
  assert.deepEqual(con("Tempesta di ghiaccio", 5), ["3d10 contundente", "4d6 freddo"]);
  assert.deepEqual(con("Colpo infuocato", 6), ["6d6 fuoco", "6d6 radioso"]);
  assert.deepEqual(con("Coltello di ghiaccio", 2), ["1d10 perforante", "3d6 freddo"]);
});
test("un trucchetto cresce col livello di chi lo lancia", { skip: senza }, () => {
  assert.deepEqual(con("Dardo di Fuoco", 0, 4), ["1d10 fuoco"]);
  assert.deepEqual(con("Dardo di Fuoco", 0, 11), ["3d10 fuoco"]);
  const raggi = lancioDi(di("Deflagrazione occulta"));
  assert.deepEqual(con("Deflagrazione occulta", 0, 11), ["1d10 forza"]);
  assert.equal(attacchiDi(raggi, 0, 0, 11), 3);
  assert.equal(attacchiDi(lancioDi(di("Raggio rovente")), 2, 4, 7), 5);
});
test("un incantesimo scritto da chi gioca si legge dal testo", () => {
  const v = (riga: string, testo: string) =>
    ({ id: "x", nome: "x", genere: "Incantesimi", riga, testo, gioco: {}, campi: {} }) as unknown as Voce;
  const l = lancioDi(
    v(
      "invocazione, livello 2",
      "Ogni creatura effettua un tiro salvezza su Destrezza. Se fallisce subisce 3d6 danni da freddo, o la metà se riesce. I danni aumentano di 1d6 per ogni slot di livello superiore al 2º.",
    ),
  );
  assert.deepEqual(
    [l.come, l.contro, l.meta, l.danni, l.piu],
    ["salvezza", "destrezza", true, [["3d6", "freddo"]], "1d6"],
  );
  assert.equal(lancioDi(v("divinazione, livello 1", "Comprende ogni lingua.")).come, "");
});
test("le risorse della classe seguono livello e caratteristica, e tornano riposando", { skip: senza }, () => {
  const barbaro = { classe: "Barbaro", livello: 6, risorse_usate: { Ira: 3 }, risorse: { "Punti fortuna": 3 } };
  const rr = risorseDi(voci, barbaro);
  assert.deepEqual(
    rr.map((r) => [r.nome, r.quante, r.usate]),
    [
      ["Ira", 4, 3],
      ["Punti fortuna", 3, 0],
    ],
  );
  assert.deepEqual(dopoRiposo(rr, true), { Ira: 2 });
  assert.equal(dopoRiposo(rr, false), null);
  const bardo = (livello: number) => risorseDi(voci, { classe: "Bardo", livello, carisma: 16 })[0]!;
  assert.deepEqual([bardo(3).quante, bardo(3).breve, bardo(3).dado], [3, 0, "d6"]);
  assert.deepEqual([bardo(5).breve, bardo(5).dado], [3, "d8"]);
  assert.equal(risorseDi(voci, { classe: "Monaco", livello: 1 }).length, 0);
});
test("una risorsa scritta a mano", () => {
  assert.deepEqual(leggiRisorsa("Punti fortuna 3"), ["Punti fortuna", 3]);
  assert.equal(leggiRisorsa("Fortuna"), null);
});
