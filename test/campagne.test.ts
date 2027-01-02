import assert from "node:assert/strict";
import { test } from "node:test";
import { delleNote, leggiRapporto, scriviDelGruppo, scriviRapporto } from "../src/cuore/campagne";
import type { Dati } from "../src/cuore/valori";

const SCALA = ["ostile", "diffidente", "neutrale", "amichevole", "alleato"];
const nome = (v: unknown) => /\[\[([^\]|]+)/.exec(String(v))?.[1] ?? "";

test("il dettaglio di un rapporto si legge e si riscrive senza perdere quello che c'è di scritto a mano", () => {
  const r = leggiRapporto("Ostile, influenza 3, da quando hanno bruciato il mulino", SCALA);
  assert.deepEqual(r, { atteggiamento: "ostile", confidenza: 3, altro: ["da quando hanno bruciato il mulino"] });
  assert.equal(scriviRapporto(r), "ostile, influenza 3, da quando hanno bruciato il mulino");
  assert.equal(scriviRapporto(leggiRapporto("", SCALA)), "");
});

test("quello che riguarda il gruppo si scrive nella campagna, e da lì si legge", () => {
  const fm: Dati = {};
  const scrivi = (chi: string, k: "atteggiamento" | "confidenza" | "svelata" | "svelato", v: unknown) =>
    scriviDelGruppo(
      fm,
      k,
      v,
      SCALA,
      (x) => nome(x) === chi,
      (detto) => `[[${chi}${detto && `|${detto}`}]]`,
    );
  scrivi("Ilda", "atteggiamento", "ostile");
  scrivi("Ilda", "confidenza", 2);
  scrivi("Ilda", "svelata", true);
  scrivi("Fiala", "svelato", true);
  assert.deepEqual(fm, { rapporti: ["[[Ilda|ostile, influenza 2]]"], svelate: ["[[Ilda]]"], scoperti: ["[[Fiala]]"] });
  const note = delleNote(fm, SCALA, (l) => l || null);
  assert.deepEqual(note.get("Ilda"), { atteggiamento: "ostile", confidenza: 2, svelata: true });
  assert.deepEqual(note.get("Fiala"), { svelato: true });
  // La rimozione di tutti i valori elimina la proprietà.
  scrivi("Ilda", "atteggiamento", null);
  scrivi("Ilda", "confidenza", null);
  scrivi("Ilda", "svelata", false);
  scrivi("Fiala", "svelato", false);
  assert.deepEqual(fm, {});
});
