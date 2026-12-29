// I DETTAGLI DELLE SCENE: si scrivono nella nota della loro avventura, si leggono mentre si gioca.
import { nomeDaFrase } from "../cuore/avventure";
import { bloccoSano } from "../cuore/blocchi";
import { chiCe, conScene, dettagli, riscritte, type CampoScena, type Dettaglio } from "../cuore/scene";
import { inScaletta, senzaIndizi, senzaNota, stessaScena } from "../cuore/trama";
import { leggiRighe } from "../cuore/meccaniche";
import { senzaLink } from "../cuore/modello";
import { voci, type VoceSessione } from "../cuore/sessione";
import { lista, testo, type Dati } from "../cuore/valori";
import type { TFile } from "obsidian";
import type Nucleo from "../main";
import type { Nota } from "./indice";

/** Millisecondi senza scrivere prima di confrontare: Obsidian salva anche a metà di una parola. */
const FERMO = 3000;

export class Scene {
  constructor(private p: Nucleo) {}
  private lette = new Map<string, string[]>();
  private attese = new Map<string, number>();

  private elenco(f: TFile): string[] | null {
    const fm = this.p.app.metadataCache.getFileCache(f)?.frontmatter;
    return fm && ["avventura", "missione"].includes(testo(fm.tipo)) ? leggiRighe(fm.scene).map((r) => r.testo) : null;
  }
  /** Da qui in poi si sa com'erano le scene di ogni nota. */
  ricorda() {
    for (const f of this.p.app.vault.getMarkdownFiles()) {
      const ora = this.elenco(f);
      if (ora) this.lette.set(f.path, ora);
    }
  }
  /** Una scena riscritta a mano nella nota vale come riscritta dalla scheda. Si aspetta che chi scrive abbia finito. */
  segui(f: TFile) {
    if (!this.elenco(f)) return;
    window.clearTimeout(this.attese.get(f.path));
    this.attese.set(
      f.path,
      window.setTimeout(() => void this.confronta(f), FERMO),
    );
  }
  private async confronta(f: TFile) {
    this.attese.delete(f.path);
    const ora = this.elenco(f);
    if (!ora || this.p.app.vault.getAbstractFileByPath(f.path) !== f) return;
    const prima = this.lette.get(f.path) ?? [];
    this.lette.set(f.path, ora);
    for (const [a, b] of riscritte(prima, ora)) await this.rinomina(f, a, b);
  }
  rinominata(f: TFile, prima: string) {
    const x = this.lette.get(prima);
    if (x) this.lette.set(f.path, x);
    this.lette.delete(prima);
  }
  ferma() {
    for (const t of this.attese.values()) window.clearTimeout(t);
  }

  async di(n: Nota): Promise<Dettaglio[]> {
    return dettagli(bloccoSano(await this.p.app.vault.cachedRead(n.file), "scene"));
  }
  /** Scrive un campo; vuoto, lo toglie, e una scena senza più niente sparisce dal blocco. */
  async scrivi(f: TFile, scena: string, campo: CampoScena | "scontro", valore: string) {
    if (valore) await this.p.note.cambiaTesto(f.path, conScene);
    const nuda = senzaNota(senzaIndizi(scena)).trim();
    await this.p.note.cambiaBlocco(f.path, "scene", (d) => {
      const tutte = lista(d.getIn(["scene"]) ? (d.toJS() as { scene: unknown }).scene : []) as Record<
          string,
          unknown
        >[],
        i = tutte.findIndex((x) => stessaScena(String(x.scena ?? ""), scena));
      if (i < 0) {
        if (!valore) return;
        const nuova = { scena: nuda, [campo]: valore };
        if (tutte.length) d.addIn(["scene"], d.createNode(nuova));
        else d.set("scene", d.createNode([nuova]));
      } else if (valore) d.setIn(["scene", i, campo], valore);
      else {
        d.deleteIn(["scene", i, campo]);
        if (Object.keys(tutte[i]!).every((k) => k === "scena" || k === campo)) d.deleteIn(["scene", i]);
      }
    });
  }
  /** La scena ha cambiato testo: la seguono i suoi dettagli, e le sessioni che devono ancora giocarla. */
  async rinomina(f: TFile, prima: string, dopo: string) {
    if (stessaScena(prima, dopo)) return;
    if (dopo) await this.nelleSessioni(f.basename, prima, dopo);
    await this.p.note.cambiaBlocco(f.path, "scene", (d) => {
      const i = dettagli(d.toJS() as Record<string, unknown>).find((x) => stessaScena(x.scena, prima))?.i;
      if (i === undefined) return;
      if (dopo) d.setIn(["scene", i, "scena"], senzaNota(senzaIndizi(dopo)).trim());
      else d.deleteIn(["scene", i]);
    });
  }
  /** Una scena si riconosce dal testo: quella in scaletta cambia insieme, o non saprebbe più da dove viene. */
  private async nelleSessioni(da: string, prima: string, dopo: string) {
    const { app, indice, note } = this.p,
      vecchia = inScaletta(da, prima),
      aperta = (v: VoceSessione) => !v.si && stessaScena(v.testo, vecchia);
    for (const s of indice.alTavolo("sessione")) {
      const scene = (d: unknown) => voci((d as Dati).scene, "fatta").filter(aperta);
      if (!scene(bloccoSano(await app.vault.cachedRead(s.file), "sessione")).length) continue;
      await note.cambiaBlocco(s.file.path, "sessione", (d) => {
        for (const v of scene(d.toJS()))
          d.setIn(["scene", v.i], d.createNode({ testo: inScaletta(da, senzaIndizi(dopo)), fatta: false }));
      });
    }
  }
  /** La nota da cui viene una scena della scaletta, e il testo che ha lì. */
  origine(scaletta: string): { nota: Nota; scena: string } | null {
    const { indice } = this.p;
    for (const nota of [...indice.alTavolo("avventura"), ...indice.alTavolo("missione")])
      for (const r of leggiRighe(nota.fm.scene))
        if (stessaScena(inScaletta(nota.nome, r.testo), scaletta)) return { nota, scena: r.testo };
    return null;
  }
  /** Gli avversari della scena diventano uno scontro, pronto per Atlas. Se si sta giocando, sta fra le note della sessione. */
  async scontro(f: TFile, d: Dettaglio, sessione: Nota | null) {
    const { note, indice, scontri, annulla } = this.p;
    const base = nomeDaFrase(senzaLink(d.scena)) || "Scontro",
      usati = new Set(indice.tutte().map((n) => n.nome.toLowerCase()));
    let nome = base;
    for (let n = 2; usati.has(nome.toLowerCase()); n++) nome = `${base} ${n}`;
    let nato: TFile | null = null;
    await annulla.insieme(async () => {
      nato = await note.crea("scontro", nome);
      if (!nato) return;
      // Finché l'indice non la conosce, chi partecipa non si può collegare.
      for (let i = 0; i < 20 && !indice.nota(nato.path); i++) await new Promise((ok) => window.setTimeout(ok, 100));
      for (const x of chiCe(d.avversari)) await scontri.schieraScritto(nato.path, x);
      await this.scrivi(f, d.scena, "scontro", note.link(nato, f.path));
      if (sessione)
        await note.cambiaFm(sessione.file, (fm) => {
          fm.in_gioco = [...lista(fm.in_gioco), note.link(nato!, sessione.file.path)];
        });
    });
    if (nato) await note.apri(nato);
  }
}
