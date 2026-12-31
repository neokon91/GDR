import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

test("le guide del wiki: ogni link porta a una pagina, ogni immagine c'è e serve", () => {
  const pagine = readdirSync("wiki").filter((f) => f.endsWith(".md")),
    nomi = new Set(pagine.map((f) => f.slice(0, -3))),
    usate = new Set<string>(),
    guai: string[] = [];
  for (const f of pagine) {
    // Gli esempi tra apici inversi non sono collegamenti.
    const t = readFileSync(`wiki/${f}`, "utf8").replace(/`[^`\n]*`/g, "");
    for (const [, dove] of t.matchAll(/\[\[[^\]|]+\|([^\]]+)\]\]/g)) if (!nomi.has(dove!)) guai.push(`${f}: ${dove}`);
    for (const [, dove] of t.matchAll(/GDR\/wiki\/([\w-]+)\)/g)) if (!nomi.has(dove!)) guai.push(`${f}: ${dove}`);
    for (const [, img] of t.matchAll(/\((immagini\/[^)]+)\)/g)) {
      usate.add(img!);
      if (!existsSync(`wiki/${img}`)) guai.push(`${f}: manca ${img}`);
    }
  }
  for (const i of readdirSync("wiki/immagini")) if (!usate.has(`immagini/${i}`)) guai.push(`${i}: non la usa nessuno`);
  const indice = readFileSync("wiki/_Sidebar.md", "utf8");
  for (const n of nomi)
    if (n !== "_Sidebar" && !indice.includes(`|${n}]]`)) guai.push(`${n}: non è nella barra laterale`);
  assert.deepEqual(guai, []);
});
