import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { parse } from "yaml";
import { RISERVATE } from "../src/cuore/modello";
import { oggetto, type Dati } from "../src/cuore/valori";
import { BASE } from "../src/cuore/modello-base";

const MODELLI = [BASE, readFileSync("dati/pacchetti/profondo.yaml", "utf8")].map((x) => parse(x) as Dati);
const di = (chiave: string) => MODELLI.flatMap((m) => Object.entries(oggetto(m[chiave])));
const tipi = di("tipi").map(([, t]) => oggetto(t));
const sorgenti = readdirSync("src", { recursive: true, encoding: "utf8" })
  .filter((f) => /\.tsx?$/.test(f) && !f.startsWith("esterni"))
  .map((f) => ({ f, codice: readFileSync(join("src", f), "utf8") }));

test("i nomi scritti in TypeScript sono quelli del modello", () => {
  const scritto = readFileSync("src/cuore/entita.ts", "utf8");
  for (const [tipo, chiave] of [
    ["IdTipo", "tipi"],
    ["IdRelazione", "relazioni"],
  ] as const) {
    const suoi = new RegExp(`type ${tipo} =([^;]+);`)
      .exec(scritto)![1]!
      .match(/"[^"]+"/g)!
      .map((x) => x.slice(1, -1));
    const attesi = new Set(di(chiave).map(([k]) => k));
    assert.deepEqual(new Set(suoi), attesi, "Il modello è cambiato: `npm run generate:types`");
  }
});

test("il codice legge solo proprietà che una nota può avere, e le confronta con valori che esistono", () => {
  const note = new Set([
    ...["campi", "relazioni", "assi"].flatMap((k) => di(k).map(([x]) => x)),
    ...RISERVATE,
    "genere",
    // Note del catalogo personale.
    ...["catalogo", "manuale", "basato_su"],
  ]);
  const generi = new Set(tipi.flatMap((t) => Object.keys(oggetto(t.generi))));
  /** Opzioni di una scelta, comprese quelle adattate dai tipi. */
  const valori = (campo: string): string[] =>
    [...di("campi"), ...tipi.flatMap((t) => Object.entries(oggetto(t.campi)))]
      .filter(([k]) => k === campo)
      .flatMap(([, c]) => {
        const o = oggetto(c).opzioni;
        return Array.isArray(o) ? o.map(String) : Object.keys(oggetto(o));
      });
  const guai: string[] = [];
  for (const { f, codice } of sorgenti) {
    // `fm` è usato anche come elenco di righe nella scrittura delle note.
    for (const [, k] of codice.matchAll(/\bfm\??\.([a-z_]+)\b(?!\()/g)) if (!note.has(k!)) guai.push(`${f}: fm.${k}`);
    for (const [, k, v] of codice.matchAll(/\bfm\.([a-z_]+) [!=]== "([^"]*)"/g)) {
      const ammessi = k === "genere" ? [...generi] : valori(k!);
      if (ammessi.length && !ammessi.includes(v!)) guai.push(`${f}: ${k} non può essere «${v}»`);
    }
  }
  assert.deepEqual(guai, []);
});

test("in una scheda due voci non hanno lo stesso nome", () => {
  const campi = new Map(di("campi").map(([k, c]) => [k, String(oggetto(c).etichetta)]));
  const relazioni = new Map(
    MODELLI.flatMap((m) => Object.entries(oggetto(m.relazioni))).map(([k]) => [k, "" as string]),
  );
  for (const [k, r] of di("relazioni")) if (oggetto(r).etichetta) relazioni.set(k, String(oggetto(r).etichetta));
  const guai: string[] = [];
  for (const [id] of di("tipi")) {
    const suoi = di("tipi").filter(([k]) => k === id);
    const nomi = new Map<string, string>();
    const segna = (nome: string, chi: string) => {
      const n = nome.toLowerCase(),
        gia = nomi.get(n);
      if (n && gia && gia !== chi) guai.push(`${id}: «${nome}» è ${gia} e ${chi}`);
      nomi.set(n, chi);
    };
    for (const [, t] of suoi)
      for (const [k, c] of Object.entries(oggetto(oggetto(t).campi)))
        // Etichette valide per generi diversi non sono mai assegnate insieme.
        if (!oggetto(c).per) segna(String(oggetto(c).etichetta ?? campi.get(k)), k);
    for (const [, t] of suoi)
      for (const [titolo, cose] of Object.entries(oggetto(oggetto(t).sezioni))) {
        segna(titolo, `la sezione ${titolo}`);
        for (const x of cose as string[]) if (relazioni.has(x)) segna(relazioni.get(x)!, x);
      }
  }
  assert.deepEqual([...new Set(guai)], []);
});
