/**
 * @file Plugin di esbuild per i file YAML: il contenuto è interpretato durante la compilazione e incluso come JSON. Con
 * il suffisso `?testo` il file è incluso senza modifiche, commenti compresi.
 */
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { parse } from "yaml";

const SUFFISSO = "?testo";
export const yaml = {
  name: "yaml",
  setup(build) {
    build.onResolve({ filter: /\.yaml\?testo$/ }, ({ path, importer }) => ({
      path: resolve(dirname(importer), path.slice(0, -SUFFISSO.length)),
      namespace: "yaml-testo",
    }));
    build.onLoad({ filter: /.*/, namespace: "yaml-testo" }, async ({ path }) => ({
      contents: await readFile(path, "utf8"),
      loader: "text",
    }));
    build.onLoad({ filter: /\.yaml$/ }, async ({ path }) => ({
      contents: JSON.stringify(parse(await readFile(path, "utf8"), { merge: true })),
      loader: "json",
    }));
  },
};
