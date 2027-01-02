/** @file Compila i test unitari con esbuild e li esegue con node:test. */
import { build } from "esbuild";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { yaml } from "./yaml.mjs";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));
const prove = readdirSync("test").filter((f) => f.endsWith(".test.ts"));

// `node --test` ignora i file in `node_modules`.
const cartella = mkdtempSync(join(tmpdir(), "gdr-prove-"));
await build({
  entryPoints: prove.map((f) => join("test", f)),
  bundle: true,
  platform: "node",
  format: "cjs",
  outdir: cartella,
  outExtension: { ".js": ".cjs" },
  logLevel: "warning",
  plugins: [yaml],
  alias: { handlebars: "handlebars/dist/cjs/handlebars.js" },
});
const file = prove.map((f) => join(cartella, f.replace(/\.ts$/, ".cjs")));
const esito = spawnSync(process.execPath, ["--test", ...file], { stdio: "inherit" });
rmSync(cartella, { recursive: true, force: true });
process.exit(esito.status ?? 1);
