// I FILE DI DATI: una cosa scritta in due posti dice lo stesso, e niente è scritto due volte senza motivo.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { parse } from "yaml";
import { BASE } from "../src/cuore/modello-base";
import { oggetto, testo, type Dati } from "../src/cuore/valori";

const leggi = (f: string) => parse(readFileSync(f, "utf8")) as Dati,
  base = parse(BASE) as Dati,
  profondo = leggi("dati/pacchetti/profondo.yaml");

test("ogni file di un tipo entra nel modello", () => {
  const file = readdirSync("dati/modello/tipi").map((f) => f.replace(".yaml", ""));
  assert.deepEqual(Object.keys(oggetto(base.tipi)).sort(), file.sort());
});
test("un tipo non riscrive quello che il vocabolario dice già", () => {
  const campi = { ...oggetto(base.campi), ...oggetto(profondo.campi) },
    doppi = Object.entries({ ...oggetto(base.tipi), ...oggetto(profondo.tipi) }).flatMap(([id, t]) =>
      Object.entries(oggetto(oggetto(t).campi)).flatMap(([c, d]) =>
        Object.entries(oggetto(d)).flatMap(([k, v]) =>
          JSON.stringify(oggetto(campi[c])[k]) === JSON.stringify(v) ? [`${id}.${c}.${k}`] : [],
        ),
      ),
    );
  assert.deepEqual(doppi, []);
});
test("il modulo di D&D e le classi dell'SRD hanno gli stessi dadi vita", () => {
  const regole = oggetto(leggi("dati/moduli/dnd55.yaml").regole),
    dadi = oggetto(oggetto(regole.giocante).dado_vita),
    cartella = "contenuti/srd/classi";
  for (const f of readdirSync(cartella)) {
    const c = leggi(join(cartella, f));
    assert.equal(dadi[testo(c.nome).toLowerCase()], c.dado_vita, f);
  }
});
test("ogni voce dell'SRD ha un id suo", () => {
  const visti = new Map<string, string>();
  for (const f of readdirSync("contenuti/srd", { recursive: true }) as string[]) {
    if (!f.endsWith(".yaml")) continue;
    const id = testo(leggi(join("contenuti/srd", f)).id);
    assert.ok(id, `${f}: manca l'id`);
    assert.ok(!visti.has(id), `${f} e ${visti.get(id)}: ${id}`);
    visti.set(id, f);
  }
});
