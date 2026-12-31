import assert from "node:assert/strict";
import { test } from "node:test";
import { parseDocument } from "yaml";
import {
  centro,
  conEsagoni,
  disegna,
  distanza,
  fileTerreno,
  inventa,
  leggiEsagoni,
  misure,
  ore,
  percorso,
  scriviEsagoni,
  senzaEsagoni,
  sotto,
  territori,
  vicini,
} from "../src/cuore/esagoni";

const YAML = `km: 10
terreno:
  - "pfm."
  - "ppf."
  - "uupa"
visti:
  - "x..."
  - "x..."
qui: "0102"
strada: ["0101", "0102"]
caselle:
  "0203": { luogo: "[[Torre nera]]", testo: Tana del drago }
`;
const leggi = (y = YAML, c = "") => leggiEsagoni(parseDocument(y).toJS() as never, c)!;

test("si legge quello che è scritto, e si riscrive uguale", () => {
  const g = leggi();
  assert.deepEqual([g.colonne, g.righe, g.qui, g.visti.size], [4, 3, "0102", 2]);
  assert.equal(g.terreno.get("0301"), "m");
  assert.equal(g.terreno.has("0401"), false);
  assert.deepEqual(fileTerreno(g), ["pfm.", "ppf.", "uupa"]);
  const d = parseDocument(YAML);
  scriviEsagoni(d, g);
  assert.deepEqual(leggiEsagoni(d.toJS() as never), g);
  // Righe di lunghezza diversa, numeri senza virgolette e codici sconosciuti non generano errori.
  const storto = leggi("terreno: [p, 'f?m', '']\nqui: 102\ncaselle: { 9999: { testo: via } }");
  assert.deepEqual([storto.colonne, storto.righe, storto.qui, storto.caselle.size], [3, 3, "0102", 0]);
  assert.equal(leggiEsagoni({}), null);
});
test("ogni campagna ha la sua esplorazione, e la prima eredita quella che c'era", () => {
  const d = parseDocument(YAML),
    a = leggi(YAML, "[[Prima]]");
  assert.equal(a.qui, "0102");
  scriviEsagoni(d, { ...a, qui: "0103" }, "[[Prima]]");
  const dopo = d.toString();
  assert.equal(leggi(dopo, "[[Prima]]").qui, "0103");
  const altra = leggi(dopo, "[[Seconda]]");
  assert.deepEqual([altra.qui, altra.visti.size], ["", 0]);
  assert.equal(altra.terreno.size, 10);
});
test("vicini, distanze e percorsi tornano su colonne pari e dispari", () => {
  const g = { colonne: 9, righe: 9 };
  assert.deepEqual(vicini(g, "0505").length, 6);
  assert.deepEqual(vicini(g, "0101").sort(), ["0102", "0201"]);
  for (const i of ["0505", "0404", "0605"])
    for (const v of vicini(g, i)) {
      assert.equal(distanza(i, v), 1);
      const [a, b] = [centro(i), centro(v)];
      assert.ok(Math.abs(Math.hypot(a[0] - b[0], a[1] - b[1]) - misure(g).esagono) < 0.01, `${i} ${v}`);
    }
  const via = percorso("0101", "0907");
  assert.equal(via.length, distanza("0101", "0907"));
  assert.equal(via.at(-1), "0907");
  ["0101", ...via].forEach((x, k, t) => k && assert.equal(distanza(t[k - 1]!, x), 1));
  assert.deepEqual(percorso("0101", "0101"), []);
  const m = misure(g),
    [x, y] = centro("0708");
  assert.equal(sotto(g, x / m.larga, y / m.alta), "0708");
});
test("le ore dipendono dal passo, e il terreno lo rallenta", () => {
  assert.equal(ore(9, "pianura", "normale"), 2);
  assert.equal(ore(9, "pianura", "veloce"), 1.5);
  assert.equal(ore(9, "montagna", "veloce"), 3);
  assert.equal(ore(9, "ghiacci", "veloce", "veloce, con l'attrezzatura adatta"), 1.5);
  assert.equal(ore(9, "pianura", "veloce", "lento"), 3);
});
test("il terreno a caso riempie solo i buchi, ed è uguale a parità di seme", () => {
  const g = leggi(),
    a = inventa(g, "temperato", 7);
  assert.equal(a.size, 12);
  assert.equal(a.get("0301"), "m");
  assert.deepEqual([...a], [...inventa(g, "temperato", 7)]);
  const grande = { ...g, colonne: 20, righe: 20, terreno: new Map() },
    quali = new Set(inventa(grande, "temperato", 3).values());
  assert.ok(quali.size >= 3 && quali.size <= 6, [...quali].join());
  assert.ok([...inventa(grande, "arido", 3).values()].includes("d"));
});
test("ai giocatori non esce niente di quello che non hanno esplorato", () => {
  const g = leggi(),
    nome = () => "Torre <nera>";
  const loro = disegna(g, { per: "giocatori", nome: (i) => (i === "0203" ? nome() : "") });
  assert.doesNotMatch(loro, /Torre|drago|>0101</);
  assert.equal((loro.match(/data-id/g) ?? []).length, 5);
  const mio = disegna(g, { per: "master", nome: (i) => (i === "0203" ? nome() : "") });
  assert.match(mio, /Torre &#60;nera&#62;/);
  assert.equal((mio.match(/data-id/g) ?? []).length, 12);
  assert.equal(disegna({ ...g, visti: new Set() }, { per: "giocatori" }), "");
  assert.equal((disegna(g, { per: "master", attorno: { di: "0102", passi: 1 } }).match(/data-id/g) ?? []).length, 5);
});
test("il blocco si aggiunge sotto la scheda e si toglie senza lasciare segni", () => {
  const nota = "---\na: 1\n---\n\n```gdr-scheda\n```\n\nTesto mio.\n";
  const con = conEsagoni(nota, "km: 5");
  assert.match(con, /gdr-scheda\n```\n\n```gdr-esagoni\nkm: 5\n```\n\nTesto mio/);
  assert.equal(conEsagoni(con, "km: 9"), con);
  assert.equal(senzaEsagoni(con), nota);
});

test("un territorio arriva a metà strada fra due padroni, e si ferma al mare", () => {
  // Una sola riga con le sedi agli estremi; nel secondo caso il mare segue la quinta casella.
  const fila = (terreno: string) => leggiEsagoni({ terreno: [terreno] })!,
    sedi = new Map([
      ["0101", "nord"],
      ["0801", "sud"],
    ]),
    di = (terreno: string, raggio: number) => {
      const t = territori(fila(terreno), sedi, raggio);
      return Array.from({ length: 8 }, (_, k) => (t.get(`0${k + 1}01`) ?? "-")[0]).join("");
    };
  assert.equal(di("pppppppp", 0), "n------s");
  assert.equal(di("pppppppp", 2), "nnn--sss");
  assert.equal(di("pppppppp", 9), "nnnnssss");
  assert.equal(di("ppaapppp", 9), "nn--ssss");
  const svg = disegna(fila("pppppppp"), { per: "master", territori: new Map([["0101", "#123456"]]) });
  assert.match(svg, /fill="#123456"/);
  assert.match(svg, /stroke="#123456"/);
});
