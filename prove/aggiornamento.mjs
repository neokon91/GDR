// Chi ha già un mondo scompatta l'aggiornamento sopra l'ultima versione pubblicata: le sue note non devono cambiare.
// `GDR_PRIMA` indica un altro `gdr-vault-….zip` da cui partire.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { apri } from "./obsidian.mjs";

const VERSIONE = JSON.parse(readFileSync("manifest.json", "utf8")).version;
const PLUGIN = join(".obsidian", "plugins", "gdr-nucleo");

/** L'ultimo vault pubblicato che non è questa versione; vuoto se non ce n'è ancora. */
async function precedente(dove) {
  if (process.env.GDR_PRIMA) return process.env.GDR_PRIMA;
  const { GH_TOKEN } = process.env;
  const r = await fetch("https://api.github.com/repos/neokon91/GDR/releases", {
    headers: GH_TOKEN ? { authorization: `Bearer ${GH_TOKEN}` } : {},
  });
  assert.ok(r.ok, `GitHub: ${r.status}`);
  const file = (await r.json())
    .filter((x) => !x.draft && x.tag_name !== VERSIONE)
    .flatMap((x) => x.assets)
    .find((a) => a.name.startsWith("gdr-vault-"));
  if (!file) return "";
  const zip = join(dove, file.name);
  writeFileSync(zip, Buffer.from(await (await fetch(file.browser_download_url)).arrayBuffer()));
  return zip;
}
/** Le note del vault e il loro testo. */
function note(vault, sotto = "") {
  return readdirSync(join(vault, sotto)).flatMap((f) => {
    const path = join(sotto, f);
    if (f.startsWith(".") || f === "_gdr" || f === "atlas-vtt") return [];
    if (statSync(join(vault, path)).isDirectory()) return note(vault, path);
    return f.endsWith(".md") ? [[path, readFileSync(join(vault, path), "utf8")]] : [];
  });
}

test("aggiornare dall'ultima versione non tocca le note", { timeout: 400000 }, async (t) => {
  const lavoro = mkdtempSync(join(tmpdir(), "gdr-aggiorna-"));
  const vault = join(lavoro, "vault");
  let o;
  try {
    const zip = await precedente(lavoro);
    if (!zip) return t.skip("nessuna versione pubblicata prima di questa");
    execFileSync("unzip", ["-q", zip, "-d", vault]);
    o = await apri(vault);
    await o.pagina.fill("#gdr-mondo", "Astaria");
    await o.pagina.fill("#gdr-luogo", "Aster");
    await o.pagina.fill("#gdr-chi", "Mara");
    await o.pagina.getByRole("button", { name: "Crea il mondo" }).click();
    await o.attendi(2500);
    // Una nota per tipo, coi campi riempiti: è quello che può rompersi quando il modello cambia.
    const quante = await o.dentro(async (n) => {
      for (const tipo of n.config.modello.tipi) {
        if (tipo.id === "mondo") continue;
        const campi = tipo.campi.filter((c) => c.tipo === "testo" && c.chiave !== "genere").slice(0, 8);
        const fm = Object.fromEntries(campi.map((c) => [c.chiave, `${c.etichetta} di prova, con [[Aster]]`]));
        await n.note.crea(tipo.id, `Prova ${tipo.id}`, fm);
      }
      await n.note.crea("fazione", "Prova degli assi", { segretezza: 1, tradizione: 5, influenza: 5, motto: "Resta" });
      return n.config.modello.tipi.length;
    });
    await o.attendi(2500);
    await o.chiudi();
    const prima = note(vault);
    assert.ok(prima.length >= quante, `${prima.length} note`);
    const impostazioni = JSON.parse(readFileSync(join(vault, PLUGIN, "data.json"), "utf8"));

    // Le note sono scritte con gli assi della 0.11: il vault lo dichiara, qualunque sia la versione pubblicata.
    writeFileSync(join(vault, PLUGIN, "data.json"), JSON.stringify({ ...impostazioni, modello: 6 }));

    // Quello che c'è in `gdr-aggiornamento`.
    for (const f of ["main.js", "manifest.json", "styles.css"])
      cpSync(join("dist", "vault", PLUGIN, f), join(vault, PLUGIN, f));
    cpSync(join("dist", "vault", "_gdr", "contenuti"), join(vault, "_gdr", "contenuti"), { recursive: true });
    o = await apri(vault);
    const ora = await o.dentro((n) => ({
      versione: n.manifest.version,
      mondo: n.dati.mondo,
      pacchetti: n.dati.pacchetti,
      guai: n.config.guai,
      note: n.indice.tutte().length,
    }));
    assert.equal(ora.versione, VERSIONE);
    assert.equal(ora.mondo, "Astaria");
    assert.deepEqual(ora.pacchetti, impostazioni.pacchetti);
    assert.deepEqual(ora.guai, []);
    // Ogni nota si apre, e la sua scheda si disegna.
    for (const [path] of prima.filter(([p]) => p.includes("Prova ") || p.includes("Aster"))) {
      await o.nota(path);
      await o.qui('[class*="gdr"]').first().waitFor({ timeout: 10000 });
    }
    assert.deepEqual(o.errori, []);
    await o.attendi(1500);
    // Quando un passo di `cuore/migrazioni.ts` cambia davvero le note, qui si dice quali e come.
    const dopo = note(vault),
      assi = (tutte) => tutte.find(([p]) => p.endsWith("Prova degli assi.md"))[1],
      resto = (tutte) => tutte.filter(([p]) => !p.endsWith("Prova degli assi.md"));
    assert.deepEqual(resto(dopo), resto(prima));
    if (!assi(prima).includes("segretezza")) return;
    // Dalla 0.12 gli assi hanno un nome concorde col valore, e la combinazione il suo tag.
    assert.match(assi(dopo), /notorieta: 1/);
    assert.match(assi(dopo), /innovazione: 5/);
    assert.match(assi(dopo), /motto: "?Resta/);
    assert.match(assi(dopo), /profilo\/potere-occulto/);
    assert.doesNotMatch(assi(dopo), /segretezza|tradizione/);
    assert.ok(existsSync(join(vault, "_gdr/copie/modello-6/Fazioni/Prova degli assi.md.txt")));
  } finally {
    await o?.chiudi();
    rmSync(lavoro, { recursive: true, force: true });
  }
});
