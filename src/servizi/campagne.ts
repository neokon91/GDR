// CAMPAGNE: quale si gioca, che giorno è per ognuna, e dove si scrive quello che vale per un gruppo solo.
import { Notice, type TFile } from "obsidian";
import { leggiData } from "../cuore/calendario";
import { DAL_MONDO, DEL_GRUPPO, scriviDelGruppo, type DelGruppo } from "../cuore/campagne";
import { destinazione, type Tipo } from "../cuore/modello";
import { lista, testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "./indice";

/** Le note che sono di una campagna sola. */
const SUE = ["sessione", "missione", "scontro"];
const eSua = (tipo: string, genere: string) => SUE.includes(tipo) || genere === "giocante" || genere === "rifugio";

export class Campagne {
  constructor(private p: Nucleo) {}

  tutte(): Nota[] {
    return this.p.indice.diTipo("campagna").sort((a, b) => a.nome.localeCompare(b.nome));
  }
  attiva(): Nota | null {
    return this.p.indice.campagna();
  }
  /** Si gioca un'altra campagna: il suo oggi diventa quello di tutto. */
  async scegli(path: string) {
    const n = this.p.indice.nota(path);
    if (n?.tipo !== "campagna" || n.file === this.attiva()?.file) return;
    this.p.dati.campagna = path;
    this.p.dati.oggi = testo(n.fm.oggi);
    await this.p.salva();
  }
  rinominata(prima: string, dopo: string) {
    if (this.p.dati.campagna !== prima) return;
    this.p.dati.campagna = dopo;
    void this.p.salva();
  }
  /** La nota della campagna che si gioca porta la sua data: si legge anche senza aprire l'app. */
  async segnaOggi() {
    const a = this.attiva();
    if (a)
      await this.p.note.aggiorna(a.file, (fm) => {
        if (this.p.dati.oggi) fm.oggi = this.p.dati.oggi;
        else delete fm.oggi;
      });
  }
  /** Le altre campagne che sono già oltre questo giorno, dalla più avanti. */
  oltre(giorno: number): { nota: Nota; giorno: number; data: string }[] {
    const c = this.p.config.calendario,
      a = this.attiva();
    return this.tutte()
      .flatMap((nota) => {
        const data = testo(nota.fm.oggi),
          d = leggiData(c, data);
        return nota.file !== a?.file && d?.precisione === "giorno" && d.giorno > giorno
          ? [{ nota, giorno: d.giorno, data }]
          : [];
      })
      .sort((x, y) => y.giorno - x.giorno);
  }
  /** Fin dove è arrivato il mondo: il giorno della campagna più avanti. Gli orologi del mondo contano da qui. */
  finDove(): string {
    const oggi = this.p.tempo.oggi();
    return (oggi === null ? null : this.oltre(oggi)[0]?.data) ?? this.p.dati.oggi;
  }

  /** Una nota che nasce adesso, se è di quelle di un gruppo solo, è della campagna che si gioca. */
  allaNascita(tipo: string, genere = ""): Dati {
    const a = this.attiva();
    return a && eSua(tipo, genere) ? { campagna: [this.p.note.link(a.file, "")] } : {};
  }

  /** Scrive un valore del gruppo: nella campagna, se ce n'è una; altrimenti nella nota. */
  segna(n: Nota, k: DelGruppo, valore: unknown) {
    const a = this.attiva();
    const vuoto = valore === null || valore === undefined || valore === "" || valore === false;
    if (!a)
      return this.p.note.cambiaFm(n.file, (fm) => {
        if (vuoto) delete fm[k];
        else fm[k] = valore;
      });
    return this.p.annulla.insieme(async () => {
      // Un valore scritto nella nota vale per tutti: prima di cambiarlo per uno, passa alle altre campagne.
      const comune = (this.p.app.metadataCache.getFileCache(n.file)?.frontmatter as Dati | undefined)?.[k];
      if (comune !== undefined && comune !== null) {
        for (const altra of this.tutte())
          if (altra.file !== a.file) await this.scrivi(altra.file, n.file, k, comune, true);
        await this.p.note.cambiaFm(n.file, (fm) => void delete fm[k]);
      }
      await this.scrivi(a.file, n.file, k, valore);
    });
  }
  private scala(): string[] {
    const t = this.p.config.tipo("personaggio");
    return t?.campi.find((c) => c.chiave === "verso_di_voi")?.opzioni.map((o) => o.valore) ?? [];
  }
  private async scrivi(campagna: TFile, di: TFile, k: DelGruppo, valore: unknown, seManca = false) {
    const { metadataCache } = this.p.app;
    const e = (v: unknown) => metadataCache.getFirstLinkpathDest(destinazione(v), campagna.path) === di;
    const link = (detto: string) => {
      const nudo = this.p.note.link(di, campagna.path);
      return detto ? nudo.replace("]]", `|${detto}]]`) : nudo;
    };
    await this.p.note.cambiaFm(campagna, (fm) => {
      const gia = k === "svelata" ? fm.svelate : k === "svelato" ? fm.scoperti : fm.rapporti;
      if (seManca && lista(gia).some(e) && k !== "confidenza") return;
      scriviDelGruppo(fm, k, valore, this.scala(), e, link);
    });
  }

  /** Quello che si è già giocato e non è di nessuna campagna. */
  daAssegnare(): Nota[] {
    return this.p.indice.tutte().filter((n) => eSua(n.tipo, testo(n.fm.genere)) && !lista(n.fm.campagna).length);
  }
  /**
   * Una campagna nuova. Se si è già giocato, quello che c'è passa alla nuova o, con `prima`, a un'altra che prende quel
   * nome: sessioni, gruppo, missioni, che cosa sanno, chi ce l'ha con loro. Una copia di ogni nota toccata resta in `_gdr`.
   */
  async nuova(r: { nome: string; frase: string; oggi: string; prima: string }): Promise<TFile | null> {
    const { note, indice, dati, app } = this.p;
    const esisteva = this.attiva() !== null;
    const orfane = esisteva ? [] : this.daAssegnare();
    const segnate = esisteva ? [] : indice.tutte().filter((n) => DEL_GRUPPO.some((k) => n.fm[k] !== undefined));
    const mondo = indice.mondo();
    const crea = (nome: string, props: Dati) => note.crea("campagna", nome, props);
    const frase = r.frase ? { in_breve: r.frase } : {};
    const vecchia = !esisteva && r.prima.trim() ? await crea(r.prima, { stato: "in corso" }) : null;
    const nuova = await crea(r.nome, { ...frase, stato: "in corso", ...(vecchia || esisteva ? { oggi: r.oggi } : {}) });
    if (!nuova) return null;
    const erede = vecchia ?? nuova;
    if (!esisteva) {
      const daMondo = mondo ? DAL_MONDO.filter((k) => mondo.fm[k] !== undefined) : [];
      const toccate = new Set([...orfane, ...segnate, ...(mondo && daMondo.length ? [mondo] : [])].map((n) => n.file));
      if (toccate.size) await this.copia([...toccate]);
      for (const n of segnate)
        for (const k of DEL_GRUPPO)
          if (n.fm[k] !== undefined) {
            await this.scrivi(erede, n.file, k, n.fm[k]);
            await note.aggiorna(n.file, (fm) => void delete fm[k]);
          }
      for (const n of orfane) await note.aggiorna(n.file, (fm) => void (fm.campagna = [note.link(erede, n.file.path)]));
      if (mondo && daMondo.length) {
        await note.aggiorna(erede, (fm) => {
          for (const k of daMondo) fm[k] ??= mondo.fm[k];
        });
        await note.aggiorna(mondo.file, (fm) => {
          for (const k of daMondo) delete fm[k];
        });
      }
      if (dati.oggi) await note.aggiorna(erede, (fm) => void (fm.oggi = dati.oggi));
      if (vecchia && toccate.size)
        new Notice(
          `Quello che avete già giocato è in «${vecchia.basename}». Le copie di prima sono in _gdr/copie.`,
          8000,
        );
    }
    if (vecchia || esisteva) dati.oggi = r.oggi;
    dati.campagna = nuova.path;
    await this.p.salva();
    return nuova;
  }
  private async copia(file: TFile[]) {
    const { adapter } = this.p.app.vault;
    for (const f of file) {
      const path = `_gdr/copie/prima-delle-campagne/${f.path}.txt`;
      if (await adapter.exists(path)) continue;
      await this.p.note.cartella(path.split("/").slice(0, -1).join("/"));
      await adapter.write(path, await this.p.app.vault.read(f));
    }
  }

  /** Il mondo senza i campi che ora stanno nelle campagne. */
  vesti(t: Tipo): Tipo {
    if (t.id !== "mondo" || !this.attiva()) return t;
    return { ...t, campi: t.campi.filter((c) => !DAL_MONDO.includes(c.chiave)) };
  }
  /** Se un cambiamento datato oggi arriva in un passato che altri hanno già giocato, lo dice. */
  avverti(n: Nota) {
    const oggi = this.p.tempo.oggi();
    const altre = oggi === null ? [] : this.oltre(oggi);
    if (altre.length)
      new Notice(
        `${altre.map((x) => `In «${x.nota.nome}» è già il ${x.data}`).join(". ")}: se lì «${n.nome}» è comparso dopo il ${this.p.dati.oggi}, controlla che i conti tornino.`,
        12000,
      );
  }
}
