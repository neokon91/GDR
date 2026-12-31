/** @file Completamento automatico dei collegamenti `[[…]]` nei campi. */
import { AbstractInputSuggest } from "obsidian";
import type { RefObject } from "preact";
import { useEffect, useRef } from "preact/hooks";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";

type Casella = HTMLInputElement | HTMLTextAreaElement;
/** Rileva un `[[` aperto prima del cursore e il testo che segue. */
const APERTO = /\[\[([^[\]|]*)$/;

/** Suggerisce le note del mondo dopo `[[`. */
class SuggerisciLink extends AbstractInputSuggest<Nota> {
  constructor(
    private p: Nucleo,
    private casella: Casella,
  ) {
    // La firma di Obsidian prevede solo `input`, ma sono usate proprietà comuni a `textarea`.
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

/**
 * Attiva i suggerimenti su un campo. Restituisce una funzione che indica se sono aperti, nel qual caso Invio seleziona.
 */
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
