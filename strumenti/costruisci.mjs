// Costruisce il vault vuoto in `dist/vault/`: plugin e Meta Bind a versione fissata.
// Una cartella già aperta con Obsidian non perde niente: si riscrivono solo i file del progetto.
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));
const VAULT = join("dist", "vault"),
  PLUGIN = join(VAULT, ".obsidian", "plugins", "gdr-nucleo");
const META_BIND = {
  id: "obsidian-meta-bind-plugin",
  repo: "mProjectsCode/obsidian-meta-bind-plugin",
  versione: "1.5.1",
};
const IMPRONTE = "strumenti/impronte.json";

mkdirSync(PLUGIN, { recursive: true });
await build({
  entryPoints: ["src/main.tsx"],
  bundle: true,
  minify: true,
  format: "cjs",
  platform: "browser",
  target: "es2021",
  external: ["obsidian"],
  outfile: join(PLUGIN, "main.js"),
  logLevel: "warning",
  jsx: "automatic",
  jsxImportSource: "preact",
  loader: { ".yaml": "text" },
  alias: { handlebars: "handlebars/dist/cjs/handlebars.js" },
});
cpSync("manifest.json", join(PLUGIN, "manifest.json"));
cpSync("src/stile.css", join(PLUGIN, "styles.css"));
// Le librerie dentro main.js chiedono di portarsi dietro la loro licenza.
writeFileSync(
  join(PLUGIN, "LICENZE.txt"),
  [["GDR Nucleo", "LICENSE"], ...["preact", "handlebars", "yaml"].map((l) => [l, join("node_modules", l, "LICENSE")])]
    .map(([n, f]) => `=== ${n} ===\n\n${readFileSync(f, "utf8").trim()}\n`)
    .join("\n"),
);
// Impostazioni e appunti di chi usa il vault: si creano la prima volta e poi non si toccano più.
cpSync("vault", VAULT, { recursive: true, force: false });

const impronte = existsSync(IMPRONTE) ? JSON.parse(readFileSync(IMPRONTE, "utf8")) : {},
  nuove = {};
for (const f of ["manifest.json", "main.js", "styles.css", "LICENSE.txt"]) {
  const chiave = `${META_BIND.id}@${META_BIND.versione}/${f}`,
    dove = join(VAULT, ".obsidian", "plugins", META_BIND.id, f);
  const impronta = (b) => createHash("sha256").update(b).digest("hex");
  let dati = existsSync(dove) ? readFileSync(dove) : null;
  if (!dati || impronta(dati) !== impronte[chiave]) {
    const url =
        f === "LICENSE.txt"
          ? `https://raw.githubusercontent.com/${META_BIND.repo}/${META_BIND.versione}/${f}`
          : `https://github.com/${META_BIND.repo}/releases/download/${META_BIND.versione}/${f}`,
      r = await fetch(url);
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    dati = Buffer.from(await r.arrayBuffer());
  }
  if (impronte[chiave] && impronta(dati) !== impronte[chiave])
    throw new Error(`${chiave}: il file scaricato non è quello fissato in ${IMPRONTE}`);
  nuove[chiave] = impronta(dati);
  mkdirSync(dirname(dove), { recursive: true });
  writeFileSync(dove, dati);
}
writeFileSync(IMPRONTE, JSON.stringify(nuove, null, 2) + "\n");
console.log(`Vault pronto: dist/vault (plugin ${Math.round(readFileSync(join(PLUGIN, "main.js")).length / 1024)} KB)`);
