// Costruisce il vault vuoto in `dist/vault/`: il plugin, e Atlas VTT a versione fissata.
// Una cartella già aperta con Obsidian non perde niente: si riscrivono solo i file del progetto.
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { base, profondo } from "./modello.mjs";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));
const VAULT = join("dist", "vault"),
  PLUGIN = join(VAULT, ".obsidian", "plugins", "gdr-nucleo");
/** Plugin di altri, inclusi così come li pubblicano gli autori. `licenza` è il file nel loro repository. */
const INCLUSI = [{ id: "atlas-vtt", repo: "atlas-vtt/atlas-vtt", versione: "0.26.0", licenza: "LICENSE" }];
/** `ATLAS_PROVA=0.27.0`: costruisce con un'altra versione, solo per provarla. Non ne fissa l'impronta e non si pubblica. */
const { ATLAS_PROVA } = process.env;
if (ATLAS_PROVA) INCLUSI[0].versione = ATLAS_PROVA;
const IMPRONTE = "strumenti/impronte.json";

mkdirSync(PLUGIN, { recursive: true });
// Il catalogo con cui esce questa versione: chi ne ha uno più vecchio lo viene a sapere.
const catalogo = {};
for (const f of existsSync("dist/contenuti") ? readdirSync("dist/contenuti") : []) {
  const { id, edizione } = JSON.parse(readFileSync(join("dist", "contenuti", f), "utf8"));
  catalogo[id] = edizione;
}
await build({
  entryPoints: ["src/main.tsx"],
  bundle: true,
  minify: true,
  format: "cjs",
  platform: "browser",
  target: "es2021",
  external: ["obsidian", "@codemirror/state", "@codemirror/view"],
  outfile: join(PLUGIN, "main.js"),
  logLevel: "warning",
  jsx: "automatic",
  jsxImportSource: "preact",
  define: { __CATALOGO__: JSON.stringify(catalogo) },
  loader: { ".yaml": "text", ".atlastemplate": "text", ".woff2": "dataurl" },
  alias: { handlebars: "handlebars/dist/cjs/handlebars.js" },
});
cpSync("manifest.json", join(PLUGIN, "manifest.json"));
// Un foglio solo, nell'ordine dei file: chi viene dopo ha la precedenza.
const fogli = readdirSync("src/stile").sort();
writeFileSync(join(PLUGIN, "styles.css"), fogli.map((f) => readFileSync(join("src/stile", f), "utf8")).join("\n"));
// Le librerie dentro main.js chiedono di portarsi dietro la loro licenza.
writeFileSync(
  join(PLUGIN, "LICENZE.txt"),
  [
    ["GDR Nucleo", "LICENSE"],
    ["Mapsmith", "src/esterni/mapsmith/LICENSE"],
    ["Figure degli stemmi (game-icons.net)", "src/esterni/game-icons/LICENSE"],
    ["Caratteri dei documenti", "src/esterni/caratteri/LICENSE"],
    ["Fantasy Map Generator di Azgaar (il conto delle celle)", "src/esterni/azgaar/LICENSE"],
    ...["preact", "handlebars", "yaml", "delaunator"].map((l) => [l, join("node_modules", l, "LICENSE")]),
  ]
    .map(([n, f]) => `=== ${n} ===\n\n${readFileSync(f, "utf8").trim()}\n`)
    .join("\n"),
);
// Impostazioni e appunti di chi usa il vault: si creano la prima volta e poi non si toccano più.
cpSync("vault", VAULT, { recursive: true, force: false });
// Il grafo di Obsidian già leggibile: un colore per tipo di nota, gli stessi delle schede, e fuori le cartelle di servizio.
const COLORI = {
  ...{ red: 0xe93147, orange: 0xec7500, yellow: 0xe0ac00, green: 0x08b94e },
  ...{ cyan: 0x00bfbc, blue: 0x086ddd, purple: 0x7852ee, pink: 0xd53984 },
};
const GRAFO = join(VAULT, ".obsidian", "graph.json");
if (!existsSync(GRAFO)) {
  const tipi = [base(), profondo()].flatMap((x) => Object.values(x.tipi));
  writeFileSync(
    GRAFO,
    JSON.stringify(
      {
        search: "-path:_gdr/ -path:atlas-vtt/ -file:Leggimi -file:.base",
        hideUnresolved: true,
        colorGroups: tipi.flatMap(({ cartella, scheda }) =>
          cartella && COLORI[scheda?.colore]
            ? [{ query: `path:"${cartella}/"`, color: { a: 1, rgb: COLORI[scheda.colore] } }]
            : [],
        ),
      },
      null,
      2,
    ),
  );
}
// Mostri, incantesimi e oggetti dell'SRD: chi sceglie D&D li trova già in «Consulta». Gli altri giochi non li vedono.
for (const f of existsSync("dist/contenuti") ? readdirSync("dist/contenuti") : []) {
  const json = readFileSync(join("dist", "contenuti", f), "utf8");
  mkdirSync(join(VAULT, "_gdr", "contenuti"), { recursive: true });
  writeFileSync(join(VAULT, "_gdr", "contenuti", `${JSON.parse(json).id}.json`), json);
}
// I modelli italiani di statblock. Trovando la sua cartella, Atlas non apre la propria pagina iniziale sopra la nostra.
cpSync("dati/atlas", join(VAULT, "atlas-vtt", "statblock-templates"), { recursive: true });

/** GitHub ogni tanto non risponde: si riprova, aspettando ogni volta di più. */
async function scarica(url, tentativi = 5) {
  for (let i = 1; ; i++) {
    const r = await fetch(url).catch((e) => ({ ok: false, status: e.message }));
    if (r.ok) return Buffer.from(await r.arrayBuffer());
    if (i === tentativi || r.status === 404) throw new Error(`${url}: ${r.status}`);
    await new Promise((fatto) => setTimeout(fatto, 2000 * i));
  }
}
const impronta = (b) => createHash("sha256").update(b).digest("hex");
const impronte = existsSync(IMPRONTE) ? JSON.parse(readFileSync(IMPRONTE, "utf8")) : {};
const nuove = {};
for (const { id, repo, versione, licenza } of INCLUSI) {
  const cartella = join(VAULT, ".obsidian", "plugins", id);
  mkdirSync(cartella, { recursive: true });
  for (const f of ["manifest.json", "main.js", "styles.css", licenza]) {
    const chiave = `${id}@${versione}/${f}`;
    const dove = join(cartella, f === licenza ? "LICENSE.txt" : f);
    let dati = existsSync(dove) ? readFileSync(dove) : null;
    if (ATLAS_PROVA || !dati || impronta(dati) !== impronte[chiave]) {
      const url =
        f === licenza
          ? `https://raw.githubusercontent.com/${repo}/${versione}/${f}`
          : `https://github.com/${repo}/releases/download/${versione}/${f}`;
      dati = await scarica(url);
    }
    nuove[chiave] = impronta(dati);
    if (impronte[chiave] && nuove[chiave] !== impronte[chiave])
      throw new Error(`${chiave}: il file scaricato non è quello fissato in ${IMPRONTE}`);
    writeFileSync(dove, dati);
  }
}
if (!ATLAS_PROVA) writeFileSync(IMPRONTE, JSON.stringify(nuove, null, 2) + "\n");
console.log(`Vault pronto: dist/vault (plugin ${Math.round(readFileSync(join(PLUGIN, "main.js")).length / 1024)} KB)`);
