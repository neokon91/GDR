// LO SCHERMO DEI GIOCATORI: una finestra a parte, con quello che scegli di far vedere. Come nel sito, il nome e il testo escono
// solo da una nota pubblicata; di un'altra si vede l'immagine e basta.
import { Notice, Platform } from "obsidian";
import { carta as disegnaCarta } from "../cuore/carta";
import { destinazione, eImmagine, leggibile, pubblico } from "../cuore/modello";
import { testo } from "../cuore/valori";
import { leggiOrologio, type Orologio } from "../cuore/tempo";
import type { Rovescia } from "../cuore/conto-alla-rovescia";
import type Nucleo from "../main";
import type { Nota } from "./indice";

export const VISTA_PLATEA = "gdr-platea";
export type Cosa = "nota" | "mappa" | "documento" | "esagoni" | "bacheca";
export type Vetrina = {
  nome: string;
  sotto: string;
  frase: string;
  testo: string;
  immagine: string;
  carta: string;
  foglio: string;
};

const APERTE = ["regione", "insediamento", "quartiere"];
const svelata = (n: Nota) => n.fm.svelata === true;

export class Platea {
  /** Che cosa hanno davanti adesso. */
  private ora: { path: string; cosa: Cosa } | null = null;
  /** Gli orologi, per nota, e i conti alla rovescia che si vedono accanto. */
  private accanto = new Set<string>();
  constructor(private p: Nucleo) {}

  private foglie = () => this.p.app.workspace.getLeavesOfType(VISTA_PLATEA);
  get aperta(): boolean {
    return this.foglie().length > 0;
  }
  async apri() {
    const { workspace } = this.p.app,
      gia = this.foglie()[0];
    // Dove non ci sono altre finestre, su telefono e tablet, è una scheda: si gira lo schermo verso di loro.
    if (!Platform.isDesktopApp) {
      const l = gia ?? workspace.getLeaf("tab");
      if (!gia) await l.setViewState({ type: VISTA_PLATEA });
      await workspace.revealLeaf(l);
      return;
    }
    if (gia) return void (await workspace.revealLeaf(gia));
    const prima = workspace.getMostRecentLeaf();
    await workspace
      .openPopoutLeaf({ size: { width: 1100, height: 720 } })
      .setViewState({ type: VISTA_PLATEA, active: false });
    // Chi conduce resta dov'era: il prossimo link non deve aprirsi davanti ai giocatori.
    if (prima) workspace.setActiveLeaf(prima, { focus: true });
    this.p.avvisa();
  }
  chiudi() {
    for (const l of this.foglie()) l.detach();
    this.p.avvisa();
  }

  private file(n: Nota, cosa: Cosa) {
    if (cosa === "mappa" && this.p.esagoni.eIntera(n)) return null;
    const dove = cosa === "mappa" ? n.fm.mappa : destinazione(n.fm.immagine) || destinazione(n.fm.image),
      f = this.p.note.risolvi(dove, n.file.path);
    // Di una terra o di una città si fa vedere tutto; una stanza alla volta la scopre Atlas, con la sua nebbia.
    const aperta = n.tipo === "mondo" || APERTE.includes(testo(n.fm.genere));
    if (cosa === "mappa" && f?.extension === "atlasmap") return aperta ? this.p.atlas.sfondoDi(f) : null;
    return f && eImmagine(f.path) ? f : null;
  }
  /** La mappa di una nota, com'è da far vedere: senza segnaposti. */
  mappa = (n: Nota) => this.file(n, "mappa");
  /** Lo stesso, per chi può aspettare: appena aperto Obsidian la scena non è ancora stata letta. */
  async mappaLetta(n: Nota) {
    const f = this.p.note.risolvi(n.fm.mappa, n.file.path);
    if (f?.extension === "atlasmap") await this.p.atlas.leggiSfondo(f);
    return this.mappa(n);
  }
  /** Se c'è qualcosa da far vedere: un'immagine, o una nota pubblicata. */
  puo = (n: Nota, cosa: Cosa = "nota"): boolean =>
    cosa === "esagoni" ? this.p.esagoni.ha(n) : !!this.file(n, cosa) || (cosa === "nota" && svelata(n));
  soloImmagine = (n: Nota): boolean => !svelata(n);
  mostrata = (n: Nota, cosa: Cosa = "nota"): boolean =>
    this.aperta && this.ora?.path === n.file.path && this.ora.cosa === cosa;
  async mostra(n: Nota, cosa: Cosa = "nota") {
    this.ora = { path: n.file.path, cosa };
    if (!this.aperta) await this.apri();
    else if (!Platform.isDesktopApp) await this.apri();
    else
      new Notice(
        cosa === "esagoni"
          ? "I giocatori vedono gli esagoni che hanno esplorato."
          : cosa === "documento" || svelata(n)
            ? `I giocatori vedono «${n.nome}».`
            : "I giocatori vedono solo l'immagine.",
      );
    this.p.avvisa();
  }
  get bacheca(): boolean {
    return this.ora?.cosa === "bacheca";
  }
  async mostraBacheca() {
    this.ora = { path: "", cosa: "bacheca" };
    if (!this.aperta || !Platform.isDesktopApp) await this.apri();
    this.p.avvisa();
  }
  togli() {
    this.ora = null;
    this.p.avvisa();
  }
  rinominata(prima: string, dopo: string) {
    if (this.ora?.path === prima) this.ora.path = dopo;
    if (this.accanto.delete(prima)) this.accanto.add(dopo);
  }

  /** La nota che hanno davanti, com'è adesso. */
  get nota(): { nota: Nota; cosa: Cosa } | null {
    const nota = this.ora && this.p.indice.nota(this.ora.path);
    return nota ? { nota, cosa: this.ora!.cosa } : null;
  }
  async vetrina(): Promise<Vetrina | null> {
    const vuota = { nome: "", sotto: "", frase: "", testo: "", immagine: "", carta: "", foglio: "" };
    if (this.bacheca) return { ...vuota, nome: "Bacheca delle missioni", testo: this.p.bacheca.inTesto() };
    const { nota: n, cosa } = this.nota ?? {};
    if (!n || !cosa) return null;
    // Di un documento esce il foglio, anche se la nota non è pubblicata: è scritto apposta per loro.
    if (cosa === "documento") {
      const foglio = await this.p.documenti.foglio(n);
      return foglio ? { ...vuota, foglio } : null;
    }
    if (cosa === "esagoni") {
      const carta = await this.p.esagoni.perIGiocatori(n);
      return carta ? { ...vuota, carta } : null;
    }
    const f = this.file(n, cosa),
      immagine = f ? this.p.app.vault.getResourcePath(f) : "";
    // Sulla mappa ci sono solo i luoghi che hanno già scoperto, la strada fatta e dove sono.
    const viva = f && cosa === "mappa" && (await this.p.carte.fai(n, f, immagine, (x) => svelata(x) && !x.altrui)),
      carta = viva ? disegnaCarta(viva) : "";
    if (!svelata(n)) return immagine ? { ...vuota, immagine, carta } : null;
    const campo = (k: string) => {
      const c = this.p.config.tipo(n.tipo)?.campi.find((x) => x.chiave === k);
      return c && pubblico(n.tipo, c) ? leggibile(c, n.fm[k]) : "";
    };
    // Una mappa vuole tutto lo schermo: i nomi che servono ci stanno sopra.
    if (carta) return { ...vuota, immagine, carta };
    const intera = cosa === "nota";
    return {
      nome: n.nome,
      sotto: intera ? campo("ruolo") || campo("genere") : "",
      frase: intera ? campo("in_breve") : "",
      testo: intera ? this.p.sito.perTutti(await this.p.app.vault.cachedRead(n.file)) : "",
      immagine,
      carta,
      foglio: "",
    };
  }

  // --- Accanto: orologi e conti alla rovescia ---
  siVede = (id: string): boolean => this.accanto.has(id);
  cambia(id: string) {
    if (!this.accanto.delete(id)) this.accanto.add(id);
    this.p.avvisa();
  }
  orologi(): { nome: string; o: Orologio }[] {
    return this.p.indice.tutte().flatMap((n) => {
      const o = this.accanto.has(n.file.path) ? leggiOrologio(n.fm) : null;
      return o ? [{ nome: svelata(n) ? n.nome : "", o }] : [];
    });
  }
  conti = (): Rovescia[] => this.p.tempoReale.tutti().filter((r) => this.accanto.has(r.id));
}
