import assert from "node:assert/strict";
import { test } from "node:test";
import { anonimo, indirizzo, tecnici } from "../src/cuore/segnalazione";

test("in una segnalazione non finisce niente del mondo", () => {
  const e = new Error('Cannot read "Il segreto di Ilda" in Personaggi/Ilda.md, [[Il patto]], Voss.md\nstack');
  const t = anonimo(e);
  assert.doesNotMatch(t, /Ilda|patto|Voss|stack|Personaggi/);
  assert.match(t, /^Error: Cannot read/);
});

test("i dati tecnici arrivano nel modulo, anche se sono lunghi", () => {
  const dati = tecnici({
    gdr: "0.12.0",
    obsidian: "1.16.2",
    dispositivo: "iPad",
    atlas: "",
    gioco: "dnd",
    note: 12,
    tema: "",
    plugin: Array.from({ length: 200 }, (_, i) => `plugin-${i}`),
    errori: ["TypeError: x"],
  });
  assert.match(dati, /Atlas VTT assente\nGioco: dnd/);
  const u = new URL(indirizzo(dati));
  assert.equal(u.searchParams.get("template"), "problema.yml");
  assert.ok(u.searchParams.get("versioni")!.length <= 1500);
});
