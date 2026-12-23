// Impacchetta i test con esbuild (stesse regole del plugin) e li lancia con node:test.
import { build } from "esbuild";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL("..", import.meta.url)));
const file = "node_modules/.cache/nucleo.test.cjs";
await build({ entryPoints: ["test/nucleo.test.ts"], bundle: true, platform: "node", format: "cjs", outfile: file, logLevel: "warning", alias: { handlebars: "handlebars/dist/cjs/handlebars.js" } });
process.exit(spawnSync(process.execPath, [file], { stdio: "inherit" }).status ?? 1);
