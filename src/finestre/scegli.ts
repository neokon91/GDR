/** @file Finestre di selezione con ricerca: valori, azioni e note. */
import { FuzzySuggestModal, setIcon, SuggestModal, type App, type FuzzyMatch } from "obsidian";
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

/** `spicca`: è il momento giusto per proporla, senza che la si debba cercare. */
export type Azione = { titolo: string; sotto: string; fai: () => void; icona?: string; spicca?: boolean };
/** Che cosa aggiungere a una nota: si cerca per nome, e sotto c'è scritto di che si tratta. */
export class ScegliAzione extends FuzzySuggestModal<Azione> {
  constructor(
    app: App,
    private azioni: Azione[],
    domanda = "Cerca un campo",
  ) {
    super(app);
    this.setPlaceholder(domanda);
  }
  getItems() {
    return this.azioni;
  }
  getItemText(a: Azione) {
    return a.titolo;
  }
  renderSuggestion(m: FuzzyMatch<Azione>, el: HTMLElement) {
    const { icona, sotto } = m.item;
    if (icona) {
      el.addClass("gdr-scelta-con-icona");
      setIcon(el.createSpan(), icona);
    }
    const testo = el.createDiv();
    super.renderSuggestion(m, testo.createDiv());
    if (sotto) testo.createEl("small", { text: sotto });
  }
  onChooseItem(a: Azione) {
    a.fai();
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
    this.setPlaceholder("Cerca o crea una nota");
  }
  getSuggestions(q: string): (Nota | Voce | string)[] {
    const c = q.trim().toLowerCase();
    const note = this.p.indice
      .cerca(q, this.tipi)
      .filter((n) => n.file.path !== this.esclusa)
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
