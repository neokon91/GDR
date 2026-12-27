import assert from "node:assert/strict";
import { test } from "node:test";
import { parseDocument } from "yaml";
import { accogli, ePacco, leggiPacco, prepara, scriviPacco } from "../src/cuore/pacco";

const NOTA = `---
tipo: avventura
in_breve: "La nebbia prende [[Valle Scura]] e [[Il drago|la bestia]]"
stato: in corso
esito: il faro è acceso
campagna:
  - "[[Quelli del giovedì]]"
contro:
  - "[[Magda|la guida]]"
  - "[[Il drago]]"
scene:
  - "[x] Una cassa sul [[Molo]]"
  - "Il covo nella [[Luoghi/Grotta]]"
mappa: "[[scene/Valle.atlasmap]]"
svelata: true
passi: 3
esagoni: "[[scene/Valle.atlasmap]]"
---

\`\`\`gdr-scheda
\`\`\`

Il testo cita [[Magda]] e [[Il drago|la bestia]]. ![[segreto.png]] ![[molo.png]]

\`\`\`gdr-esagoni
km: 10
terreno:
  - "pp"
visti:
  - "xx"
qui: "0101"
\`\`\`
`;
const DOVE: Record<string, string> = {
  Magda: "Magda",
  Molo: "Molo",
  "Luoghi/Grotta": "Grotta",
  "scene/Valle.atlasmap": "valle.png",
  "molo.png": "molo.png",
};
const leggi = (t: string) => parseDocument(/^---\n([\s\S]*?)\n---/.exec(t)![1]!).toJS() as Record<string, any>;
const pronta = prepara("avventura", NOTA, new Set(["contro", "campagna"]), (l) => DOVE[l] ?? null);

test("una nota parte senza quello che è successo al gruppo, e senza link a cose che non partono", () => {
  const fm = leggi(pronta);
  assert.deepEqual(fm.contro, ["[[Magda|la guida]]"]);
  assert.deepEqual(fm.scene, ["Una cassa sul [[Molo]]", "Il covo nella [[Grotta]]"]);
  assert.equal(fm.in_breve, "La nebbia prende Valle Scura e la bestia");
  assert.deepEqual([fm.stato, fm.mappa, fm.esagoni], ["in preparazione", "[[valle.png]]", true]);
  for (const k of ["esito", "campagna", "svelata", "passi"]) assert.equal(k in fm, false, k);
  assert.match(pronta, /cita \[\[Magda\]\] e la bestia\. {2}!\[\[molo\.png\]\]/);
  assert.doesNotMatch(pronta, /visti|qui:|drago|segreto/);
  assert.match(pronta, /km: 10/);
});
test("quello che arriva da fuori non può scrivere altro che note e immagini", () => {
  const json = scriviPacco({
    nome: "Prova",
    gioco: "",
    note: [
      { tipo: "avventura", nome: "La nebbia", testo: pronta },
      { tipo: "avventura", nome: "../../.obsidian/plugins/cattivo", testo: "---\ntipo: luogo\n---\n" },
      { tipo: "ignoto", nome: "Boh", testo: "---\n---\n" },
      { tipo: "luogo", nome: "la nebbia", testo: "---\n---\n" },
    ],
    immagini: [
      { nome: "molo.png", dati: "AAAA" },
      { nome: "main.js", dati: "AAAA" },
      { nome: "../../x.png", dati: "AAAA" },
      { nome: "strana.png", dati: "<script>" },
    ],
  });
  assert.ok(ePacco(json));
  const p = leggiPacco(json, new Set(["avventura", "luogo"]));
  assert.equal(p.sconosciute, 2);
  for (const x of [...p.note, ...p.immagini]) assert.doesNotMatch(x.nome, /[/\\]|^\./);
  assert.ok(!p.immagini.some((x) => /js|strana/.test(x.nome)));
  assert.throws(() => leggiPacco('{"formato":"altro"}', new Set()), /non è un'avventura/);
  assert.throws(() => leggiPacco("no", new Set()), /JSON/);
});
test("all'arrivo i link seguono i nomi nuovi, dappertutto", () => {
  const t = accogli(
      pronta,
      new Map([
        ["magda", 'Magda "due"'],
        ["molo.png", "molo 1.png"],
      ]),
      { campagna: ["[[Mia]]"] },
    ),
    fm = leggi(t);
  assert.deepEqual(fm.contro, ['[[Magda "due"|la guida]]']);
  assert.deepEqual(fm.campagna, ["[[Mia]]"]);
  assert.match(t, /cita \[\[Magda "due"\]\]/);
  assert.match(t, /!\[\[molo 1\.png\]\]/);
});
