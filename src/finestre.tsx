import { FuzzySuggestModal, Modal, SuggestModal } from "obsidian";
import { render } from "preact";
import { useState } from "preact/hooks";
import { cerca, conDadi, type Voce } from "./catalogo";
import type { Nota } from "./indice";
import type Nucleo from "./main";
import { nomeFile } from "./modello";
import { Icona, Md } from "./viste/comuni";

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
const eVoce = (v: Nota | Voce | string): v is Voce => typeof v !== "string" && "raccolta" in v;
export class ScegliNota extends SuggestModal<Nota | Voce | string> {
  constructor(private p: Nucleo, private tipi: Set<string>, private esclusa: string, private fatto: (n: Nota | Voce | string) => void, private catalogo = false) {
    super(p.app); this.setPlaceholder("Cerca una nota, o scrivi un nome nuovo");
  }
  getSuggestions(q: string): (Nota | Voce | string)[] {
    const c = q.trim().toLowerCase();
    const note = this.p.indice.tutte().filter((n) => this.tipi.has(n.tipo) && n.file.path !== this.esclusa && n.nome.toLowerCase().includes(c)).sort((a, b) => a.nome.localeCompare(b.nome)).slice(0, 50);
    const voci = this.catalogo && c ? cerca(this.p.vociDelGioco().filter((v) => this.tipi.has(v.tipo)), q, "", 30) : [];
    return nomeFile(q) && ![...note, ...voci].some((n) => n.nome.toLowerCase() === c) ? [...note, ...voci, nomeFile(q)] : [...note, ...voci];
  }
  renderSuggestion(v: Nota | Voce | string, el: HTMLElement) {
    if (typeof v === "string") el.setText(`Crea «${v}»`);
    else { el.createDiv({ text: v.nome }); el.createEl("small", { text: eVoce(v) ? `${v.riga} · dal catalogo` : this.p.tipo(v.tipo)?.nome ?? v.tipo }); }
  }
  onChooseSuggestion(v: Nota | Voce | string) { this.fatto(v); }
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

/** «Consulta»: il catalogo del gioco, da cercare e da leggere senza uscire dalla nota. */
export class Consulta extends Modal {
  constructor(private p: Nucleo, private voce: Voce | null = null) { super(p.app); }
  onOpen() { this.modalEl.addClass("gdr-consulta"); this.setTitle("Consulta"); render(<Catalogo p={this.p} prima={this.voce} chiudi={() => this.close()} />, this.contentEl); }
  onClose() { render(null, this.contentEl); }
}
function Catalogo({ p, prima, chiudi }: { p: Nucleo; prima: Voce | null; chiudi: () => void }) {
  const [q, setQ] = useState(""), [genere, setGenere] = useState(""), [v, setV] = useState<Voce | null>(prima), voci = p.vociDelGioco();
  if (v) return (
    <div class="gdr">
      <div class="gdr-testa"><div><h2>{v.nome}</h2><p class="gdr-piano">{v.riga || v.genere}</p></div><div class="gdr-riga">
        {p.tipo(v.tipo) && <button onClick={() => { chiudi(); void p.copiaVoce(v); }}><Icona nome="copy-plus" /> Porta nel mondo</button>}
        <button onClick={() => setV(null)}><Icona nome="search" /> Cerca</button></div></div>
      <Md p={p} testo={conDadi(v.testo, p.modulo?.dado)} path="" classe="gdr-voce-testo" />
      <p class="gdr-piano">{v.raccolta.nome}{v.raccolta.licenza && `, ${v.raccolta.licenza}`}</p>
    </div>);
  if (!voci.length) return <p class="gdr-piano">Nessun contenuto per questo gioco. Si aggiungono dalle impostazioni di GDR Nucleo, «Contenuti».</p>;
  const trovate = q || genere ? cerca(voci, q, genere) : [];
  return (
    <div class="gdr">
      <input type="search" aria-label="Cerca nel catalogo" placeholder="Un mostro, un incantesimo, una condizione" value={q} autoFocus onInput={(e) => setQ(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === "Enter" && trovate[0]) setV(trovate[0]); }} />
      <div class="gdr-riga">{[...new Set(voci.map((x) => x.genere))].map((g) => <button key={g} class="gdr-piccolo" aria-pressed={genere === g} onClick={() => setGenere(genere === g ? "" : g)}>{g}</button>)}</div>
      <div class="gdr-risultati">{trovate.map((x) => <button key={x.id} onClick={() => setV(x)}><b>{x.nome}</b> <small>{x.riga || x.genere}</small></button>)}</div>
      {(q || genere) && !trovate.length && <p class="gdr-piano">Niente con questo nome.</p>}
    </div>);
}
