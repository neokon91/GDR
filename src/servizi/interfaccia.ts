/**
 * @file Modalità app: menu del mondo nella barra laterale e riduzione dell'interfaccia di Obsidian. Nessuna funzione
 * viene disattivata.
 */
import { Platform, type WorkspaceLeaf } from "obsidian";
import { conTema } from "../cuore/temi";
import type Nucleo from "../main";

export const VISTA_NAVIGA = "gdr-naviga";
const CLASSE = "gdr-app";
/** Valori dell'impostazione corrispondente di Obsidian. */
export const LUCI = [
  { id: "system", nome: "Come il sistema" },
  { id: "moonstone", nome: "Chiaro" },
  { id: "obsidian", nome: "Scuro" },
];

/** Identificatore della vista Home in Obsidian. */
export const VISTA_HOME = "gdr-home";

export class Interfaccia {
  constructor(private p: Nucleo) {}
  get accesa() {
    // Senza un mondo il menu non è disponibile.
    return this.p.dati.app && !!this.p.dati.mondo;
  }
  /** Documento della finestra principale, anche quando è attiva una finestra separata. */
  get documento(): Document {
    return this.p.app.workspace.containerEl.ownerDocument;
  }
  private get foglie() {
    return this.p.app.workspace.getLeavesOfType(VISTA_NAVIGA);
  }
  /** Applica l'impostazione all'interfaccia. */
  async applica() {
    const { workspace } = this.p.app;
    this.documento.body.toggleClass(CLASSE, this.accesa);
    if (!this.accesa) {
      const aperta = this.foglie.length > 0;
      workspace.detachLeavesOfType(VISTA_NAVIGA);
      const file = workspace.getLeavesOfType("file-explorer")[0];
      if (aperta && file) await workspace.revealLeaf(file);
      return;
    }
    const foglia: WorkspaceLeaf | null = this.foglie[0] ?? workspace.getLeftLeaf(false);
    if (!foglia) return;
    if (foglia.view.getViewType() !== VISTA_NAVIGA) await foglia.setViewState({ type: VISTA_NAVIGA, active: true });
    // Sui dispositivi mobili la barra laterale resta chiusa, perché copre lo schermo.
    await workspace.revealLeaf(foglia);
    if (Platform.isMobile) workspace.leftSplit.collapse();
  }
  /** Dopo il riavvio le schede in secondo piano restano prive di titolo fino al caricamento. */
  async risveglia(viste: string[]) {
    for (const v of viste) for (const l of this.p.app.workspace.getLeavesOfType(v)) await l.loadIfDeferred();
  }
  /** Vuoto se la versione di Obsidian non consente la modifica. */
  get luce(): string {
    const { app } = this.p;
    return app.changeTheme ? (app.getTheme?.() ?? "") : "";
  }
  illumina(id: string) {
    this.p.app.changeTheme?.(id);
  }
  /** Il tema è applicato a tutte le finestre, comprese quelle separate. */
  colora(corpo: HTMLElement) {
    corpo.className = conTema([...corpo.classList], this.p.dati.tema).join(" ");
  }
  private coloraTutte() {
    this.colora(this.documento.body);
    this.p.app.workspace.iterateAllLeaves((l) => this.colora(l.view.containerEl.ownerDocument.body));
    // Notifica il cambio di colori ai plugin con rendering proprio, come Atlas.
    this.p.app.workspace.trigger("css-change");
  }
  async cambiaTema(id: string) {
    this.p.dati.tema = id;
    this.coloraTutte();
    await this.p.salva();
  }
  async cambia(si: boolean) {
    this.p.dati.app = si;
    await this.p.salva();
    await this.applica();
  }
  /** Mostra la Home al posto della scheda vuota di Obsidian. */
  maiVuota() {
    if (!this.accesa) return;
    const { workspace } = this.p.app;
    let vuote = 0,
      altre = 0;
    workspace.iterateRootLeaves((l) => void (l.view.getViewType() === "empty" ? vuote++ : altre++));
    if (vuote && !altre) void this.p.apriHome();
  }
  /** Sui dispositivi mobili chiude il menu dopo la selezione. */
  richiudi() {
    if (Platform.isMobile) this.p.app.workspace.leftSplit.collapse();
  }
  impostazioni() {
    const { setting } = this.p.app;
    setting?.open();
    setting?.openTabById(this.p.manifest.id);
  }
  ferma() {
    this.documento.body.removeClass(CLASSE);
    this.p.dati.tema = "";
    this.coloraTutte();
  }
}
