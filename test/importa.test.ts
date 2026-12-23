import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { parse } from "yaml";
import { leggiBlocco } from "../src/cuore/blocchi";
import { leggiModello } from "../src/cuore/modello";
import { importa, type Vecchia } from "../src/cuore/importa";
import { combattenti } from "../src/cuore/scontro";
import { perIGiocatori } from "../src/cuore/sito";

const BASE = readFileSync("dati/tipi.yaml", "utf8");

test("importa il mondo del vault precedente senza perdere niente", () => {
  const vecchie: Vecchia[] = readdirSync("test/vecchie").map((f) => {
    const t = readFileSync(`test/vecchie/${f}`, "utf8"),
      m = /^---\n([\s\S]*?)\n---\n/.exec(t)!;
    return { path: `Mondi/${f}`, nome: f.slice(0, -3), fm: parse(m[1]!), corpo: t.slice(m[0].length) };
  });
  const e = importa(vecchie, leggiModello(BASE, null, []));
  assert.equal(e.mondo, "Astaria");
  assert.equal(e.note.length, 6 + 2);
  const di = (n: string) => e.note.find((x) => x.a.endsWith(`/${n}.md`))!,
    fm = (n: string) => parse(di(n).testo.split("---")[1]!);
  const aster = fm("Aster"),
    corsari = fm("Corsari dell'Ombra"),
    korbin = fm("Korbin Salmastro");
  assert.deepEqual(
    [aster.tipo, aster.genere, aster.atmosfera, aster.mappa],
    ["luogo", "insediamento", "umido, salmastro", "[[aster.svg]]"],
  );
  assert.deepEqual(corsari.controlla, ["[[Aster]]"]);
  assert.deepEqual(corsari.si_trova_in, ["[[Aster]]"]);
  assert.deepEqual(corsari.nemico_di, ["[[La Veglia dei Sepolti]]"]);
  assert.deepEqual(korbin.fa_parte_di, ["[[Corsari dell'Ombra]]"]);
  assert.equal(korbin.gioco.dnd55.destrezza, 17);
  assert.equal(korbin.giocante, true);
  assert.equal(corsari.vecchio_gdr.territorio, "Le coste e i moli di Aster, lungo la Costa dell'Ombra");
  assert.deepEqual(
    [fm("La mossa di Corsari dell'Ombra").passi, fm("La mossa di Corsari dell'Ombra").passi_totali],
    [2, 4],
  );
  const t = di("Aster").testo;
  assert.ok(
    t.includes("Nebbia salmastra") &&
      !t.includes("INPUT[") &&
      !t.includes("💡") &&
      !t.includes("## Storia") &&
      !t.includes("rivela"),
  );
  assert.match(perIGiocatori(t), /porto più grande/);
  assert.equal(aster.svelata, undefined);
  const sc = leggiBlocco(di("Guardiani della Terza Porta").testo, "scontro")!;
  assert.deepEqual(
    combattenti(sc).map((c) => c.nome),
    ["Cultista 1", "Cultista 2", "Cultista 3", "Cultista 4", "Ombra"],
  );
});
