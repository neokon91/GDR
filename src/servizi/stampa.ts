/** @file Scrittura delle pagine HTML generate dal plugin: sito, schede, carte e documenti. */
import { Notice } from "obsidian";
import type Nucleo from "../main";

/** Salva la pagina, mostra l'avviso e la apre nel browser. Restituisce il percorso. */
export async function scriviPagina(
  p: Nucleo,
  path: string,
  html: string,
  avviso: string,
  apri = true,
): Promise<string> {
  const cartella = path.split("/").slice(0, -1).join("/");
  if (cartella) await p.note.cartella(cartella);
  await p.app.vault.adapter.write(path, html);
  new Notice(avviso, 8000);
  if (apri) p.app.openWithDefaultApp?.(path);
  return path;
}
