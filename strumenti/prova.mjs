// Impacchetta i test con esbuild (stesse regole del plugin) e li lancia con node:test.
import { build } from "esbuild";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));
const prove = readdirSync("test").filter((f) => f.endsWith(".test.ts"));

// Fuori da node_modules: `node --test` lì dentro non guarda.
const cartella = mkdtempSync(join(tmpdir(), "gdr-prove-"));
await build({
  entryPoints: prove.map((f) => join("test", f)),
  bundle: true,
  platform: "node",
  format: "cjs",
  outdir: cartella,
  outExtension: { ".js": ".cjs" },
  logLevel: "warning",
  loader: { ".yaml": "text" },
  alias: { handlebars: "handlebars/dist/cjs/handlebars.js" },
});
const file = prove.map((f) => join(cartella, f.replace(/\.ts$/, ".cjs")));
const esito = spawnSync(process.execPath, ["--test", ...file], { stdio: "inherit" });
rmSync(cartella, { recursive: true, force: true });
process.exit(esito.status ?? 1);
