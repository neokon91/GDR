/** @file Gestione delle sessioni: creazione, preparazione, proposte e appunti. */
import { stringify } from "yaml";
import { aggiungi, bloccoSano } from "../cuore/blocchi";
import { nonCePiu } from "../cuore/conseguenze";
import type { IdTipo } from "../cuore/entita";
import { leggiRighe, scriviRiga, siFaVivo, type Riga } from "../cuore/meccaniche";
import { comeSiChiama } from "../cuore/nomi";
import { type Proposta } from "../cuore/proposte";
import { mettiLink, nominati } from "../cuore/ricerca";
import { daChat, inSospeso, voci, type Sospeso } from "../cuore/sessione";
import { inScaletta, senzaNota, stessaScena } from "../cuore/trama";
import { lista, numero, oggetto, testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Guadagni } from "./chiusure";
import type { Nota } from "./indice";
import { Proposte } from "./proposte";

export type InSospeso = {
  testo: string;
  che: string;
  scena: boolean;
  da: Nota;
  /** Proviene dalla sessione immediatamente precedente. */
  ultima: boolean;
  /** Indizio o segreto con una nota propria. */
  nota: Nota | null;
};
export type Ricordo = { sessione: Nota; righe: string[] };
/** Prefisso delle righe dei giocatori, se mostrate insieme a quelle del master. */
const LORO = "Dai giocatori: ";
const LINK = /\[\[[^\]]+\]\]/g;
export type Fase = "prepara" | "gioca" | "chiudi";
type Resto = { scene: { testo: string }[]; segreti: { testo: string }[] };

export class Sessioni {
  constructor(private p: Nucleo) {}

  /** Sessioni precedenti, dalla più recente. */
  precedenti(sessione: Nota): Nota[] {
    const suo = numero(sessione.fm.numero) ?? Infinity;
    return this.p.indice
      .alTavolo("sessione")
      .filter((n) => n.file !== sessione.file && (numero(n.fm.numero) ?? 0) < suo)
      .sort((a, b) => (numero(b.fm.numero) ?? 0) - (numero(a.fm.numero) ?? 0));
  }
  precedente = (sessione: Nota): Nota | null => this.precedenti(sessione)[0] ?? null;

  /** Elementi rimasti aperti e ricompense della sessione precedente. */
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
    // Una scena può essere stata contrassegnata direttamente nell'avventura.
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
  /** Indica se la sessione contiene scene giocate, segreti rivelati o appunti. */
  async successo(s: Nota): Promise<string[]> {
    const dati = bloccoSano(await this.p.app.vault.cachedRead(s.file), "sessione");
    const fatte = [...voci(dati.scene, "fatta"), ...voci(dati.segreti, "svelato")].filter((v) => v.si);
    return [...new Set([...fatte.map((v) => v.testo), ...lista(dati.note).map(testo)])].filter(Boolean);
  }

  /** Crea una sessione nella fase di gioco senza aprirla. */
  async improvvisa(): Promise<Nota | null> {
    const f = await this.crea();
    if (!f) return null;
    this.ricordaFase(f.path, "gioca");
    return { file: f, nome: f.basename, tipo: "sessione", fm: {} };
  }
  /** Crea la sessione successiva nella fase di preparazione. `resto`: elementi rimasti aperti. */
  async nuova(resto?: Resto, avventura?: Nota) {
    const prima = this.p.indice.ultimaSessione(),
      f = await this.crea(resto, avventura);
    if (!f) return;
    this.ricordaFase(f.path, "prepara");
    // Riutilizza la scheda della sessione precedente.
    await this.p.note.apriAlPostoDi(prima?.file.path ?? "", f);
  }
  private crea(resto: Resto = { scene: [], segreti: [] }, avventura?: Nota) {
    const n = Math.max(0, ...this.p.indice.alTavolo("sessione").map((s) => numero(s.fm.numero) ?? 0)) + 1;
    const d: Dati = {};
    if (resto.scene.length) d.scene = resto.scene.map((v) => ({ testo: senzaNota(v.testo), fatta: false }));
    if (resto.segreti.length) d.segreti = resto.segreti.map((v) => ({ testo: v.testo, svelato: false }));
    const corpo = Object.keys(d).length ? stringify(d, { lineWidth: 0 }) : "";
    // Con più campagne il nome include quello della campagna.
    const campagna = this.p.campagne.tutte().length > 1 ? this.p.campagne.attiva() : null;
    const nome = campagna ? `${campagna.nome}, sessione ${n}` : `Sessione ${n}`;
    // Con una sola avventura attiva la sessione vi è associata.
    const inCorso = this.p.avventure.inCorso(),
      sua = avventura ?? (inCorso.length === 1 ? inCorso[0] : undefined);
    const props = {
      numero: n,
      quando: this.p.dati.oggi,
      ...(sua && { avventura: [this.p.note.link(sua.file, "")] }),
    };
    return this.p.note.crea("sessione", nome, props, corpo);
  }

  /** Contrassegna la scena anche nell'avventura o missione di origine. */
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

  /** Note citate nella sessione precedente. */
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

  /** Eventi proposti: orologi, avversari, missioni e indizi pertinenti al gruppo. */
  proposte(sessione: Nota, scene: string[], citate: Nota[] = []): Proposta<Nota>[] {
    return new Proposte(this.p, sessione, scene).tutte(citate);
  }

  /** Indizi disponibili nel luogo corrente o relativi a una missione accettata. */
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
      // Esclude gli indizi collocati altrove.
      if (qui.verso(nota, "si_trova_in").length) return [];
      const su = qui.verso(nota, "porta_a").find((n) => n.tipo === "missione" && n.fm.status === "active" && !n.altrui);
      return su ? [{ nota, perche: `per ${su.nome}` }] : [];
    });
  }

  /** Personaggi disponibili: note utili, nomi citati nelle scene, presenti nel luogo. */
  presenti(utili: Nota[], path: string, testi: string[]): Nota[] {
    const nominati = testi
      .flatMap((t) => t.match(LINK) ?? [])
      .flatMap((l) => this.p.indice.nota(this.p.note.risolvi(l, path)?.path ?? "") ?? []);
    const tutti = new Set([...this.p.indice.compagni(), ...utili, ...nominati, ...this.p.qui.intorno("personaggio")]);
    return [...tutti]
      .filter((n) => n.tipo === "personaggio" && n.fm.genere !== "giocante" && !nonCePiu(n.fm.stato))
      .slice(0, 8);
  }

  /** Avversari del gruppo, per atteggiamento o relazione. */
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
  /** Note con una relazione significativa con un personaggio giocante. */
  rapporti(): { pg: Nota; altra: Nota; come: string; ostile: boolean }[] {
    const CONTANO = ["alleato_di", "nemico_di", "serve", "deve_a", "fa_parte_di", "ha_tradito", "caccia"];
    return this.p.indice.gruppo().flatMap((pg) =>
      this.p.indice.legami(pg).flatMap((l) =>
        l.altra &&
        !l.finito &&
        !nonCePiu(l.altra.fm.stato) &&
        l.altra.fm.compagno !== true &&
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
  /** Un d6 per relazione: con 6 prende contatto, con 5 chiede qualcosa in cambio. */
  siFannoVivi() {
    // Limita a tre i contatti per sessione, scelti casualmente.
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

  /** Riferimenti alla nota in appunti, scene giocate e segreti rivelati. */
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
        // Omette il nome della nota corrente dall'inizio della riga.
        .map((r) =>
          r.replace(/^\[\[([^\]|]+)[^\]]*\]\]: /, (x) =>
            this.p.note.risolvi(x, sessione.file.path)?.path === n.file.path ? "" : x,
          ),
        )
        .map((r) => r.replace(/\*\*/g, ""));
      if (righe.length) out.push({ sessione, righe });
    }
    return out;
  }

  /** Aggiunge una riga agli appunti. I nomi delle note esistenti sono convertiti in collegamenti. */
  annota(s: Nota, riga: string) {
    return this.p.note.cambiaBlocco(s.file.path, "sessione", (d) =>
      aggiungi(d, "note", this.conLink(riga, s.file.path)),
    );
  }
  /** I contributi dei giocatori sono separati ed esclusi dal riassunto, salvo inclusione esplicita. */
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
    // Riconosce i nomi parziali: «Tullia» per «Tullia Ferro».
    const persone = note.filter((n) => n.tipo === "personaggio");
    for (const [parola] of out.replace(LINK, "").matchAll(/\p{Lu}\p{Ll}{2,}/gu)) {
      const sue = persone.filter((n) => comeSiChiama(n.nome) === parola);
      if (sue.length === 1) lega(sue[0], parola);
    }
    return out;
  }
  /**
   * Crea una nota da un nome citato e la collega alle righe che lo contengono. I personaggi sono associati al luogo
   * corrente.
   */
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

  // La fase corrente è uno stato locale, non salvato nella nota.
  fase(path: string): Fase {
    const v: unknown = this.p.app.loadLocalStorage(`gdr-fase:${path}`);
    return v === "gioca" || v === "chiudi" ? v : "prepara";
  }
  ricordaFase(path: string, fase: Fase) {
    this.p.app.saveLocalStorage(`gdr-fase:${path}`, fase === "prepara" ? null : fase);
  }
}
