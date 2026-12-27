// Il catalogo SRD 5.2.1 in italiano: un file di contenuti A PARTE, che chi vuole aggiunge al vault.
// Fonte: contenuti/srd (CC-BY-4.0).
import { base } from "./modello.mjs";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));
const { accenti, tutti } = await import("./srd/fonte.mjs");
const { mostro } = await import("./srd/mostri.mjs");
const { incantesimo, magico } = await import("./srd/magia.mjs");
const { equipaggiamento } = await import("./srd/equipaggiamento.mjs");
const { lingue, regola } = await import("./srd/regole.mjs");
const { background, classe, sottoclasse, specie, talento } = await import("./srd/personaggi.mjs");

/** Gli accenti anche nei testi dentro i valori di gioco (azioni, tratti). */
const dentro = (x) =>
  typeof x === "string"
    ? accenti(x)
    : Array.isArray(x)
      ? x.map(dentro)
      : x && typeof x === "object"
        ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, dentro(y)]))
        : x;
const controllo = (v) => v.riga + v.testo + JSON.stringify(v.gioco ?? {}).replaceAll('":"', " ");

const voci = [
  ...tutti("mostri").map(mostro),
  ...tutti("incantesimi").map(incantesimo),
  ...tutti("oggetti-magici").map(magico),
  ...tutti("equipaggiamento").map(equipaggiamento),
  ...tutti("glossario/condizioni")
    .filter((c) => !c.concessa_da)
    .map(regola("Condizioni")),
  ...[...tutti("glossario").filter((g) => !g.id.startsWith("dnd.condizione.")), ...tutti("regole")].map(
    regola("Regole"),
  ),
  ...tutti("lingue").map(lingue),
  ...tutti("classi").map(classe),
  ...tutti("sottoclassi").map(sottoclasse),
  ...tutti("specie").flatMap(specie),
  ...tutti("background").map(background),
  ...tutti("talenti").map(talento),
]
  .filter((v) => v.testo || Object.keys(v.gioco ?? {}).length)
  .map((v) => ({
    ...v,
    ...(v.campi && { campi: dentro(v.campi) }),
    ...(v.gioco && { gioco: dentro(v.gioco) }),
    nome: accenti(v.nome),
    riga: accenti(v.riga),
    testo: accenti(v.testo).replace(/\n{3,}/g, "\n\n"),
  }));
for (const v of voci)
  if (/undefined|\bnull\b|NaN|\[object|\[\[|dnd\.\w/.test(controllo(v)))
    throw new Error(`${v.id}: ${/.{0,40}(undefined|\bnull\b|NaN|\[object|\[\[|dnd\.\w).{0,40}/.exec(controllo(v))[0]}`);
// Un genere che il modello non conosce arriverebbe nella nota come una scelta vuota.
const { tipi } = base();
for (const v of voci)
  if (v.campi?.genere && !(v.campi.genere in tipi[v.tipo].generi))
    throw new Error(`${v.id}: il genere «${v.campi.genere}» non esiste per ${v.tipo}`);
if (new Set(voci.map((v) => v.id)).size !== voci.length) throw new Error("id ripetuti");

mkdirSync("dist/contenuti", { recursive: true });
const file = "dist/contenuti/SRD 5.2.1 italiano.json";
writeFileSync(
  file,
  JSON.stringify({
    formato: "gdr-contenuti",
    versione: 1,
    id: "srd-521-it",
    nome: "SRD 5.2.1 in italiano",
    gioco: "dnd55",
    licenza: "CC-BY-4.0",
    attribuzione:
      "Quest'opera include materiale tratto dal System Reference Document 5.2.1 (\"SRD 5.2.1\") di Wizards of the Coast LLC, disponibile all'indirizzo https://www.dndbeyond.com/srd. Il SRD 5.2.1 è concesso in licenza ai sensi della licenza di attribuzione 4.0 Internazionale di Creative Commons, disponibile all'indirizzo https://creativecommons.org/licenses/by/4.0/legalcode. Traduzione italiana: massimobarbieri/DND-SRD-IT; specie tradotte da questo progetto.",
    // Cambia quando cambia una voce: il plugin sa così se il catalogo del vault è quello con cui è uscito.
    edizione: createHash("sha256").update(JSON.stringify(voci)).digest("hex").slice(0, 12),
    voci,
  }),
);
const conta = {};
for (const v of voci) conta[v.genere] = (conta[v.genere] ?? 0) + 1;
console.log("Contenuti:", conta, `${Math.round(readFileSync(file).length / 1024)} KB`);
