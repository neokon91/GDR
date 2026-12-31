/** @file Regole ESLint: quelle richieste dal catalogo dei plugin di Obsidian, applicate al codice del plugin. */
import { defineConfig, globalIgnores } from "eslint/config";
import obsidianmd from "eslint-plugin-obsidianmd";

export default defineConfig([
  globalIgnores(["**/*", "!src/", "!src/**", "src/esterni/"]),
  ...obsidianmd.configs.recommended,
  { languageOptions: { parserOptions: { projectService: { allowDefaultProject: ["eslint.config.mjs"] } } } },
]);
