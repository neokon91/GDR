/** @file Gestione delle campagne: selezione, data corrente e valori specifici. */
import { Notice, type TFile } from "obsidian";
import { leggiData } from "../cuore/calendario";
import { DAL_MONDO, DEL_GRUPPO, inLista, LISTE, scriviDelGruppo, type DelGruppo } from "../cuore/campagne";
import { destinazione, type Tipo } from "../cuore/modello";
import { lista, perNome, testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "./indice";

/** Tipi di nota appartenenti a una sola campagna. */
const SUE = ["avventura", "sessione", "missione", "scontro"];
export const eSua = (tipo: string, genere: string) =>
  SUE.includes(tipo) || genere === "giocante" || genere === "rifugio";

export class Campagne {
  constructor(private p: Nucleo) {}

  tutte(): Nota[] {
    return this.p.indice.diTipo("campagna").sort(perNome);
  }
  attiva(): Nota | null {
    return this.p.indice.campagna();
  }
  /** Attiva una campagna, la cui data diventa quella corrente. */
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
  /** La nota della campagna riporta la propria data corrente. */
  async segnaOggi() {
    const a = this.attiva();
    if (a)
      await this.p.note.aggiorna(a.file, (fm) => {
        if (this.p.dati.oggi) fm.oggi = this.p.dati.oggi;
        else delete fm.oggi;
      });
  }
  /** Campagne con data successiva a quella indicata, dalla più avanzata. */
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
  /** Data più avanzata tra le campagne, riferimento per gli orologi del mondo. */
  finDove(): string {
    const oggi = this.p.tempo.oggi();
    return (oggi === null ? null : this.oltre(oggi)[0]?.data) ?? this.p.dati.oggi;
  }

  /** Le nuove note di gruppo appartengono alla campagna attiva. */
  allaNascita(tipo: string, genere = ""): Dati {
    const a = this.attiva();
    return a && eSua(tipo, genere) ? { campagna: [this.p.note.link(a.file, "")] } : {};
  }

  /** Scrive un valore di gruppo nella campagna o, in sua assenza, nella nota. */
  segna(n: Nota, k: DelGruppo, valore: unknown) {
    const a = this.attiva();
    const vuoto = valore === null || valore === undefined || valore === "" || valore === false;
    if (!a)
      return this.p.note.cambiaFm(n.file, (fm) => {
        if (vuoto) delete fm[k];
        else fm[k] = valore;
      });
    return this.p.annulla.insieme(async () => {
      // Prima di modificare un valore comune, lo copia nelle altre campagne.
      const comune: unknown = this.p.app.metadataCache.getFileCache(n.file)?.frontmatter?.[k];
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
    return t?.campi.find((c) => c.chiave === "atteggiamento")?.opzioni.map((o) => o.valore) ?? [];
  }
  private async scrivi(campagna: TFile, di: TFile, k: DelGruppo, valore: unknown, seManca = false) {
    const { metadataCache } = this.p.app;
    const e = (v: unknown) => metadataCache.getFirstLinkpathDest(destinazione(v), campagna.path) === di;
    const link = (detto: string) => {
      const nudo = this.p.note.link(di, campagna.path);
      return detto ? nudo.replace("]]", `|${detto}]]`) : nudo;
    };
    await this.p.note.cambiaFm(campagna, (fm) => {
      const gia = inLista(k) ? fm[LISTE[k]] : fm.rapporti;
      if (seManca && lista(gia).some(e) && k !== "confidenza") return;
      scriviDelGruppo(fm, k, valore, this.scala(), e, link);
    });
  }

  /** Note di gioco non associate a una campagna. */
  daAssegnare(): Nota[] {
    return this.p.indice.tutte().filter((n) => eSua(n.tipo, testo(n.fm.genere)) && !lista(n.fm.campagna).length);
  }
  /**
   * Crea una campagna. I dati di gioco esistenti sono attribuiti alla nuova o, con `prima`, a un'altra con quel nome.
   * Una copia delle note modificate è salvata in `_gdr`.
   */
  async nuova(r: { nome: string; frase: string; oggi: string; prima: string }): Promise<TFile | null> {
    const { note, indice, dati } = this.p;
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
          `I dati della campagna precedente sono in «${vecchia.basename}». Le copie di prima sono in _gdr/copie.`,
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

  /** Rimuove dal mondo i campi trasferiti alle campagne. */
  vesti(t: Tipo): Tipo {
    if (t.id !== "mondo" || !this.attiva()) return t;
    return { ...t, campi: t.campi.filter((c) => !DAL_MONDO.includes(c.chiave)) };
  }
  /** Avvisa se una modifica alla data corrente precede eventi già giocati da altre campagne. */
  avverti(n: Nota) {
    const oggi = this.p.tempo.oggi();
    const altre = oggi === null ? [] : this.oltre(oggi);
    if (altre.length)
      new Notice(
        `${altre.map((x) => `In «${x.nota.nome}» è già il ${x.data}`).join(". ")}: se lì «${n.nome}» è comparso dopo il ${this.p.dati.oggi}, verificare la coerenza delle date.`,
        12000,
      );
  }
}
