// INTERFACCIA: «Modalità app». La barra laterale diventa il menu del mondo e gli strumenti di Obsidian che qui non servono
// si nascondono. Non si disattiva né si sposta niente: si torna indietro da un interruttore, e i comandi restano tutti.
import { Platform, type WorkspaceLeaf } from "obsidian";
import type Nucleo from "../main";

export const VISTA_NAVIGA = "gdr-naviga";
const CLASSE = "gdr-app";

export class Interfaccia {
  constructor(private p: Nucleo) {}
  get accesa() {
    // Prima che ci sia un mondo non c'è un menu da mostrare.
    return this.p.dati.app && !!this.p.dati.mondo;
  }
  private get foglie() {
    return this.p.app.workspace.getLeavesOfType(VISTA_NAVIGA);
  }
  /** Mette lo schermo come dice l'impostazione. */
  async applica() {
    const { workspace } = this.p.app;
    activeDocument.body.toggleClass(CLASSE, this.accesa);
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
    // Sul telefono la barra copre lo schermo: si prepara, e la apre chi la vuole.
    await workspace.revealLeaf(foglia);
    if (Platform.isMobile) workspace.leftSplit.collapse();
  }
  /** Riaprendo Obsidian le nostre schede in secondo piano restano senza nome finché non si guardano. */
  async risveglia(viste: string[]) {
    for (const v of viste) for (const l of this.p.app.workspace.getLeavesOfType(v)) await l.loadIfDeferred();
  }
  async cambia(si: boolean) {
    this.p.dati.app = si;
    await this.p.salva();
    await this.applica();
  }
  /** Chiusa l'ultima scheda Obsidian mostra la sua pagina vuota: qui si torna alla Home. */
  maiVuota() {
    if (!this.accesa) return;
    const { workspace } = this.p.app;
    let vuote = 0,
      altre = 0;
    workspace.iterateRootLeaves((l) => void (l.view.getViewType() === "empty" ? vuote++ : altre++));
    if (vuote && !altre) void this.p.apriHome();
  }
  /** Dopo una scelta dal menu, sul telefono si vede quello che si è scelto. */
  richiudi() {
    if (Platform.isMobile) this.p.app.workspace.leftSplit.collapse();
  }
  impostazioni() {
    const { setting } = this.p.app as unknown as { setting: { open(): void; openTabById(id: string): void } };
    setting.open();
    setting.openTabById(this.p.manifest.id);
  }
  ferma() {
    activeDocument.body.removeClass(CLASSE);
  }
}
