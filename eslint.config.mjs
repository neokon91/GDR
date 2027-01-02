/**
 * @file Regole ESLint: per il plugin quelle richieste dal catalogo di Obsidian, per strumenti e prove quelle di base di
 * JavaScript.
 */
import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import obsidianmd from "eslint-plugin-obsidianmd";

const SCRIPT = ["strumenti/**/*.mjs", "prove/**/*.mjs"];

export default defineConfig([
  globalIgnores(["**/*", "!src/", "!src/**", "!strumenti/", "!strumenti/**", "!prove/", "!prove/**", "src/esterni/"]),
  { files: ["src/**"], extends: [...obsidianmd.configs.recommended] },
  {
    files: ["src/**"],
    languageOptions: { parserOptions: { projectService: { allowDefaultProject: ["eslint.config.mjs"] } } },
  },
  // Le funzioni delle prove sono eseguite in parte in Node e in parte nella pagina di Obsidian: i nomi globali non sono
  // verificabili.
  { files: SCRIPT, extends: [js.configs.recommended], rules: { "no-undef": "off" } },
]);
