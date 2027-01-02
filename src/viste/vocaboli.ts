/** @file Evidenziazione dei vocaboli delle lingue del mondo nell'editor e in lettura. */
import { RangeSetBuilder } from "@codemirror/state";
import { Decoration, ViewPlugin, type DecorationSet, type EditorView, type ViewUpdate } from "@codemirror/view";
import { Notice, Platform } from "obsidian";
import { lista, testo } from "../cuore/valori";
import { trova, vocabolario, type Vocabolario } from "../cuore/vocabolario";
import type Nucleo from "../main";

const CLASSE = "gdr-vocabolo";
/** Elementi esclusi: titoli, collegamenti e codice. */
const FUORI = "a, code, pre, h1, h2, h3, h4, h5, h6, button, .gdr";

export class Vocaboli {
  private scritte = "";
  private ora: Vocabolario = new Map();
  constructor(private p: Nucleo) {}

  /** Mantiene lo stesso oggetto finché le lingue non cambiano, per evitare aggiornamenti superflui. */
  get tutte(): Vocabolario {
    const lingue = this.p.config.tipo("lingua")
        ? this.p.indice.diTipo("lingua").map((n) => ({ nome: n.nome, parole: lista(n.fm.vocaboli).map(testo) }))
        : [],
      chiave = JSON.stringify(lingue);
    if (chiave !== this.scritte) {
      this.scritte = chiave;
      this.ora = vocabolario(lingue);
    }
    return this.ora;
  }
  /** Modalità di lettura. */
  segna(el: HTMLElement) {
    const v = this.tutte;
    if (!v.size) return;
    const giro = el.doc.createTreeWalker(el, NodeFilter.SHOW_TEXT),
      nodi: Text[] = [];
    while (giro.nextNode()) nodi.push(giro.currentNode as Text);
    for (const n of nodi) {
      const t = n.data,
        qui = n.parentElement?.closest(FUORI) ? [] : trova(t, v);
      if (!qui.length) continue;
      const f = createFragment();
      let i = 0;
      for (const { da, a, senso } of qui) {
        f.append(t.slice(i, da));
        f.createSpan({ cls: CLASSE, text: t.slice(da, a), attr: { "aria-label": senso } });
        i = a;
      }
      f.append(t.slice(i));
      n.replaceWith(f);
    }
  }
  /** Modalità di modifica, limitata alle righe visibili. */
  editor() {
    const disegna = (vista: EditorView): DecorationSet => {
      const b = new RangeSetBuilder<Decoration>(),
        v = this.tutte;
      if (!v.size) return b.finish();
      let blocco = false;
      const { doc } = vista.state,
        prima = doc.lineAt(vista.visibleRanges[0]?.from ?? 0).number;
      // Verifica se l'area visibile inizia all'interno di un blocco.
      for (let i = 1; i < prima; i++) if (/^\s*(`{3,}|~{3,}|---\s*$)/.test(doc.line(i).text)) blocco = !blocco;
      const fine = doc.lineAt(vista.visibleRanges.at(-1)?.to ?? 0).number;
      for (let i = prima; i <= fine; i++) {
        const riga = doc.line(i);
        if (/^\s*(`{3,}|~{3,}|---\s*$)/.test(riga.text)) {
          blocco = !blocco;
          continue;
        }
        if (blocco || /^#{1,6}\s/.test(riga.text)) continue;
        // Collegamenti e codice sono sostituiti da spazi, per conservare le posizioni.
        const nuda = riga.text.replace(/\[\[[^\]]*\]\]|\[[^\]]*\]\([^)]*\)|`[^`]*`/g, (x) => " ".repeat(x.length));
        for (const { da, a, senso } of trova(nuda, v))
          b.add(riga.from + da, riga.from + a, Decoration.mark({ class: CLASSE, attributes: { "aria-label": senso } }));
      }
      return b.finish();
    };
    const tutte = () => this.tutte;
    return ViewPlugin.fromClass(
      class {
        decorations: DecorationSet;
        private con = tutte();
        constructor(vista: EditorView) {
          this.decorations = disegna(vista);
        }
        update(u: ViewUpdate) {
          const ora = tutte();
          if (!u.docChanged && !u.viewportChanged && ora === this.con) return;
          this.con = ora;
          this.decorations = disegna(u.view);
        }
      },
      { decorations: (x) => x.decorations },
    );
  }
  /** Sui dispositivi touch il significato è mostrato al tocco. */
  tocco = (e: MouseEvent) => {
    const el = Platform.isMobile && (e.target as HTMLElement).closest?.(`.${CLASSE}`);
    if (el) new Notice(`${el.textContent}: ${el.getAttribute("aria-label")}`);
  };
}
