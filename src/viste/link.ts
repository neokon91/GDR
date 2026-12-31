/** @file Completamento automatico dei collegamenti `[[…]]` nei campi. */
import { AbstractInputSuggest } from "obsidian";
import type { RefObject } from "preact";
import { useEffect, useRef } from "preact/hooks";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";

type Casella = HTMLInputElement | HTMLTextAreaElement;
/** Un `[[` lasciato aperto prima del cursore, e quello che c'è scritto dopo. */
const APERTO = /\[\[([^[\]|]*)$/;

/** Dopo `[[` propone le note del mondo, come fa Obsidian nel testo. */
class SuggerisciLink extends AbstractInputSuggest<Nota> {
  constructor(
    private p: Nucleo,
    private casella: Casella,
  ) {
    // Obsidian qui nomina solo `input`, ma di una casella usa solo quello che ha anche `textarea`.
    super(p.app, casella as HTMLInputElement);
    this.limit = 12;
  }
  get aperto() {
    return (this as unknown as { isOpen?: boolean }).isOpen === true;
  }
  private get prima() {
    return this.casella.value.slice(0, this.casella.selectionStart ?? 0);
  }
  protected getSuggestions() {
    const m = APERTO.exec(this.prima);
    return m ? this.p.indice.cerca(m[1]!).slice(0, 12) : [];
  }
  renderSuggestion(n: Nota, el: HTMLElement) {
    el.createDiv({ text: n.nome });
    el.createEl("small", { text: this.p.config.tipo(n.tipo)?.nome ?? n.tipo });
  }
  selectSuggestion(n: Nota) {
    const { casella } = this;
    const inizio = this.prima.replace(APERTO, `[[${n.nome}]]`);
    const dopo = casella.value.slice(casella.selectionStart ?? 0).replace(/^\]\]/, "");
    casella.value = inizio + dopo;
    casella.setSelectionRange(inizio.length, inizio.length);
    casella.dispatchEvent(new Event("input", { bubbles: true }));
    this.close();
  }
}

/** Accende i suggerimenti su una casella. Torna se in questo momento sono aperti: allora Invio sceglie, non salva. */
export function useLink(p: Nucleo, r: RefObject<Casella>): () => boolean {
  const s = useRef<SuggerisciLink | null>(null);
  useEffect(() => {
    if (!r.current) return;
    const suo = new SuggerisciLink(p, r.current);
    s.current = suo;
    return () => suo.close();
  }, []);
  return () => s.current?.aperto ?? false;
}
