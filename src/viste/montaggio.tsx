/** @file Collegamento dei componenti Preact al ciclo di vita dei blocchi di Obsidian. */
import { MarkdownRenderChild, type MarkdownPostProcessorContext } from "obsidian";
import { render, type ComponentChild } from "preact";
import type Nucleo from "../main";
import { Vista } from "./comuni";
import { Riparo } from "./riparo";

/** Monta un componente in un blocco e lo smonta alla rimozione. */
export function monta(
  p: Nucleo,
  cosa: (path: string) => ComponentChild,
  el: HTMLElement,
  ctx: MarkdownPostProcessorContext,
) {
  const figlio = new MarkdownRenderChild(el);
  figlio.register(() => render(null, el));
  // Ctrl+Z annulla le modifiche della scheda, tranne che nei campi di testo.
  figlio.registerDomEvent(el, "keydown", (e) => {
    if (e.key.toLowerCase() !== "z" || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
    const dove = e.target as HTMLElement;
    if (dove.matches("textarea, input:not([type='checkbox'], [type='radio'])")) return;
    e.preventDefault();
    e.stopPropagation();
    void p.annulla.ultima();
  });
  const disegna = (path: string) =>
    render(
      <Vista.Provider value={el}>
        <Riparo key={path}>{cosa(path)}</Riparo>
      </Vista.Provider>,
      el,
    );
  // Aggiorna il percorso alla ridenominazione, perché Obsidian non ricrea i blocchi.
  let path = ctx.sourcePath;
  figlio.registerEvent(
    p.app.vault.on("rename", (f, prima) => {
      if (prima === path) disegna((path = f.path));
    }),
  );
  ctx.addChild(figlio);
  disegna(path);
}
