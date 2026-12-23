import { FuzzySuggestModal, Modal, SuggestModal } from "obsidian";
import { render } from "preact";
import { useState } from "preact/hooks";
import type { Nota } from "./indice";
import type Nucleo from "./main";
import { nomeFile } from "./modello";
import { Icona } from "./viste/comuni";

/** «Crea»: un nome e un tipo, nient'altro. */
export class FinestraCrea extends Modal {
  constructor(private p: Nucleo, private nome = "") { super(p.app); }
  onOpen() { this.setTitle("Crea una nota"); render(<Crea p={this.p} nome={this.nome} chiudi={() => this.close()} />, this.contentEl); }
  onClose() { render(null, this.contentEl); }
}
function Crea({ p, nome, chiudi }: { p: Nucleo; nome: string; chiudi: () => void }) {
  const [n, setN] = useState(nome), valido = nomeFile(n) !== "";
  return (
    <div class="gdr gdr-crea">
      <input type="text" aria-label="Nome" placeholder="Come si chiama?" value={n} autoFocus onInput={(e) => setN(e.currentTarget.value)} />
      <div class="gdr-griglia">
        {p.modello.tipi.filter((t) => t.id !== "sessione").map((t) => (
          <button key={t.id} class="gdr-tipo" disabled={!valido} onClick={() => { chiudi(); void p.creaEApri(t.id, n); }}><Icona nome={t.icona} /> {t.nome}</button>
        ))}
      </div>
    </div>
  );
}

/** Sceglie una nota del mondo; un nome nuovo si può creare da qui. */
export class ScegliNota extends SuggestModal<Nota | string> {
  constructor(private p: Nucleo, private tipi: Set<string>, private esclusa: string, private fatto: (n: Nota | string) => void) {
    super(p.app); this.setPlaceholder("Cerca una nota, o scrivi un nome nuovo");
  }
  getSuggestions(q: string): (Nota | string)[] {
    const c = q.trim().toLowerCase();
    const note = this.p.indice.tutte().filter((n) => this.tipi.has(n.tipo) && n.file.path !== this.esclusa && n.nome.toLowerCase().includes(c)).sort((a, b) => a.nome.localeCompare(b.nome)).slice(0, 50);
    return nomeFile(q) && !note.some((n) => n.nome.toLowerCase() === c) ? [...note, nomeFile(q)] : note;
  }
  renderSuggestion(v: Nota | string, el: HTMLElement) {
    if (typeof v === "string") el.setText(`Crea «${v}»`);
    else { el.createDiv({ text: v.nome }); el.createEl("small", { text: this.p.tipo(v.tipo)?.nome ?? v.tipo }); }
  }
  onChooseSuggestion(v: Nota | string) { this.fatto(v); }
}

/** Una domanda con una sola conferma. */
export class Conferma extends Modal {
  constructor(p: Nucleo, private titolo: string, private righe: string[], private si: string, private fatto: () => void) { super(p.app); }
  onOpen() {
    this.setTitle(this.titolo);
    for (const r of this.righe) this.contentEl.createEl("p", { text: r });
    const riga = this.contentEl.createDiv({ cls: "modal-button-container" });
    riga.createEl("button", { text: this.si, cls: "mod-cta" }).onclick = () => { this.close(); this.fatto(); };
    riga.createEl("button", { text: "Annulla" }).onclick = () => this.close();
  }
}

export class Scegli<T> extends FuzzySuggestModal<T> {
  constructor(p: Nucleo, private voci: T[], private dice: (v: T) => string, private fatto: (v: T) => void, titolo: string) { super(p.app); this.setPlaceholder(titolo); }
  getItems() { return this.voci; }
  getItemText(v: T) { return this.dice(v); }
  onChooseItem(v: T) { this.fatto(v); }
}
