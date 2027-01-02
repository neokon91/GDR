/** @file Proposte per la preparazione di una sessione, ricavate dallo stato del mondo. */
import { nonCePiu } from "../cuore/conseguenze";
import { inCorsoOra, prossimaRitorsione, leggiRighe } from "../cuore/meccaniche";
import { scegliProposte, type Proposta } from "../cuore/proposte";
import { prossimo } from "../cuore/tempo";
import { stessaScena, inScaletta } from "../cuore/trama";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "./indice";

/** Luoghi iniziali, dal più adatto; gli altri, salvo quelli selvaggi, seguono gli insediamenti. */
const GRADITI: Record<string, number> = { insediamento: 0, regione: 2 },
  SELVAGGI = ["dungeon", "stanza", "rovina", "natura", "via", "piano"];
/** Numero massimo di personaggi citati di recente. */
const RIMASTI = 3;
/** Scene proposte per ogni avventura o missione. */
const SCENE = 2;

/** Raccoglie le proposte; `peso` ne determina la precedenza. */
export class Proposte {
  private out: Proposta<Nota>[] = [];
  private inGioco: Nota[];
  private attive: Nota[];
  private daPresentare: Nota[];

  constructor(
    private p: Nucleo,
    private sessione: Nota,
    /** Scene già in scaletta. */
    private scene: string[],
  ) {
    const { indice, avventure, missioni } = p;
    this.inGioco = this.legate(sessione, "in_gioco");
    this.attive = indice.alTavolo("missione").filter((n) => n.fm.status === "active");
    this.daPresentare = indice
      .alTavolo("missione")
      .filter((n) => ["open", "hidden", ""].includes(testo(n.fm.status)) && !avventure.finita(avventure.di(n)))
      // Esclude le missioni in attesa di un esito o non più disponibili.
      .filter((n) => missioni.sorte(n) === "aperta");
  }

  /** `citate`: personaggi nominati negli appunti recenti. */
  tutte(citate: Nota[]): Proposta<Nota>[] {
    this.orologi();
    this.avversari();
    this.avventure();
    this.missioniDaPresentare();
    for (const nota of this.p.scontri.pronti(this.sessione)) this.aggiungi(nota, "scontro ancora da giocare", 36);
    this.luoghi();
    this.conflitti();
    this.segretiEIndizi();
    // In assenza di collegamenti usa i nomi citati negli appunti, dai più recenti.
    for (const nota of citate.slice(-RIMASTI)) this.aggiungi(nota, "dalla sessione precedente", 51);
    return scegliProposte(
      this.out.filter((x) => !nonCePiu(x.nota.fm.stato)),
      { note: new Set(this.inGioco), scene: this.scene },
    );
  }

  private aggiungi(nota: Nota, perche: string, peso: number, scena = "") {
    this.out.push({ nota, perche, scena: scena && `${scena} ([[${nota.nome}]])`, peso });
  }

  private legate = (n: Nota, id: string, inversa = false): Nota[] =>
    this.p.indice
      .legami(n)
      .flatMap((l) => (l.relazione.id === id && l.inversa === inversa && !l.finito && l.altra) || []);

  private orologi() {
    for (const { nota, orologio: o } of this.p.tempo.daSeguire()) {
      // Senza presagi la proposta è generica ed è omessa se la nota ha già una scena.
      if (!prossimo(o, nota.fm) && this.scene.some((s) => s.includes(`[[${nota.nome}]]`))) continue;
      // Le minacce prive di presagi sono indicate con una descrizione generica.
      const passo =
        prossimo(o, nota.fm) ||
        (o.passi ? "Un altro segno, più grave del precedente" : "Il primo segno che qualcosa non va");
      this.out.push({
        nota,
        perche: `orologio a ${o.passi} di ${o.totali}`,
        scena: `${passo} ([[${nota.nome}]])`,
        // Gli orologi vicini al completamento hanno la priorità massima; quelli appena iniziati seguono le missioni.
        peso: 35 + (65 * o.passi) / o.totali,
      });
    }
  }

  /** Mosse e ritorsioni di chi è ostile al gruppo; obiettivi delle fazioni a un passo dal completamento. */
  private avversari() {
    const { indice, sessioni } = this.p;
    for (const nota of indice.tutte().filter((n) => sessioni.contro(n))) {
      const mossa = testo(nota.fm.prossima_mossa) || inCorsoOra(nota.fm),
        colpo = prossimaRitorsione(nota.fm);
      if (mossa && !nota.fm.passi_totali) this.aggiungi(nota, "avversario del gruppo", 55, mossa);
      if (colpo) this.aggiungi(nota, "ritorsione", 58, colpo);
    }
    for (const nota of indice.diTipo("fazione")) {
      const quasi = leggiRighe(nota.fm.progetti).find((r) => r.totali && !r.fatta && r.passi >= r.totali - 1);
      if (quasi) this.aggiungi(nota, "obiettivo quasi raggiunto", 48, quasi.testo);
    }
  }

  /** Prossime scene non ancora in scaletta. */
  private scenePronte(nota: Nota, peso: number) {
    const libere = leggiRighe(nota.fm.scene).filter(
      (r) => !r.fatta && !this.scene.some((s) => stessaScena(s, inScaletta(nota.nome, r.testo))),
    );
    for (const r of libere.slice(0, SCENE))
      this.out.push({ nota, perche: "scena pronta", scena: inScaletta(nota.nome, r.testo), pronta: r.testo, peso });
  }

  private oppositori(nota: Nota, peso: number) {
    for (const chi of this.legate(nota, "contro")) this.aggiungi(chi, `contro ${nota.nome}`, peso);
  }

  private avventure() {
    const { avventure, tempo } = this.p,
      inCorso = avventure.inCorso();
    for (const nota of inCorso) {
      if (avventure.giocata(nota)) this.aggiungi(nota, "scene concluse: esito da indicare", 78);
      this.scenePronte(nota, 72);
      this.oppositori(nota, 54);
    }
    for (const nota of this.attive) {
      const quando = tempo.quanto(testo(nota.fm.scadenza));
      this.aggiungi(nota, `missione attiva${quando && `, scade ${quando}`}`, 70);
      this.scenePronte(nota, 68);
      this.oppositori(nota, 56);
    }
    // In assenza di avventure attive propone la prossima.
    if (!inCorso.some((n) => !avventure.giocata(n)))
      for (const nota of avventure.prossime().slice(0, 1)) this.aggiungi(nota, "avventura pronta da cominciare", 60);
  }

  /** Le missioni non ancora presentate sono proposte come possibile inizio. */
  private missioniDaPresentare() {
    const { avventure, missioni } = this.p;
    for (const nota of this.daPresentare) {
      const sua = avventure.di(nota),
        prima = missioni.apertaDa(nota),
        // Priorità alle missioni dell'avventura attiva.
        spinta = (sua?.fm.stato === "in corso" ? 14 : 0) + (prima ? 10 : 0);
      this.aggiungi(
        nota,
        prima
          ? `si apre perché «${prima.nome}» è ${prima.fm.status === "done" ? "riuscita" : "fallita"}`
          : "missione da presentare al gruppo",
        (nota.fm.status === "open" ? 50 : 38) + spinta,
      );
      this.scenePronte(nota, 37 + spinta);
    }
  }

  /** Luogo del gruppo e note presenti. */
  private luoghi() {
    const { indice, sessioni } = this.p;
    const luoghi = new Set(indice.gruppo().flatMap((n) => this.legate(n, "si_trova_in")));
    for (const luogo of luoghi) {
      this.aggiungi(luogo, "il gruppo si trova qui", 65);
      for (const nota of this.legate(luogo, "si_trova_in", true)) {
        if (nota.tipo === "personaggio" && nota.fm.genere !== "giocante")
          this.aggiungi(nota, `si trova a ${luogo.nome}`, nota.fm.genere === "comparsa" ? 30 : 45);
      }
    }
    // Se la posizione del gruppo è ignota usa i luoghi dell'ultima sessione o, in assenza di sessioni, un luogo
    // iniziale.
    const ultima = sessioni.precedente(this.sessione);
    const lasciati = !luoghi.size && ultima ? this.legate(ultima, "in_gioco").filter((n) => n.tipo === "luogo") : [];
    for (const nota of lasciati) this.aggiungi(nota, "luogo della sessione precedente", 65);
    if (!luoghi.size && !lasciati.length)
      for (const nota of this.luoghiIniziali()) this.aggiungi(nota, "luogo iniziale consigliato", 42);
  }

  /** Insediamenti, dai più frequentati e popolosi, poi gli altri luoghi. */
  private luoghiIniziali(): Nota[] {
    return this.p.indice
      .diTipo("luogo")
      .map((n) => ({
        n,
        lontano: GRADITI[testo(n.fm.genere)] ?? (SELVAGGI.includes(testo(n.fm.genere)) ? 3 : 1),
        note: this.legate(n, "si_trova_in", true).length,
        gente: Number(/\d[\d.]*/.exec(testo(n.fm.popolazione))?.[0].replaceAll(".", "") ?? 0),
      }))
      .sort((a, b) => a.lontano - b.lontano || b.note - a.note || b.gente - a.gente)
      .slice(0, 2)
      .map((x) => x.n);
  }

  private conflitti() {
    const { indice, tempo } = this.p;
    for (const nota of indice
      .diTipo("evento")
      .filter((n) => n.fm.genere === "conflitto" && n.fm.stato === "in corso" && !n.futuro)
      .sort((a, b) => (tempo.giorno(testo(b.fm.quando)) > tempo.giorno(testo(a.fm.quando)) ? 1 : -1))
      .slice(0, 2))
      this.aggiungi(nota, "conflitto in corso nel mondo", 41);
    for (const nota of indice.diTipo("personaggio"))
      if (nota.fm.genere === "antagonista") this.aggiungi(nota, "antagonista", 40);
  }

  /** Segreti e indizi non svelati, con precedenza a quelli collegati agli elementi della sessione. */
  private segretiEIndizi() {
    const { indice, avventure } = this.p,
      portano = new Set([...avventure.inCorso(), ...this.attive, ...this.daPresentare, ...this.inGioco]);
    for (const nota of indice.diTipo("segreto")) {
      if (nota.fm.svelato === true) continue;
      const di = this.legate(nota, "riguarda").find((x) => portano.has(x));
      this.aggiungi(nota, di ? `segreto su ${di.nome}` : "segreto ancora da scoprire", di ? 46 : 34);
    }
    for (const nota of indice.diTipo("indizio")) {
      if (nota.fm.svelato === true) continue;
      const verso = this.legate(nota, "porta_a").find((x) => portano.has(x));
      if (verso) this.aggiungi(nota, `indizio su ${verso.nome}`, 50);
    }
  }
}
