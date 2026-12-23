import { FuzzySuggestModal, SuggestModal, type App } from "obsidian";
import { cerca, type Voce } from "../cuore/catalogo";
import { nomeFile } from "../cuore/modello";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";

/** Sceglie una voce da un elenco. */
export class Scegli<T> extends FuzzySuggestModal<T> {
  constructor(
    app: App,
    private voci: T[],
    private dice: (v: T) => string,
    private fatto: (v: T) => void,
    titolo: string,
  ) {
    super(app);
    this.setPlaceholder(titolo);
  }
  getItems() {
    return this.voci;
  }
  getItemText(v: T) {
    return this.dice(v);
  }
  onChooseItem(v: T) {
    this.fatto(v);
  }
}

export const eVoce = (v: Nota | Voce | string): v is Voce => typeof v !== "string" && "raccolta" in v;

/** Sceglie una nota del mondo; un nome nuovo si può creare da qui. */
export class ScegliNota extends SuggestModal<Nota | Voce | string> {
  constructor(
    private p: Nucleo,
    private tipi: Set<string>,
    private esclusa: string,
    private fatto: (n: Nota | Voce | string) => void,
    private catalogo = false,
  ) {
    super(p.app);
    this.setPlaceholder("Cerca una nota, o scrivi un nome nuovo");
  }
  getSuggestions(q: string): (Nota | Voce | string)[] {
    const c = q.trim().toLowerCase();
    const note = this.p.indice
      .tutte()
      .filter((n) => this.tipi.has(n.tipo) && n.file.path !== this.esclusa && n.nome.toLowerCase().includes(c))
      .sort((a, b) => a.nome.localeCompare(b.nome))
      .slice(0, 50);
    const voci =
      this.catalogo && c
        ? cerca(
            this.p.contenuti.voci().filter((v) => this.tipi.has(v.tipo)),
            q,
            "",
            30,
          )
        : [];
    return nomeFile(q) && ![...note, ...voci].some((n) => n.nome.toLowerCase() === c)
      ? [...note, ...voci, nomeFile(q)]
      : [...note, ...voci];
  }
  renderSuggestion(v: Nota | Voce | string, el: HTMLElement) {
    if (typeof v === "string") el.setText(`Crea «${v}»`);
    else {
      el.createDiv({ text: v.nome });
      el.createEl("small", {
        text: eVoce(v) ? `${v.riga} · dal catalogo` : (this.p.config.tipo(v.tipo)?.nome ?? v.tipo),
      });
    }
  }
  onChooseSuggestion(v: Nota | Voce | string) {
    this.fatto(v);
  }
}
