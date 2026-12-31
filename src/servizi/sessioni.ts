/** @file Gestione delle sessioni: creazione, preparazione, proposte e appunti. */
import type { IdTipo } from "../cuore/entita";
import { stringify } from "yaml";
import { aggiungi, bloccoSano } from "../cuore/blocchi";
import { nonCePiu } from "../cuore/conseguenze";
import { scegliProposte, type Proposta } from "../cuore/proposte";
import { inCorsoOra, leggiRighe, prossimaRitorsione, scriviRiga, siFaVivo, type Riga } from "../cuore/meccaniche";
import { inScaletta, senzaNota, stessaScena } from "../cuore/trama";
import { prossimo } from "../cuore/tempo";
import { comeSiChiama } from "../cuore/nomi";
import { mettiLink, nominati } from "../cuore/ricerca";
import { daChat, inSospeso, voci, type Sospeso } from "../cuore/sessione";
import { lista, numero, oggetto, testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Guadagni } from "./chiusure";
import type { Nota } from "./indice";

export type InSospeso = {
  testo: string;
  che: string;
  scena: boolean;
  da: Nota;
  /** Viene dalla sessione appena prima. */
  ultima: boolean;
  /** Un indizio o un segreto che ha una nota sua. */
  nota: Nota | null;
};
export type Ricordo = { sessione: Nota; righe: string[] };
/** Posti dove non si vive. */
const SELVAGGI = ["dungeon", "stanza", "rovina", "natura", "via", "piano"];
/** Davanti alle righe scritte dai giocatori, quando si leggono insieme a quelle di chi conduce. */
const LORO = "Dai giocatori: ";
const LINK = /\[\[[^\]]+\]\]/g;
/** Quanti, fra i nominati l'ultima volta. */
const RIMASTI = 3;
export type Fase = "prepara" | "gioca" | "chiudi";
type Resto = { scene: { testo: string }[]; segreti: { testo: string }[] };

export class Sessioni {
  constructor(private p: Nucleo) {}

  /** Quelle giocate prima di questa, dalla più recente. */
  precedenti(sessione: Nota): Nota[] {
    const suo = numero(sessione.fm.numero) ?? Infinity;
    return this.p.indice
      .alTavolo("sessione")
      .filter((n) => n.file !== sessione.file && (numero(n.fm.numero) ?? 0) < suo)
      .sort((a, b) => (numero(b.fm.numero) ?? 0) - (numero(a.fm.numero) ?? 0));
  }
  precedente = (sessione: Nota): Nota | null => this.precedenti(sessione)[0] ?? null;

  /** Scene, segreti e indizi rimasti aperti, e quello che la sessione di prima ha fatto guadagnare. */
  async sospesi(s: Nota, ora: Dati): Promise<{ voci: InSospeso[]; guadagni: Guadagni | null }> {
    const { app, qui, chiusure, scene: servizio } = this.p,
      prima = this.precedenti(s),
      dati = await Promise.all(prima.map(async (n) => bloccoSano(await app.vault.cachedRead(n.file), "sessione"))),
      { scene, segreti, lasciati } = inSospeso(dati, ora),
      gia = new Set(qui.verso(s, "in_gioco"));
    const una = (x: Sospeso, che: string, scena: boolean): InSospeso => ({
      ...x,
      che,
      scena,
      da: prima[x.da]!,
      ultima: x.da === 0,
      nota: null,
    });
    // Una scena può essere stata spuntata nella sua avventura, senza passare dalla sessione.
    const daFare = (t: string) => {
      const o = servizio.origine(t);
      return !o || !leggiRighe(o.nota.fm.scene).some((r) => r.fatta && stessaScena(r.testo, o.scena));
    };
    const note: InSospeso[] = [];
    for (const [i, da] of prima.entries())
      for (const n of qui.verso(da, "in_gioco")) {
        if (!["indizio", "segreto"].includes(n.tipo) || gia.has(n) || n.fm.svelato === true) continue;
        gia.add(n);
        if (lasciati.includes(n.nome)) continue;
        const che = n.tipo === "indizio" ? "indizio non trovato" : "segreto non scoperto";
        note.push({ testo: n.nome, che, scena: false, da, ultima: i === 0, nota: n });
      }
    return {
      voci: [
        ...scene.filter((x) => daFare(x.testo)).map((x) => una(x, "scena non giocata", true)),
        ...segreti.map((x) => una(x, "non scoperto", false)),
        ...note,
      ],
      guadagni: prima[0] ? await chiusure.guadagni(prima[0], dati[0]!) : null,
    };
  }
  /** Che cosa è successo in una sessione: scene fatte, segreti usciti, appunti. */
  async successo(s: Nota): Promise<string[]> {
    const dati = bloccoSano(await this.p.app.vault.cachedRead(s.file), "sessione");
    const fatte = [...voci(dati.scene, "fatta"), ...voci(dati.segreti, "svelato")].filter((v) => v.si);
    return [...new Set([...fatte.map((v) => v.testo), ...lista(dati.note).map(testo)])].filter(Boolean);
  }

  /** Una sessione vuota, già sulla fase di gioco e senza aprirla: per chi comincia a giocare senza preparare. */
  async improvvisa(): Promise<Nota | null> {
    const f = await this.crea();
    if (!f) return null;
    this.ricordaFase(f.path, "gioca");
    return { file: f, nome: f.basename, tipo: "sessione", fm: {} };
  }
  /** Una sessione col numero seguente, aperta in preparazione; `resto` è quello che la precedente ha lasciato aperto. */
  async nuova(resto?: Resto, avventura?: Nota) {
    const prima = this.p.indice.ultimaSessione(),
      f = await this.crea(resto, avventura);
    if (!f) return;
    this.ricordaFase(f.path, "prepara");
    // Prende il posto della precedente: dopo una campagna intera le schede non sono una per sessione.
    await this.p.note.apriAlPostoDi(prima?.file.path ?? "", f);
  }
  private crea(resto: Resto = { scene: [], segreti: [] }, avventura?: Nota) {
    const n = Math.max(0, ...this.p.indice.alTavolo("sessione").map((s) => numero(s.fm.numero) ?? 0)) + 1;
    const d: Dati = {};
    if (resto.scene.length) d.scene = resto.scene.map((v) => ({ testo: senzaNota(v.testo), fatta: false }));
    if (resto.segreti.length) d.segreti = resto.segreti.map((v) => ({ testo: v.testo, svelato: false }));
    const corpo = Object.keys(d).length ? stringify(d, { lineWidth: 0 }) : "";
    // Con più campagne i numeri si ripetono: la nota porta anche il nome della sua.
    const campagna = this.p.campagne.tutte().length > 1 ? this.p.campagne.attiva() : null;
    const nome = campagna ? `${campagna.nome}, sessione ${n}` : `Sessione ${n}`;
    // Se si sta giocando una sola avventura, la sessione è sua.
    const inCorso = this.p.avventure.inCorso(),
      sua = avventura ?? (inCorso.length === 1 ? inCorso[0] : undefined);
    const props = {
      numero: n,
      quando: this.p.dati.oggi,
      ...(sua && { avventura: [this.p.note.link(sua.file, "")] }),
    };
    return this.p.note.crea("sessione", nome, props, corpo);
  }

  /** Una scena giocata si spunta anche nell'avventura o nella missione da cui viene. */
  async giocata(scena: string, si: boolean) {
    const { indice, note } = this.p;
    for (const n of [...indice.alTavolo("avventura"), ...indice.alTavolo("missione")]) {
      const sua = (r: Riga) => stessaScena(inScaletta(n.nome, r.testo), scena);
      if (!leggiRighe(n.fm.scene).some((r) => sua(r) && r.fatta !== si)) continue;
      await note.cambiaFm(n.file, (fm) => {
        fm.scene = leggiRighe(fm.scene).map((r) => scriviRiga(sua(r) ? { ...r, fatta: si } : r));
      });
    }
  }

  /** Persone, luoghi, fazioni e oggetti nominati nella sessione di prima. */
  async citate(s: Nota): Promise<Nota[]> {
    const prima = this.precedente(s);
    if (!prima) return [];
    const { indice, note } = this.p,
      link = (await this.successo(prima)).flatMap((t) => t.match(LINK) ?? []);
    return [...new Set(link.map((l) => indice.nota(note.risolvi(l, prima.file.path)?.path ?? "")))].filter(
      (n): n is Nota =>
        !!n && n.fm.genere !== "giocante" && ["personaggio", "luogo", "fazione", "oggetto"].includes(n.tipo),
    );
  }

  /** Che cosa può succedere nella prossima sessione: orologi, avversari, missioni e indizi alla portata del gruppo. */
  proposte(sessione: Nota, scene: string[], citate: Nota[] = []): Proposta<Nota>[] {
    const { indice, tempo } = this.p,
      out: Proposta<Nota>[] = [];
    const legate = (n: Nota, id: string, inversa = false) =>
      indice.legami(n).flatMap((l) => (l.relazione.id === id && l.inversa === inversa && !l.finito && l.altra) || []);
    const inGioco = legate(sessione, "in_gioco");
    for (const { nota, orologio: o } of tempo.daSeguire()) {
      // Senza presagi scritti il segno è generico: se di lei c'è già una scena, basta quella.
      if (!prossimo(o, nota.fm) && scene.some((s) => s.includes(`[[${nota.nome}]]`))) continue;
      // Un guaio di cui non si sono scritti i presagi resta un guaio: la scena dice solo che si fa sentire.
      const passo =
        prossimo(o, nota.fm) ||
        (o.passi ? "Un altro segno, più grave del precedente" : "Il primo segno che qualcosa non va");
      out.push({
        nota,
        perche: `orologio a ${o.passi} di ${o.totali}`,
        scena: `${passo} ([[${nota.nome}]])`,
        // Uno che sta per finire viene prima di tutto; uno appena partito, dopo le missioni.
        peso: 35 + (65 * o.passi) / o.totali,
      });
    }
    const contro = (n: Nota) => this.contro(n);
    for (const nota of indice.tutte()) {
      const mossa = testo(nota.fm.mossa) || inCorsoOra(nota.fm);
      if (mossa && !nota.fm.passi_totali && contro(nota))
        out.push({ nota, perche: "avversario del gruppo", scena: `${mossa} ([[${nota.nome}]])`, peso: 55 });
    }
    // Chi ha un conto aperto col gruppo passa alla ritorsione seguente, dalla più lieve alla più grave.
    for (const nota of indice.tutte()) {
      const colpo = contro(nota) && prossimaRitorsione(nota.fm);
      if (colpo) out.push({ nota, perche: "ritorsione", scena: `${colpo} ([[${nota.nome}]])`, peso: 58 });
    }
    // Un obiettivo a un passo dalla fine si comincia a vedere.
    for (const nota of indice.diTipo("fazione")) {
      const quasi = leggiRighe(nota.fm.progetti).find((r) => r.totali && !r.fatta && r.passi >= r.totali - 1);
      if (quasi)
        out.push({ nota, perche: "obiettivo quasi raggiunto", scena: `${quasi.testo} ([[${nota.nome}]])`, peso: 48 });
    }
    const { avventure } = this.p,
      attive = indice.alTavolo("missione").filter((n) => n.fm.status === "active");
    const pronte = (nota: Nota, peso: number) => {
      // Quelle già in scaletta lasciano il posto alle seguenti.
      const libere = leggiRighe(nota.fm.scene).filter(
        (r) => !r.fatta && !scene.some((s) => stessaScena(s, inScaletta(nota.nome, r.testo))),
      );
      for (const r of libere.slice(0, 2))
        out.push({
          nota,
          perche: "scena pronta",
          scena: inScaletta(nota.nome, r.testo),
          pronta: r.testo,
          peso,
        });
    };
    const ostacola = (nota: Nota, peso: number) => {
      for (const chi of legate(nota, "contro")) out.push({ nota: chi, perche: `contro ${nota.nome}`, scena: "", peso });
    };
    for (const nota of avventure.inCorso()) {
      if (avventure.giocata(nota)) out.push({ nota, perche: "scene concluse: esito da indicare", scena: "", peso: 78 });
      pronte(nota, 72);
      ostacola(nota, 54);
    }
    for (const nota of attive) {
      const quando = tempo.quanto(testo(nota.fm.entro));
      out.push({ nota, perche: `missione attiva${quando && `, scade ${quando}`}`, scena: "", peso: 70 });
      pronte(nota, 68);
      ostacola(nota, 56);
    }
    // Senza un'avventura in corso si può cominciare la prossima.
    if (!avventure.inCorso().some((n) => !avventure.giocata(n)))
      for (const nota of avventure.prossime().slice(0, 1))
        out.push({ nota, perche: "avventura pronta da cominciare", scena: "", peso: 60 });
    // Prima di essere attiva una missione va presentata: anche questo è un modo di cominciare una sessione.
    const daPresentare = indice
      .alTavolo("missione")
      .filter((n) => ["open", "hidden", ""].includes(testo(n.fm.status)) && !avventure.finita(avventure.di(n)))
      // Quelle che aspettano l'esito di un'altra, o che non si apriranno più, non si propongono.
      .filter((n) => this.p.missioni.sorte(n) === "aperta");
    for (const nota of daPresentare) {
      const sua = avventure.di(nota),
        prima = this.p.missioni.apertaDa(nota),
        // Quelle dell'avventura che si gioca prima delle altre.
        spinta = (sua?.fm.stato === "in corso" ? 14 : 0) + (prima ? 10 : 0);
      out.push({
        nota,
        perche: prima
          ? `si apre perché «${prima.nome}» è ${prima.fm.status === "done" ? "riuscita" : "fallita"}`
          : "missione da presentare al gruppo",
        scena: "",
        peso: (nota.fm.status === "open" ? 50 : 38) + spinta,
      });
      pronte(nota, 37 + spinta);
    }
    for (const nota of this.p.scontri.pronti(sessione))
      out.push({ nota, perche: "scontro ancora da giocare", scena: "", peso: 36 });
    // Dove sta il gruppo, e chi si trova lì.
    const luoghi = new Set(indice.gruppo().flatMap((n) => legate(n, "si_trova_in")));
    for (const luogo of luoghi) {
      out.push({ nota: luogo, perche: "il gruppo si trova qui", scena: "", peso: 65 });
      for (const nota of legate(luogo, "si_trova_in", true)) {
        if (nota.tipo === "personaggio" && nota.fm.genere !== "giocante")
          out.push({
            nota,
            perche: `si trova a ${luogo.nome}`,
            scena: "",
            peso: nota.fm.genere === "comparsa" ? 30 : 45,
          });
      }
    }
    // Se nessuno ha scritto dove sta il gruppo: i posti dell'ultima sessione, o all'inizio uno da cui cominciare.
    const ultima = this.precedente(sessione);
    const lasciati = !luoghi.size && ultima ? legate(ultima, "in_gioco").filter((n) => n.tipo === "luogo") : [];
    for (const nota of lasciati) out.push({ nota, perche: "luogo della sessione precedente", scena: "", peso: 65 });
    if (!luoghi.size && !lasciati.length)
      // Si comincia da dove c'è gente: un paese, non un regno intero né il fondo di un dungeon.
      for (const nota of indice
        .diTipo("luogo")
        .map((n) => ({
          n,
          lontano: SELVAGGI.includes(testo(n.fm.genere)) ? 2 : testo(n.fm.genere) === "regione" ? 1 : 0,
          abitanti: legate(n, "si_trova_in", true).length,
        }))
        .sort((a, b) => a.lontano - b.lontano || b.abitanti - a.abitanti)
        .slice(0, 2)
        .map((x) => x.n))
        out.push({ nota, perche: "luogo iniziale consigliato", scena: "", peso: 42 });
    for (const nota of indice.diTipo("personaggio"))
      if (nota.fm.genere === "antagonista") out.push({ nota, perche: "antagonista", scena: "", peso: 40 });
    const portano = new Set([...avventure.inCorso(), ...attive, ...daPresentare, ...inGioco]);
    for (const nota of indice.diTipo("segreto")) {
      if (nota.fm.svelato === true) continue;
      const di = legate(nota, "riguarda").find((x) => portano.has(x));
      out.push({
        nota,
        perche: di ? `segreto su ${di.nome}` : "segreto ancora da scoprire",
        scena: "",
        peso: di ? 46 : 34,
      });
    }
    for (const nota of indice.diTipo("indizio")) {
      if (nota.fm.svelato === true) continue;
      const verso = legate(nota, "porta_a").find((x) => portano.has(x));
      if (verso) out.push({ nota, perche: `indizio su ${verso.nome}`, scena: "", peso: 50 });
    }
    // Chi improvvisa non collega niente: contano i nomi scritti negli appunti dell'altra volta.
    // Gli ultimi nominati sono dove si è rimasti, e vengono prima di un antagonista qualsiasi.
    for (const nota of citate.slice(-RIMASTI))
      out.push({ nota, perche: "dalla sessione precedente", scena: "", peso: 51 });
    return scegliProposte(
      out.filter((x) => !nonCePiu(x.nota.fm.stato)),
      { note: new Set(inGioco), scene },
    );
  }

  /** Gli indizi che si possono trovare adesso: nel posto in cui si è, o su una missione accettata. */
  indiziVicini(s: Nota): { nota: Nota; perche: string }[] {
    const { indice, qui } = this.p,
      gia = new Set(qui.verso(s, "in_gioco")),
      posti = new Set([...gia].filter((n) => n.tipo === "luogo"));
    const luogo = qui.luogo();
    if (luogo) posti.add(luogo);
    return indice.diTipo("indizio").flatMap((nota) => {
      if (nota.fm.svelato === true || gia.has(nota)) return [];
      const dove = qui.verso(nota, "si_trova_in").find((n) => posti.has(n));
      if (dove) return [{ nota, perche: `a ${dove.nome}` }];
      // Se si sa che è altrove, qui non si trova.
      if (qui.verso(nota, "si_trova_in").length) return [];
      const su = qui.verso(nota, "porta_a").find((n) => n.tipo === "missione" && n.fm.status === "active" && !n.altrui);
      return su ? [{ nota, perche: `per ${su.nome}` }] : [];
    });
  }

  /** Chi i giocatori possono avere davanti: chi è fra le note utili, chi è nominato nelle scene, chi sta dove sono loro. */
  presenti(utili: Nota[], path: string, testi: string[]): Nota[] {
    const nominati = testi
      .flatMap((t) => t.match(LINK) ?? [])
      .flatMap((l) => this.p.indice.nota(this.p.note.risolvi(l, path)?.path ?? "") ?? []);
    const tutti = new Set([...utili, ...nominati, ...this.p.qui.intorno("personaggio")]);
    return [...tutti]
      .filter((n) => n.tipo === "personaggio" && n.fm.genere !== "giocante" && !nonCePiu(n.fm.stato))
      .slice(0, 8);
  }

  /** Ce l'ha col gruppo: per come lo guarda, o perché è nemico di uno di loro. */
  contro(n: Nota): boolean {
    if (nonCePiu(n.fm.stato)) return false;
    return (
      ["ostile", "diffidente"].includes(this.p.reputazione.di(n).valore) ||
      this.p.indice
        .legami(n)
        .some(
          (l) => l.relazione.id === "nemico_di" && !l.finito && l.altra?.fm.genere === "giocante" && !l.altra.altrui,
        )
    );
  }
  /** Chi ha un rapporto forte con un giocante: alleati, nemici, chi li comanda, chi è in debito. */
  rapporti(): { pg: Nota; altra: Nota; come: string; ostile: boolean }[] {
    const CONTANO = ["alleato_di", "nemico_di", "serve", "deve_a", "fa_parte_di", "ha_tradito", "caccia"];
    return this.p.indice.gruppo().flatMap((pg) =>
      this.p.indice.legami(pg).flatMap((l) =>
        l.altra &&
        !l.finito &&
        !nonCePiu(l.altra.fm.stato) &&
        CONTANO.includes(l.relazione.id) &&
        (l.altra.tipo === "fazione" || (l.altra.tipo === "personaggio" && l.altra.fm.genere !== "giocante"))
          ? [
              {
                pg,
                altra: l.altra,
                come: l.etichetta.toLowerCase(),
                ostile: ["nemico_di", "ha_tradito", "caccia"].includes(l.relazione.id),
              },
            ]
          : [],
      ),
    );
  }
  /** Un d6 per ogni rapporto: col 6 si fa vivo, col 5 anche, ma vuole qualcosa. */
  siFannoVivi() {
    // Anche con tanti rapporti, più di tre in una sessione non ci stanno: si pescano a caso.
    const inOrdineSparso = this.rapporti()
      .map((r) => ({ r, k: Math.random() }))
      .sort((a, b) => a.k - b.k)
      .map((x) => x.r);
    return inOrdineSparso
      .flatMap((r) => {
        const esito = siFaVivo(1 + Math.floor(Math.random() * 6));
        if (!esito) return [];
        const cosa = r.ostile
          ? esito === "aiuto"
            ? "commette un errore di cui approfittare"
            : "colpisce, ma si scopre"
          : esito === "aiuto"
            ? "offre un aiuto"
            : "offre un aiuto, e chiede qualcosa in cambio";
        return [{ ...r, scena: `[[${r.altra.nome}]] ${cosa} ([[${r.pg.nome}]])` }];
      })
      .slice(0, 3);
  }

  /** Che cosa è successo con questa nota: gli appunti, le scene fatte e i segreti svelati che la nominano. */
  async ricordi(n: Nota, tranne = ""): Promise<Ricordo[]> {
    const sessioni = this.p.indice
      .alTavolo("sessione")
      .filter((s) => s.file.path !== tranne && s.file !== n.file)
      .sort((a, b) => (numero(b.fm.numero) ?? 0) - (numero(a.fm.numero) ?? 0));
    const out: Ricordo[] = [];
    for (const sessione of sessioni) {
      const loro = lista(bloccoSano(await this.p.app.vault.cachedRead(sessione.file), "sessione").giocatori);
      const righe = [...(await this.successo(sessione)), ...loro.map((x) => `${LORO}${testo(x)}`)]
        .filter((r) =>
          (r.match(LINK) ?? []).some((l) => this.p.note.risolvi(l, sessione.file.path)?.path === n.file.path),
        )
        // «[[Agnese]]: chiede di tacere», letto nella nota di Agnese, è «chiede di tacere».
        .map((r) =>
          r.replace(/^\[\[([^\]|]+)[^\]]*\]\]: /, (x) =>
            this.p.note.risolvi(x, sessione.file.path)?.path === n.file.path ? "" : x,
          ),
        );
      if (righe.length) out.push({ sessione, righe });
    }
    return out;
  }

  /** Una riga nelle note rapide di una sessione. Chi ha già una nota diventa un link, così la ritrova «Al tavolo». */
  annota(s: Nota, riga: string) {
    return this.p.note.cambiaBlocco(s.file.path, "sessione", (d) =>
      aggiungi(d, "note", this.conLink(riga, s.file.path)),
    );
  }
  /** Quello che mandano i giocatori resta loro: sta a parte, e non entra nel riassunto se non ce lo si mette. */
  async daiGiocatori(s: Nota, incollato: string) {
    const righe = daChat(incollato).map((r) => this.conLink(r, s.file.path));
    if (!righe.length) return;
    await this.p.note.cambiaBlocco(s.file.path, "sessione", (d) => {
      const gia = lista(oggetto(d.toJS()).giocatori).map(testo);
      for (const x of new Set(righe)) if (!gia.includes(x)) aggiungi(d, "giocatori", x);
    });
  }
  private conLink(riga: string, da: string): string {
    const FUORI = ["sessione", "scontro", "tabella", "campagna", "mondo"];
    const note = this.p.indice.tutte().filter((n) => !FUORI.includes(n.tipo) && !n.altrui),
      gia = () => new Set((out.match(LINK) ?? []).map((l) => this.p.note.risolvi(l, da)?.path));
    let out = riga;
    const lega = (n: Nota | undefined, detto: string) => {
      if (n && !gia().has(n.file.path))
        out = mettiLink(out, detto, this.p.app.metadataCache.fileToLinktext(n.file, da));
    };
    for (const nome of nominati(
      riga,
      note.map((n) => n.nome),
    ))
      lega(
        note.find((n) => n.nome === nome),
        nome,
      );
    // Al tavolo si scrive «Tullia», non «Tullia Ferro».
    const persone = note.filter((n) => n.tipo === "personaggio");
    for (const [parola] of out.replace(LINK, "").matchAll(/\p{Lu}\p{Ll}{2,}/gu)) {
      const sue = persone.filter((n) => comeSiChiama(n.nome) === parola);
      if (sue.length === 1) lega(sue[0], parola);
    }
    return out;
  }
  /** Un nome scritto in fretta diventa una nota, già collegata a ogni riga che lo dice. Chi è una persona sta dove siete. */
  async nasce(s: Nota, nome: string, tipo: IdTipo) {
    const qui = tipo === "personaggio" ? this.p.qui.luogo() : null;
    await this.p.annulla.insieme(async () => {
      const f = await this.p.note.crea(tipo, nome, {
        ...(tipo === "personaggio" && { genere: "comparsa" }),
        ...(qui && { si_trova_in: [this.p.note.link(qui.file, "")] }),
      });
      if (!f) return;
      const meta = this.p.app.metadataCache.fileToLinktext(f, s.file.path);
      await this.p.note.cambiaBlocco(s.file.path, "sessione", (d) => {
        const dati = oggetto(d.toJS());
        for (const [k, campo] of [
          ["note", ""],
          ["giocatori", ""],
          ["scene", "testo"],
          ["segreti", "testo"],
        ] as const)
          lista(dati[k]).forEach((v, i) => {
            const intero = typeof v !== "object",
              prima = testo(intero ? v : oggetto(v)[campo]),
              dopo = mettiLink(prima, nome, meta);
            if (dopo !== prima) d.setIn(intero ? [k, i] : [k, i, campo], dopo);
          });
      });
    });
  }

  // La fase è solo la scheda aperta: resta su questo dispositivo, non nella nota.
  fase(path: string): Fase {
    const v: unknown = this.p.app.loadLocalStorage(`gdr-fase:${path}`);
    return v === "gioca" || v === "chiudi" ? v : "prepara";
  }
  ricordaFase(path: string, fase: Fase) {
    this.p.app.saveLocalStorage(`gdr-fase:${path}`, fase === "prepara" ? null : fase);
  }
}
