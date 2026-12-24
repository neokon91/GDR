import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { disponi, piuLegate, unisci, type Arco } from "../src/cuore/grafo";
import { compiuti, leggiRighe, ricorda } from "../src/cuore/meccaniche";
import { leggiModello } from "../src/cuore/modello";
import { riepilogo, type Riepilogo } from "../src/cuore/riepilogo";
import { html } from "../src/cuore/sito";

const arco = (a: string, b: string, tono: Arco["tono"] = ""): Arco => ({ a, b, tono, nomi: [`${a}-${b}`] });

test("fra due note c'è una linea sola, e l'ostilità non si nasconde", () => {
  const u = unisci([arco("a", "b", "amico"), arco("b", "a", "ostile"), arco("a", "b"), arco("c", "c")]);
  assert.equal(u.length, 1);
  assert.equal(u[0]!.tono, "ostile");
  assert.deepEqual(u[0]!.nomi, ["a-b", "b-a"]);
  assert.deepEqual(piuLegate([arco("a", "b"), arco("a", "c"), arco("d", "c")], 2), ["a", "c"]);
});

test("la mappa sta nel foglio, è sempre uguale, e i nomi non si coprono", () => {
  const ids = Array.from({ length: 30 }, (_, i) => `n${i}`);
  const archi = ids.map((id, i) => arco(id, ids[(i * 7 + 1) % 30]!));
  const p = disponi(ids, archi, 1000, 680, 85);
  assert.deepEqual(p, disponi(ids, archi, 1000, 680, 85));
  const punti = [...p.values()];
  for (const { x, y } of punti) assert.ok(x >= 85 && x <= 915 && y >= 42 && y <= 638, `${x} ${y}`);
  for (const [i, a] of punti.entries())
    for (const b of punti.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 28);
  assert.deepEqual(disponi(["a"], [], 100, 60, 5).get("a"), { x: 50, y: 30 });
  assert.equal(disponi([], [], 100, 60, 5).size, 0);
});

test("solo i rapporti che uniscono o dividono hanno un tono", () => {
  const m = leggiModello(readFileSync("dati/tipi.yaml", "utf8"), null, []);
  const con = (t: string) => m.relazioni.filter((r) => r.tono === t).map((r) => r.id);
  assert.deepEqual(con("ostile").sort(), ["caccia", "ha_tradito", "nemico_di"]);
  assert.deepEqual(con("amico").sort(), ["alleato_di", "ama"]);
});

test("lo storico tiene la data, non si ripete e non cresce all'infinito", () => {
  const fm: Record<string, unknown> = {};
  ricorda(fm, "1 marzo 1021", "perde terreno");
  ricorda(fm, "1 marzo 1021", "perde terreno");
  ricorda(fm, "", "guadagna terreno");
  assert.deepEqual(fm.storico, ["1 marzo 1021: perde terreno", "guadagna terreno"]);
  for (let i = 0; i < 200; i++) ricorda(fm, String(i), "x");
  assert.equal((fm.storico as string[]).length, 100);
  const r = (...x: string[]) => leggiRighe(x);
  assert.deepEqual(compiuti(r("[1/2] a", "[2/2] b"), r("[2/2] a", "[2/2] b")), ["a"]);
  // Come fa un clic sul «+»: cambiano i passi, il resto della riga è quello di prima.
  const [riga] = r("[1/2] a");
  assert.deepEqual(compiuti([riga!], [{ ...riga!, passi: 2 }]), ["a"]);
});

test("il riepilogo dice tutto, è riservato, e un nome non diventa codice", () => {
  const vuoto: Riepilogo = {
    ...{ titolo: "Sessione <1>", mondo: "Carsia", quando: "", apertura: "", scene: [], segreti: [], inScena: [] },
    ...{ indizi: [], missioni: [], muove: [], scontri: [], gruppo: [], luoghi: [] },
  };
  const v = riepilogo(vuoto);
  assert.match(v, /Riservato al master/);
  assert.match(v, /Sessione &#60;1&#62;/);
  assert.ok(!v.includes("<h2>Scene</h2>"));
  // Le tabelle dei tiri vengono dalle stesse regole che si usano nelle schede.
  assert.match(v, /<th>2 o meno<\/th><td>ostile, attacca/);
  assert.match(v, /<th>9–11<\/th><td>disposto a parlare/);
  const p = {
    nome: "Ilda",
    che: "custode",
    tratti: "",
    righe: [["Morale", "7"]] as [string, string][],
    numeri: "**CA** 12",
  };
  const pieno = riepilogo({ ...vuoto, scene: ["Al [[Pozzo|pozzo]]"], inScena: [p] });
  assert.match(pieno, /<li>Al pozzo<\/li>/);
  assert.match(pieno, /<strong>CA<\/strong> 12/);
});

test("una tabella Markdown diventa una tabella", () => {
  const h = html("Prima\n| FOR | DES |\n|:-:|:-:|\n| 10 | [[Porto]] |\nDopo", () => null);
  assert.equal(
    h,
    "<p>Prima</p>\n<table><tr><th>FOR</th><th>DES</th></tr><tr><td>10</td><td>Porto</td></tr></table>\n<p>Dopo</p>",
  );
});
