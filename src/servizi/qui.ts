/** @file Posizione del gruppo ed elementi circostanti, usati da tabelle, generatori, viaggio e proposte. */
import { Notice } from "obsidian";
import { tiraAsse, tono } from "../cuore/assi";
import { finitoDavvero } from "../cuore/conseguenze";
import type { IdRelazione, IdTipo } from "../cuore/entita";
import { genera, nomiDa, ritira, type Generato, type Generatore } from "../cuore/generatori";
import { aElenco, eElenco, riguarda } from "../cuore/modello";
import { perLeVoci } from "../cuore/profilo";
import { inCorso, prossimo, type Orologio } from "../cuore/tempo";
import { numero, pieno, testo, type Dati } from "../cuore/valori";
import { giorniDi, pesca } from "../cuore/viaggio";
import { eVoce, ScegliNota } from "../finestre/scegli";
import type Nucleo from "../main";
import type { Nota } from "./indice";
import { GENERATORI, NOMI_PRONTI } from "./pronti";

export class Qui {
  /** Generatori disponibili; sono esclusi quelli dei pacchetti disattivati. */
  get generatori(): Generatore[] {
    return GENERATORI.filter((g) => !g.tipo || this.p.config.tipo(g.tipo));
  }
  constructor(private p: Nucleo) {}

  /** Posizione del gruppo: luogo della maggioranza dei personaggi o della sessione. */
  luogo(): Nota | null {
    const { indice } = this.p;
    const conta = new Map<Nota, number>();
    for (const pg of indice.gruppo())
      for (const l of this.verso(pg, "si_trova_in")) conta.set(l, (conta.get(l) ?? 0) + 1);
    const primo = [...conta].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (primo) return primo;
    const s = indice.ultimaSessione();
    return (s && this.verso(s, "in_gioco").find((n) => n.tipo === "luogo")) ?? null;
  }
  verso(n: Nota, id: IdRelazione, inversa = false): Nota[] {
    return this.p.indice
      .legami(n)
      .flatMap((l) => (l.relazione.id === id && l.inversa === inversa && !l.finito && l.altra ? [l.altra] : []));
  }
  /** Luogo corrente e luoghi che lo contengono, con il relativo contenuto. */
  giro(): Nota[] {
    const qui = this.luogo(),
      r = this.p.config.modello.relazioni.find((x) => x.id === "si_trova_in");
    return qui && r ? [qui, ...this.p.indice.catena(qui, r)] : [];
  }
  /** Note dei tipi indicati nelle vicinanze, dalle più vicine. */
  intorno(...tipi: IdTipo[]): Nota[] {
    const out = new Set<Nota>();
    for (const l of this.giro()) {
      if (tipi.includes("luogo"))
        for (const x of [...this.verso(l, "vicino_a"), ...this.verso(l, "collega")]) out.add(x);
      for (const id of ["si_trova_in", "ha_sede_in", "vale_in"] as const)
        for (const x of this.verso(l, id, true)) if (tipi.includes(x.tipo)) out.add(x);
    }
    return [...out].filter((n) => this.inGioco(n));
  }
  /** Note utilizzabili: esclusi personaggi giocanti, compagni di viaggio, altre campagne e stati definitivi. */
  private inGioco(n: Nota): boolean {
    return !n.altrui && n.fm.genere !== "giocante" && n.fm.compagno !== true && !finitoDavvero(n.fm.stato);
  }
  /** Valore di un segnaposto come `{personaggio}`, con priorità agli elementi vicini. */
  dal = (chiave: string): string => {
    if (chiave === "nome") return this.nome();
    if (chiave === "diceria") {
      const voci = [...this.giro(), ...this.intorno("personaggio", "fazione", "luogo")]
        .map((n) => testo(n.fm.dicerie))
        .filter(Boolean);
      return pesca(voci) ?? "nessuno ha voglia di parlare";
    }
    const tipo = this.p.config.tipo(chiave);
    if (!tipo) return "";
    const vicine = this.intorno(tipo.id),
      n = pesca(vicine.length ? vicine : this.p.indice.diTipo(tipo.id).filter((x) => this.inGioco(x)));
    return n ? this.p.note.link(n.file, "") : (MANCA[chiave] ?? tipo.nome.toLowerCase());
  };
  /** Nome proprio della cultura locale o, in sua assenza, predefinito. */
  private nome(): string {
    const gente = this.giro().flatMap((l) => [...this.verso(l, "appartiene_a"), ...this.verso(l, "si_trova_in", true)]);
    const loro = gente.flatMap((g) => nomiDa(testo(g.fm.nomi_tipici)));
    const usati = new Set(this.p.indice.tutte().map((n) => n.nome));
    const liberi = (nn: string[]) => nn.filter((n) => !usati.has(n));
    return pesca(liberi(loro)) ?? pesca(liberi(NOMI_PRONTI)) ?? pesca(NOMI_PRONTI)!;
  }

  /** Genera il profilo in base al luogo, poi le voci compatibili. */
  genera(g: Generatore): Generato {
    const qui = this.luogo(),
      tipo = this.p.config.tipo(g.tipo),
      genere = pesca(g.generi) ?? "",
      assi = tipo?.campi.filter((c) => c.asse && riguarda(c, [genere])).map((c) => c.chiave) ?? [],
      profilo = this.profilo(assi, qui ? [qui] : []);
    return genera(g, this.dal, Math.random, perLeVoci(tipo, { ...this.tono(), ...profilo, genere }));
  }
  /** Tono della campagna attiva o, in sua assenza, del mondo. */
  tono(): Dati {
    return tono(this.p.campagne.attiva()?.fm, this.p.indice.mondo()?.fm);
  }
  /** Valore di ogni asse, coerente con le note vicine. */
  profilo(chiavi: string[], vicine: Nota[]): Dati {
    return Object.fromEntries(
      chiavi.map((k) => {
        const loro = vicine.flatMap((n) => numero(n.fm[k]) ?? []);
        return [k, tiraAsse(Math.random, loro.length ? loro.reduce((s, x) => s + x, 0) / loro.length : undefined)];
      }),
    );
  }
  ritira(g: Generato, quale: string): Generato {
    return ritira(g, quale, this.dal);
  }
  /** Voce del catalogo corrispondente al risultato, se disponibile. */
  somiglia(g: Generato): string {
    const x = this.p.config.modulo?.generatori[g.di.id];
    return x?.voci[g.usciti[x.colonna] ?? ""] ?? "";
  }
  /** Crea una nota dal risultato, collegata al luogo del gruppo, con campi e valori di gioco. */
  async tieni(tipo: IdTipo, nome: string, campi: Dati, numeri = "", genere = ""): Promise<Nota | null> {
    const { p } = this,
      t = p.config.tipo(tipo),
      qui = this.luogo(),
      r = p.config.modello.relazioni.find((x) => x.id === "si_trova_in");
    if (!t) return null;
    const suoi = Object.fromEntries(
      Object.entries(campi).flatMap(([k, v]) => {
        const c = t.campi.find((c) => c.chiave === k);
        if (!c || !testo(v)) return [];
        // I valori centrali degli assi non sono scritti.
        if (c.asse) return numero(v) === 3 ? [] : [[k, v]];
        if (c.tipo === "righe") return [[k, testo(v).split("\n")]];
        return [[k, eElenco(c) ? aElenco(c, testo(v)) : v]];
      }),
    );
    const file = await p.note.crea(tipo, nome, {
      ...(genere && { genere }),
      ...suoi,
      ...(qui && r?.da.includes(tipo) && { si_trova_in: [p.note.link(qui.file, "")] }),
    });
    if (!file) return null;
    const nota: Nota = { file, nome: file.basename, tipo, fm: {} };
    const voce = numeri && p.contenuti.voci().find((v) => v.nome === numeri && p.contenuti.scambiaNumeri(v, tipo));
    if (voce) await p.agganci.collega(nota, voce);
    // Una bottega è creata con l'assortimento.
    const bottega = tipo === "luogo" && genere === "edificio" && p.botteghe.diSolito({ ...nota, fm: suoi });
    if (bottega) await p.botteghe.rifornisci(nota, bottega);
    return nota;
  }

  /** Sposta il gruppo con i compagni e segnala gli orologi attivi nella destinazione. */
  spostatevi(fatto?: (n: Nota) => void) {
    const gruppo = this.p.compagni.brigata();
    const r = this.p.config.modello.relazioni.find((x) => x.id === "si_trova_in");
    if (!r) return;
    const da = this.giro();
    const vai = (n: Nota) =>
      void this.p.annulla
        .insieme(async () => {
          for (const pg of gruppo) await this.p.legami.lega(pg, n, { relazione: r, inversa: false });
          await this.p.esagoni.raggiunto(n);
        })
        .then(() => {
          fatto?.(n);
          const scritta = da[0]?.file === n.file ? 0 : this.distanza(da, n),
            // In assenza di una distanza indicata usa quella della mappa di Azgaar.
            mappa = scritta || da[0]?.file === n.file ? null : this.p.azgaar.strada(da, n),
            giorni = scritta || (mappa?.giorni ?? 0);
          if (!giorni) return;
          const durata = `Per arrivare a ${n.nome} ci ${giorni === 1 ? "vuole un giorno" : `vogliono ${giorni} giorni`}${mappa ? ` a piedi: sulla mappa sono circa ${mappa.km} km` : ""}.`;
          if (this.p.tempo.oggi() !== null) this.p.tempo.chiedi(giorni, durata);
          else new Notice(`${durata} Per far avanzare il calendario, impostare la data del mondo nella Home.`, 10000);
        });
    new ScegliNota(this.p, new Set(["luogo"]), "", (v) => {
      if (typeof v === "string")
        void this.p.note.crea("luogo", v).then((f) => f && vai({ file: f, nome: f.basename, tipo: "luogo", fm: {} }));
      else if (!eVoce(v)) vai(v);
    }).open();
  }

  /** Giorni di viaggio indicati nel dettaglio di «Vicino a» o «Conduce a», o nella via che collega i luoghi. */
  private distanza(da: Nota[], a: Nota): number {
    const settimana = this.p.config.calendario.settimana.length || 7,
      r = this.p.config.modello.relazioni.find((x) => x.id === "si_trova_in"),
      mete = [this.p.indice.nota(a.file.path) ?? a, ...(r ? this.p.indice.catena(a, r) : [])],
      strade = (n: Nota) =>
        this.p.indice.legami(n).filter((l) => ["vicino_a", "collega"].includes(l.relazione.id) && !l.finito && l.altra);
    // Gli spostamenti interni a una città non hanno durata.
    const fuori = da.filter((x) => !mete.some((m) => m.file === x.file)),
      arrivi = mete.filter((m) => !da.some((x) => x.file === m.file));
    for (const x of fuori)
      for (const l of strade(x)) {
        if (arrivi.some((m) => m.file === l.altra!.file)) {
          const g = giorniDi(l.motivo, settimana);
          if (g) return g;
        }
        if (l.altra!.fm.genere !== "via" || !strade(l.altra!).some((k) => arrivi.some((m) => m.file === k.altra!.file)))
          continue;
        const g = giorniDi(testo(l.altra!.fm.durata), settimana);
        if (g) return g;
      }
    return 0;
  }

  /** Presagi degli orologi collegati al luogo. */
  presagi(): { nota: Nota; orologio: Orologio; segno: string }[] {
    const giro = new Set(this.giro().map((n) => n.file.path));
    return this.p.tempo.daSeguire().flatMap(({ nota, orologio }) => {
      const tocca =
        giro.has(nota.file.path) ||
        this.p.indice.legami(nota).some((l) => !l.finito && l.altra && giro.has(l.altra.file.path));
      const segno = prossimo(orologio, nota.fm);
      return tocca && segno && inCorso(orologio) ? [{ nota, orologio, segno }] : [];
    });
  }
  /** Indica se la nota è priva dei valori previsti dal gioco. */
  senzaNumeri(n: Nota): boolean {
    return (
      !!this.p.config.modulo?.campi[n.tipo]?.length &&
      !finitoDavvero(n.fm.stato) &&
      !Object.values(this.numeri(n)).some(pieno)
    );
  }
  /** Valori di gioco della nota; vuoto in assenza di un gioco. */
  numeri(n: Nota): Dati {
    return this.p.agganci.valori(n);
  }
}
const MANCA: Record<string, string> = {
  personaggio: "uno del posto",
  luogo: "il villaggio vicino",
  fazione: "chi comanda da queste parti",
  creatura: "una bestia affamata",
  oggetto: "qualcosa di valore",
  pericolo: "un pericolo nascosto",
};
