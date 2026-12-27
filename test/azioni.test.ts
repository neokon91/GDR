import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { azioniDi, critico, leggiAzione, perColpire } from "../src/cuore/azioni";
import { leggiRaccolta } from "../src/cuore/catalogo";

test("un'azione dice che cosa si tira, dal suo testo", () => {
  const mazza = leggiAzione(
    "Mazza",
    "*Tiro per colpire in mischia:* +5, portata 1,5 m *Colpito:* 6 (1d6 + 3) danni contundenti più 5 (2d4) danni radiosi.",
  );
  assert.equal(mazza.colpire, 5);
  assert.deepEqual(mazza.danni, [
    ["1d6+3", "contundenti"],
    ["2d4", "radiosi"],
  ]);
  const soffio = leggiAzione(
    "Soffio di fuoco (ricarica 5-6)",
    "*Tiro salvezza su Destrezza:* CD 21, tutte le creature in un cono di 18 metri. *Fallimento:* 59 (17d6) danni da fuoco. *Successo:* danni dimezzati.",
  );
  assert.deepEqual(
    [soffio.salvezza, soffio.meta, soffio.danni, soffio.ricarica, soffio.colpire],
    [{ su: "destrezza", cd: 21 }, true, [["17d6", "fuoco"]], 5, null],
  );
  // Il CD degli incantesimi non è un tiro salvezza dell'azione, e un danno che dipende da altro resta nel testo.
  const altro = leggiAzione(
    "Incantesimi",
    "Il sacerdote lancia un incantesimo (CD del tiro salvezza sull'incantesimo 13). Subisce 3 (1d6) danni necrotici extra.",
  );
  assert.deepEqual([altro.salvezza, altro.danni, altro.colpire], [null, [], null]);
});
test("critico, vantaggio e svantaggio", () => {
  assert.equal(critico("2d6+4"), "4d6+4");
  assert.equal(perColpire(7, "vantaggio"), "2d20kh1+7");
  assert.equal(perColpire(-1, "normale"), "1d20-1");
});
const SRD = "dist/contenuti/SRD 5.2.1 italiano.json";
test("nel catalogo ogni attacco ha il suo bonus e i suoi danni", { skip: !existsSync(SRD) }, () => {
  const mostri = leggiRaccolta(readFileSync(SRD, "utf8"), SRD).voci.filter((v) => v.genere === "Mostri"),
    azioni = mostri.flatMap((v) => azioniDi(v.gioco).flatMap((g) => g.azioni.map((a) => ({ chi: v.nome, ...a })))),
    // Quattro creature evocate usano il bonus di chi le chiama: non hanno un numero loro.
    attacchi = azioni.filter(
      (a) => /\*Tiro per colpire/i.test(a.testo) && !/bonus (?:pari|variabile)|\+ il modificatore/.test(a.testo),
    );
  assert.ok(attacchi.length > 400);
  assert.deepEqual(
    attacchi.filter((a) => a.colpire === null).map((a) => `${a.chi}: ${a.testo.slice(0, 80)}`),
    [],
  );
  const prove = azioni.filter((a) => /\*Tiro salvezza su \w+[^*]*\*[^.]*CD \d/i.test(a.testo));
  assert.ok(prove.length > 180);
  assert.deepEqual(
    prove.filter((a) => !a.salvezza).map((a) => `${a.chi}: ${a.testo.slice(0, 120)}`),
    [],
  );
});
