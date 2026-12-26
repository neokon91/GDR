// Prepara i file di un rilascio in `dist/rilascio/`, dopo `npm run check`:
// - main.js, manifest.json, styles.css: quelli che cercano Obsidian e BRAT;
// - il vault intero, per chi comincia;
// - l'aggiornamento, da scompattare sopra un vault che c'è già: plugin e catalogo, nessuna nota e nessuna impostazione.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

if (process.env.ATLAS_PROVA) throw new Error("ATLAS_PROVA serve a provare, non a pubblicare");

process.chdir(fileURLToPath(new URL("..", import.meta.url)));
const { version } = JSON.parse(readFileSync("manifest.json", "utf8"));
const tag = process.argv[2];
if (tag && tag !== version) throw new Error(`Il tag è ${tag}, ma manifest.json dice ${version}`);

const PLUGIN = join(".obsidian", "plugins", "gdr-nucleo"),
  VAULT = join("dist", "vault"),
  A = resolve("dist", "rilascio");
// Da zero: in `dist/vault` possono restare file di una costruzione di prima, o di chi l'ha aperto.
rmSync(VAULT, { recursive: true, force: true });
execFileSync(process.execPath, [join("strumenti", "costruisci.mjs")], { stdio: "inherit" });
rmSync(A, { recursive: true, force: true });
mkdirSync(A, { recursive: true });
for (const f of ["main.js", "manifest.json", "styles.css"]) copyFileSync(join(VAULT, PLUGIN, f), join(A, f));
const zip = (nome, ...cosa) => execFileSync("zip", ["-qr", join(A, nome), ...cosa], { cwd: VAULT, stdio: "inherit" });
zip(`gdr-vault-${version}.zip`, ".");
zip(
  `gdr-aggiornamento-${version}.zip`,
  ...["main.js", "manifest.json", "styles.css", "LICENZE.txt"].map((f) => join(PLUGIN, f)),
  join("_gdr", "contenuti"),
);
// Che cosa c'è di nuovo, per la pagina del rilascio: la voce di questa versione in CHANGELOG.md.
const voce = readFileSync("CHANGELOG.md", "utf8")
  .split(/^## /m)
  .find((x) => x.startsWith(version));
if (!voce) throw new Error(`In CHANGELOG.md manca la voce ${version}`);
writeFileSync(join("dist", "novita.md"), voce.split("\n").slice(1).join("\n").trim() + "\n");
console.log(`Rilascio ${version} pronto in dist/rilascio`);
