/** @file Posizione del gruppo ed elementi circostanti, usati da tabelle, generatori, viaggio e proposte. */
import type { IdRelazione, IdTipo } from "../cuore/entita";
import { tiraAsse } from "../cuore/assi";
import { perLeVoci } from "../cuore/profilo";
import { genera, nomiDa, ritira, type Generato, type Generatore } from "../cuore/generatori";
import { finitoDavvero } from "../cuore/conseguenze";
import { prossimo, inCorso, type Orologio } from "../cuore/tempo";
import { giorniDi, pesca } from "../cuore/viaggio";
import { aElenco, eElenco, riguarda } from "../cuore/modello";
import { numero, pieno, testo, type Dati } from "../cuore/valori";
import { ScegliNota, eVoce } from "../finestre/scegli";
import type Nucleo from "../main";
import type { Nota } from "./indice";
import { GENERATORI, NOMI_PRONTI } from "./pronti";

export class Qui {
  /** Quelli che servono a questo vault: chi non usa il worldbuilding profondo non ha divinità da generare. */
  get generatori(): Generatore[] {
    return GENERATORI.filter((g) => !g.tipo || this.p.config.tipo(g.tipo));
  }
  constructor(private p: Nucleo) {}

  /** Dove si trova il gruppo: il posto in cui sta la maggior parte dei giocanti, o un luogo della sessione. */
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
  /** Il posto, quelli che lo contengono, e quello che c'è dentro ognuno: il molo, il porto, la città. */
  giro(): Nota[] {
    const qui = this.luogo(),
      r = this.p.config.modello.relazioni.find((x) => x.id === "si_trova_in");
    return qui && r ? [qui, ...this.p.indice.catena(qui, r)] : [];
  }
  /** Le note di questi tipi che stanno da queste parti, dalle più vicine. */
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
  /** Una nota che può comparire: non un giocante, non di un'altra campagna, non finita. */
  private inGioco(n: Nota): boolean {
    return !n.altrui && n.fm.genere !== "giocante" && !finitoDavvero(n.fm.stato);
  }
  /** Quello che `{personaggio}` o `{nome}` mette in una frase: qualcosa di qui, se c'è; se no da tutto il mondo. */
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
  /** Un nome della gente di qui, se una cultura o un popolo ne ha scritti; altrimenti uno qualsiasi. */
  private nome(): string {
    const gente = this.giro().flatMap((l) => [...this.verso(l, "appartiene_a"), ...this.verso(l, "si_trova_in", true)]);
    const loro = gente.flatMap((g) => nomiDa(testo(g.fm.nomi)));
    const usati = new Set(this.p.indice.tutte().map((n) => n.nome));
    const liberi = (nn: string[]) => nn.filter((n) => !usati.has(n));
    return pesca(liberi(loro)) ?? pesca(liberi(NOMI_PRONTI)) ?? pesca(NOMI_PRONTI)!;
  }

  /** Prima il profilo, vicino a quello del posto in cui nasce; poi le voci che gli somigliano. */
  genera(g: Generatore): Generato {
    const qui = this.luogo(),
      tipo = this.p.config.tipo(g.tipo),
      genere = pesca(g.generi) ?? "",
      assi = tipo?.campi.filter((c) => c.asse && riguarda(c, [genere])).map((c) => c.chiave) ?? [],
      profilo = this.profilo(assi, qui ? [qui] : []);
    return genera(g, this.dal, Math.random, perLeVoci(tipo, { ...profilo, genere }));
  }
  /** Un valore per ogni asse: a caso, ma attorno a quello che si legge nelle note vicine. */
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
  /** La voce del catalogo a cui somiglia quello che è uscito, se il gioco ne ha una. */
  somiglia(g: Generato): string {
    const x = this.p.config.modulo?.generatori[g.di.id];
    return x?.voci[g.usciti[x.colonna] ?? ""] ?? "";
  }
  /** Quello che è uscito diventa una nota, dove sta il gruppo, coi suoi campi e i numeri del gioco. */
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
        // Un asse a metà non dice niente: si scrivono quelli che distinguono.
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
    // Una bottega apre con gli scaffali pieni.
    const bottega = tipo === "luogo" && genere === "edificio" && p.botteghe.diSolito({ ...nota, fm: suoi });
    if (bottega) await p.botteghe.rifornisci(nota, bottega);
    return nota;
  }

  /** Tutto il gruppo si sposta: ogni giocante cambia posto, e se in quel posto c'è qualcosa che cova, lo si vede. */
  spostatevi(fatto?: (n: Nota) => void) {
    const gruppo = this.p.indice.gruppo();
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
            // Se nessuno ha scritto quanto dista, lo dice la mappa di Azgaar.
            mappa = scritta || da[0]?.file === n.file ? null : this.p.azgaar.strada(da, n),
            giorni = scritta || (mappa?.giorni ?? 0);
          if (giorni && this.p.tempo.oggi() !== null)
            this.p.tempo.chiedi(
              giorni,
              `Per arrivare a ${n.nome} ci ${giorni === 1 ? "vuole un giorno" : `vogliono ${giorni} giorni`}${mappa ? ` a piedi: sulla mappa sono circa ${mappa.km} km` : ""}.`,
            );
        });
    new ScegliNota(this.p, new Set(["luogo"]), "", (v) => {
      if (typeof v === "string")
        void this.p.note.crea("luogo", v).then((f) => f && vai({ file: f, nome: f.basename, tipo: "luogo", fm: {} }));
      else if (!eVoce(v)) vai(v);
    }).open();
  }

  /** I giorni di strada, se qualcuno li ha scritti: nel motivo di «Vicino a» o «Conduce a», o nella via che unisce i due. */
  private distanza(da: Nota[], a: Nota): number {
    const settimana = this.p.config.calendario.settimana.length || 7,
      r = this.p.config.modello.relazioni.find((x) => x.id === "si_trova_in"),
      mete = [this.p.indice.nota(a.file.path) ?? a, ...(r ? this.p.indice.catena(a, r) : [])],
      strade = (n: Nota) =>
        this.p.indice.legami(n).filter((l) => ["vicino_a", "collega"].includes(l.relazione.id) && !l.finito && l.altra);
    // Chi si sposta dentro la stessa città non viaggia.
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

  /** I presagi che si possono incontrare qui: gli orologi di chi sta da queste parti, o che toccano questo posto. */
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
  /** Se il gioco ha dei valori per questo tipo di nota, e lei non ne ha nessuno. */
  senzaNumeri(n: Nota): boolean {
    return (
      !!this.p.config.modulo?.campi[n.tipo]?.length &&
      !finitoDavvero(n.fm.stato) &&
      !Object.values(this.numeri(n)).some(pieno)
    );
  }
  /** I valori di gioco di una nota; vuoti se il vault non ha un gioco. */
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
