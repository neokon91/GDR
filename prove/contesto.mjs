/** @file Sessione di Obsidian e operazioni comuni alle prove dei percorsi. */
import { after, before, test } from "node:test";
import { apri } from "./obsidian.mjs";

/** Sessione di Obsidian condivisa: ogni prova prosegue dal vault lasciato dalla precedente. */
export let o;
before(
  async () => {
    o = await apri();
  },
  { timeout: 300000 },
);
after(() => o?.chiudi());
export const prova = (nome, fn) => test(nome, { timeout: 120000 }, fn);

/** Apre il menu «⋯» più vicino per le azioni secondarie. */
export const daMenu = async (dove, voce) => {
  await dove.locator(".gdr-altre").first().click();
  await o.pagina.locator(".menu-item", { hasText: voce }).first().click();
};
/** Apre una sezione richiusa. */
export const apriSezione = async (titolo) => {
  const b = o.qui(".gdr-ripiega", { hasText: titolo }).first();
  if ((await b.getAttribute("aria-expanded")) === "false") await b.click();
};
/** Seleziona un elemento dal menu «Aggiungi». */
export const aggiungiA = async (voce, dove = "") => {
  await o.qui(`${dove} .gdr-tutto`.trim()).first().click();
  await o.pagina.locator(".prompt-input").fill(voce);
  await o.pagina.locator(".suggestion-item", { hasText: voce }).first().click();
};
