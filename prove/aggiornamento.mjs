/**
 * @file Verifica l'aggiornamento di un vault esistente: testo e valori delle note devono restare invariati. `GDR_PRIMA`
 * indica il file `gdr-vault-….zip` di partenza.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { parse } from "yaml";
import { apri } from "./obsidian.mjs";

const VERSIONE = JSON.parse(readFileSync("manifest.json", "utf8")).version;
const PLUGIN = join(".obsidian", "plugins", "gdr-nucleo");

/** Ultima versione pubblicata diversa da quella corrente; vuota se assente. */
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
/** Note del vault e relativo testo. */
function note(vault, sotto = "") {
  return readdirSync(join(vault, sotto)).flatMap((f) => {
    const path = join(sotto, f);
    if (f.startsWith(".") || f === "_gdr" || f === "atlas-vtt") return [];
    if (statSync(join(vault, path)).isDirectory()) return note(vault, path);
    return f.endsWith(".md") ? [[path, readFileSync(join(vault, path), "utf8")]] : [];
  });
}

/** Proprietà e testo di una nota. */
function parti(nota) {
  const [, proprieta = "", corpo] = /^---\n([\s\S]*?)---\n([\s\S]*)$/.exec(nota) ?? [nota, "", nota];
  return { proprieta: parse(proprieta) ?? {}, corpo };
}

test("aggiornare dall'ultima versione conserva testo e valori delle note", { timeout: 400000 }, async (t) => {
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
    // Una nota per tipo con i campi compilati, per rilevare incompatibilità del modello.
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

    // Le note usano gli assi della 0.11, dichiarati dal vault indipendentemente dalla versione di partenza.
    writeFileSync(join(vault, PLUGIN, "data.json"), JSON.stringify({ ...impostazioni, modello: 6 }));

    // Contenuto di `gdr-aggiornamento`.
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
      campi: Object.fromEntries(n.config.modello.tipi.map((t) => [t.id, t.campi.map((c) => c.chiave)])),
    }));
    assert.equal(ora.versione, VERSIONE);
    assert.equal(ora.mondo, "Astaria");
    assert.deepEqual(ora.pacchetti, impostazioni.pacchetti);
    assert.deepEqual(ora.guai, []);
    // Apertura di ogni nota e rendering della scheda.
    for (const [path] of prima.filter(([p]) => p.includes("Prova ") || p.includes("Aster"))) {
      await o.nota(path);
      await o.qui('[class*="gdr"]').first().waitFor({ timeout: 10000 });
    }
    assert.deepEqual(o.errori, []);
    await o.attendi(1500);
    // Modifiche attese dai passi di `cuore/migrazioni.ts`.
    const dopo = note(vault),
      assi = (tutte) => tutte.find(([p]) => p.endsWith("Prova degli assi.md"))[1],
      copia = (path) => join(vault, "_gdr/copie/modello-6", `${path}.txt`);
    assert.deepEqual(
      dopo.map(([p]) => p),
      prima.map(([p]) => p),
    );
    for (const [i, [path, testo]] of prima.entries()) {
      const nuovo = dopo[i][1];
      if (nuovo === testo || path.endsWith("Prova degli assi.md")) continue;
      // Possono cambiare solo i nomi dei campi, che devono esistere nel modello; l'originale resta tra le copie.
      const [a, b] = [parti(testo), parti(nuovo)];
      assert.equal(b.corpo, a.corpo, path);
      assert.deepEqual(Object.values(b.proprieta), Object.values(a.proprieta), path);
      const ignoti = Object.entries(b.proprieta)
        .filter(([k, v]) => String(v).includes(" di prova") && !ora.campi[b.proprieta.tipo].includes(k))
        .map(([k]) => k);
      assert.deepEqual(ignoti, [], path);
      assert.equal(readFileSync(copia(path), "utf8"), testo);
    }
    if (!assi(prima).includes("segretezza")) return;
    // Dalla 0.12 il nome degli assi è concorde con il valore e i profili generano un tag.
    assert.match(assi(dopo), /notorieta: 1/);
    assert.match(assi(dopo), /innovazione: 5/);
    assert.match(assi(dopo), /motto: "?Resta/);
    assert.match(assi(dopo), /profilo\/potere-occulto/);
    assert.doesNotMatch(assi(dopo), /segretezza|tradizione/);
    assert.ok(existsSync(copia("Fazioni/Prova degli assi.md")));
  } finally {
    await o?.chiudi();
    rmSync(lavoro, { recursive: true, force: true });
  }
});
