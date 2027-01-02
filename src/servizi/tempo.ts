/** @file Data del mondo, orologi e avanzamento del tempo. */
import { Notice } from "obsidian";
import { aggiungi } from "../cuore/blocchi";
import { conAnno, distanza, leggiData, scriviData, type Data } from "../cuore/calendario";
import type { IdRelazione } from "../cuore/entita";
import { ricorda } from "../cuore/meccaniche";
import { conMotivo } from "../cuore/modello";
import { compiuto, inCorso, leggiOrologio, MASSIMO, passaTempo, racconta, type Passaggio } from "../cuore/tempo";
import { lista, numero, perNome, testo, type Dati } from "../cuore/valori";
import {
  anni,
  chiudi,
  comincia,
  dubbi,
  esisteva,
  eta,
  inAnni,
  inCarica,
  leggiArco,
  periodo,
  type Arco,
  type Datata,
  type Dubbio,
  type Periodo,
} from "../cuore/vita";
import { Domanda } from "../finestre/domanda";
import { FinestraTempo } from "../finestre/tempo";
import type Nucleo from "../main";
import type { Legame, Nota } from "./indice";

/** Titolare di una carica o di un controllo nel tempo. */
export type Carica = { nota: Nota; arco: Arco; periodo: Periodo; legame: Legame };
export type NotaDatata = Nota & { data: string; scade: boolean; cosa?: string; campo?: string; anni?: number };

export class Tempo {
  constructor(private p: Nucleo) {}
  private get c() {
    return this.p.config.calendario;
  }

  /** Data corrente in giorni; `null` se non impostata. */
  oggi(): number | null {
    const d = leggiData(this.c, this.p.dati.oggi);
    return d?.precisione === "giorno" ? d.giorno : null;
  }
  /** Imposta la data corrente. `false` se non è valida per il calendario. */
  async decidi(scritta: string): Promise<boolean> {
    const d = leggiData(this.c, conAnno(this.c, scritta, this.oggi()));
    if (d?.precisione !== "giorno") return false;
    this.p.dati.oggi = scriviData(this.c, d.giorno);
    await this.p.campagne.segnaOggi();
    await this.p.salva();
    return true;
  }
  /** Data di una nota, completata con l'anno se omesso. */
  conAnno(scritta: string, campo: string): string {
    return conAnno(this.c, scritta, this.oggi(), campo === "scadenza");
  }
  /** Indica se il testo è una data valida del calendario. */
  riconosce(scritta: string): boolean {
    return leggiData(this.c, scritta) !== null;
  }
  /** Esempio di data valida, nel calendario del mondo e vicina all'anno corrente. */
  esempio(): string {
    const anno = /-?\d+$/.exec(this.p.dati.oggi)?.[0] ?? this.p.azgaar.registro?.anno ?? 1021;
    return `12 ${this.c.mesi[Math.min(2, this.c.mesi.length - 1)]!.nome} ${anno}`;
  }
  /** Formato: «fra 3 giorni»; vuoto se la data non è valida o manca quella corrente. */
  quanto(scritta: string): string {
    const d = leggiData(this.c, scritta);
    const oggi = this.oggi();
    return d && oggi !== null ? distanza(this.c, d, oggi) : "";
  }

  /** Giorno assoluto di una data, per gli ordinamenti; le date non valide precedono le altre. */
  giorno = (scritta: string): number => leggiData(this.c, scritta)?.giorno ?? -Infinity;

  private arco(n: Nota): Arco {
    return leggiArco(this.c, n.fm, this.p.config.tipo(n.tipo)?.vita ?? null);
  }
  private get adessoData() {
    const giorno = this.oggi();
    return giorno === null ? null : ({ giorno, precisione: "giorno" } as const);
  }
  /** Età o durata, con l'indicazione della conclusione; vuoto se non determinabile. */
  anni(n: Nota): { quanti: string; finito: boolean } | null {
    const a = this.arco(n),
      quanti = eta(this.c, a, this.adessoData);
    if (quanti === null) return null;
    return {
      quanti: inAnni(quanti),
      finito: !!a.fine && (!this.adessoData || a.fine.giorno <= this.adessoData.giorno),
    };
  }
  /** Date di inizio e fine da includere nella cronologia. I tipi con una data propria sono già compresi. */
  vite(): NotaDatata[] {
    return this.p.indice.tutte().flatMap((n) => {
      const t = this.p.config.tipo(n.tipo);
      if (!t?.vita || t.data) return [];
      const { inizio, fine } = t.vita;
      return [inizio, fine].flatMap((k) => {
        const data = k ? testo(n.fm[k]) : "",
          cosa = t.campi.find((c) => c.chiave === k)?.etichetta.toLowerCase() ?? "";
        return data && this.riconosce(data) ? [{ ...n, data, scade: false, cosa, campo: k }] : [];
      });
    });
  }
  /** Titolari in ordine cronologico: `guida` per una fazione, `controlla` per un luogo. */
  cariche(n: Nota, relazione: IdRelazione): Carica[] {
    const giorno = (x: Carica) =>
      leggiData(this.c, x.periodo.dal)?.giorno ?? leggiData(this.c, x.periodo.al)?.giorno ?? Infinity;
    return this.p.indice
      .legami(n)
      .flatMap((l) =>
        l.relazione.id === relazione && l.inversa && l.altra
          ? [{ nota: l.altra, arco: this.arco(l.altra), periodo: periodo(l.motivo), legame: l }]
          : [],
      )
      .sort((a, b) => Number(b.legame.finito) - Number(a.legame.finito) || giorno(a) - giorno(b));
  }
  /** Registra un passaggio di carica alla data corrente. */
  async subentra(n: Nota, relazione: IdRelazione, chi: Nota) {
    const r = this.p.config.modello.relazioni.find((x) => x.id === relazione);
    if (!r) return;
    if (this.cariche(n, relazione).some((x) => x.nota.file === chi.file)) {
      new Notice(`«${chi.nome}» è già in elenco: per un nuovo periodo modificare il suo dettaglio.`);
      return;
    }
    const oggi = this.p.dati.oggi,
      prima = this.cariche(n, relazione).filter((x) => !x.legame.finito);
    await this.p.annulla.insieme(async () => {
      for (const x of prima) {
        // Se il titolare precedente è morto, la fine corrisponde alla data di morte.
        const vita = this.p.config.tipo(x.nota.tipo)?.vita,
          fine = x.arco.fine && this.adessoData && x.arco.fine.giorno < this.adessoData.giorno && vita;
        await this.p.legami.motiva(x.legame, chiudi(x.legame.motivo, fine ? testo(x.nota.fm[fine.fine]) : oggi));
      }
      await this.p.note.cambiaFm(chi.file, (fm) => {
        fm[relazione] = [...lista(fm[relazione]), conMotivo(this.p.note.link(n.file, chi.file.path), comincia(oggi))];
      });
    });
  }
  /** Luogo e luoghi che lo contengono, dal più vicino. */
  private attornoA(luogo: Nota): Nota[] {
    const r = this.p.config.modello.relazioni.find((x) => x.id === "si_trova_in");
    return [luogo, ...(r ? this.p.indice.catena(luogo, r) : [])];
  }
  /** Controllo di un luogo o dei luoghi che lo contengono, di dimensione inferiore a `fino`. */
  padroni = (luogo: Nota, fino: Nota): Carica[] => this.padroniPerPosto(luogo, fino).flat();
  private padroniPerPosto(luogo: Nota, fino: Nota): Carica[][] {
    const giro = this.attornoA(luogo),
      k = giro.findIndex((x) => x.file === fino.file);
    return (k < 0 ? giro : giro.slice(0, k)).map((x) => this.cariche(x, "controlla"));
  }
  /**
   * Controllo di un luogo a una data, o a quella corrente. In assenza di un controllo diretto vale quello del luogo
   * superiore.
   */
  padrone(luogo: Nota, fino: Nota, d: Data | null): Nota | null {
    if (d && esisteva(this.c, this.arco(luogo), d) === "no") return null;
    for (const chi of this.padroniPerPosto(luogo, fino)) {
      // Con più titolari nello stesso anno prevale l'ultimo.
      const uno = (d ? inCarica(this.c, chi, d) : chi.filter((x) => !x.legame.finito)).at(-1);
      if (uno) return uno.nota;
    }
    return null;
  }
  /** Date di fondazione, fine e cambio di controllo di un luogo. */
  passaggi(luogo: Nota, fino: Nota): Data[] {
    const a = this.arco(luogo);
    return [
      a.inizio,
      a.fine,
      ...this.padroni(luogo, fino).flatMap((x) => [leggiData(this.c, x.periodo.dal), leggiData(this.c, x.periodo.al)]),
    ].filter((d): d is Data => !!d);
  }
  /** Stato del mondo a una data: persone, età, cariche. */
  nel(d: Data) {
    const senza = new Map<string, number>(),
      vivi = (tipo: string) =>
        this.p.indice.tutte().flatMap((nota) => {
          if (nota.tipo !== tipo) return [];
          const arco = this.arco(nota),
            come = esisteva(this.c, arco, d);
          if (come === "forse") senza.set(tipo, (senza.get(tipo) ?? 0) + 1);
          return come === "si" ? [{ nota, arco, anni: anni(this.c, arco.inizio, d) }] : [];
        }),
      vecchi = <T extends { nota: Nota; anni: number | null }>(xx: T[]) =>
        xx.sort((a, b) => (b.anni ?? -1) - (a.anni ?? -1) || perNome(a.nota, b.nota));
    const fazioni = this.p.indice
      .tutte()
      .filter((n) => n.tipo === "fazione" && esisteva(this.c, this.arco(n), d) !== "no")
      .map((nota) => ({
        nota,
        anni: anni(this.c, this.arco(nota).inizio, d),
        guida: inCarica(this.c, this.cariche(nota, "guida"), d),
      }))
      // Le fazioni prive di date e di guida nota sono omesse.
      .filter((x) => x.anni !== null || x.guida.length);
    const personaggi = vecchi(vivi("personaggio")),
      luoghi = vecchi(vivi("luogo")).map((x) => ({
        ...x,
        di: inCarica(this.c, this.cariche(x.nota, "controlla"), d),
      })),
      epoche = vivi("epoca").map((x) => x.nota);
    return { epoche, fazioni: vecchi(fazioni), personaggi, luoghi, senza };
  }
  /** Date in contraddizione, per l'intero mondo o per una nota. */
  dubbi(di?: Nota): (Dubbio<Nota & Datata> & { chiave: string })[] {
    const tutte = new Map<string, Nota & Datata>(),
      carta = (n: Nota) => {
        const gia = tutte.get(n.file.path);
        if (gia) return gia;
        const t = this.p.config.tipo(n.tipo),
          una = n.tipo === "evento" && n.fm.genere !== "ricorrenza" && t?.data,
          x = { ...n, arco: this.arco(n), quando: una ? leggiData(this.c, n.fm[una]) : null, legami: [] };
        tutte.set(n.file.path, x);
        return x;
      };
    const datata = (x: Datata) => !!(x.arco.inizio || x.arco.fine || x.quando),
      vicine = di ? [di, ...this.p.indice.legami(di).flatMap((l) => l.altra ?? [])] : this.p.indice.tutte();
    const da = [...new Set(vicine)]
      .map((n) => ({ n, x: carta(n) }))
      .filter(({ x }) => datata(x))
      .map(({ n, x }) => {
        x.legami = this.p.indice.legami(n).flatMap((l) => {
          if (!l.altra || l.inversa) return [];
          const { dal, al } = periodo(l.motivo);
          return [
            {
              id: l.relazione.id,
              altra: carta(l.altra),
              ...((dal || al) && { durata: { inizio: leggiData(this.c, dal), fine: leggiData(this.c, al) } }),
            },
          ];
        });
        return x;
      });
    return dubbi(this.c, da, this.adessoData)
      .filter((d) => !di || d.note.some((n) => n.file.path === di.file.path))
      .map((d) => ({ ...d, chiave: [...d.note.map((n) => n.file.path), d.testo].join("|") }))
      .filter((d) => !this.p.dati.dateBuone.includes(d.chiave));
  }
  /** Ignora un'incongruenza confermata dall'utente. */
  async vaBene(chiave: string) {
    this.p.dati.dateBuone = [...this.p.dati.dateBuone, chiave];
    await this.p.salva();
  }

  /**
   * Indica se la data è iniziata; per una data parziale vale il primo giorno. `true` in assenza della data corrente.
   */
  successo(scritta: string): boolean {
    const d = leggiData(this.c, scritta),
      oggi = this.oggi();
    return !!d && (oggi === null || d.giorno <= oggi);
  }
  /** Indica se la data è trascorsa; `true` se non riconosciuta o in assenza della data corrente. */
  passata(scritta: string): boolean {
    const d = leggiData(this.c, scritta),
      oggi = this.oggi();
    return !d || oggi === null || d.giorno <= oggi;
  }

  /** Riferimento temporale di un nuovo evento: data del mondo o sessione. */
  adesso(): string {
    return this.p.dati.oggi || this.p.indice.ultimaSessione()?.nome || "";
  }
  /** Giorni mancanti alla data indicata; 0 se trascorsa o non determinabile. */
  mancano(scritta: string): number {
    const d = leggiData(this.c, scritta),
      oggi = this.oggi();
    return d?.precisione === "giorno" && oggi !== null ? Math.max(0, d.giorno - oggi) : 0;
  }
  /** `giorni`: durata proposta. `perche`: motivazione. */
  chiedi(giorni = 1, perche = "") {
    new FinestraTempo(this.p, giorni, perche).open();
  }
  /** Anteprima degli effetti, senza scritture. */
  prova(giorni: number): Passaggio<NotaDatata> | null {
    const oggi = this.oggi();
    if (oggi === null) return null;
    // Gli orologi del mondo non avanzano per i giorni già trascorsi in un'altra campagna.
    const vissuto = this.vissuto() ?? oggi;
    // Sono considerate solo le note attive: missioni aperte e scadenze non soddisfatte.
    const chiusa = (n: Nota) => n.tipo === "sessione" || ["done", "failed"].includes(testo(n.fm.status));
    const datate = new Map<string, NotaDatata>(this.p.indice.nelTempo().map((n) => [n.file.path, n]));
    for (const { nota } of this.p.indice.orologi())
      if (!datate.has(nota.file.path)) datate.set(nota.file.path, { ...nota, data: "", scade: false });
    for (const nota of this.p.indice.diTipo("fazione"))
      if (!datate.has(nota.file.path)) datate.set(nota.file.path, { ...nota, data: "", scade: false });
    for (const { nota, data } of this.daPagare())
      datate.set(nota.file.path, { ...nota, data, scade: false, cosa: "da pagare" });
    const note = [...datate.values()].filter((n) => !chiusa(n) && !n.altrui),
      fine = oggi + giorni;
    const tutto = passaTempo(this.c, note, oggi, fine);
    if (vissuto <= oggi) return tutto;
    const nostre = (n: NotaDatata) => lista(n.fm.campagna).length > 0;
    const mondo = passaTempo(
      this.c,
      note.filter((n) => !nostre(n)),
      vissuto,
      fine,
    );
    return {
      ...tutto,
      mosse: [...tutto.mosse.filter((m) => nostre(m.nota)), ...mondo.mosse],
      avviati: [...tutto.avviati.filter(nostre), ...mondo.avviati],
      obiettivi: [...tutto.obiettivi.filter((o) => nostre(o.nota)), ...mondo.obiettivi],
    };
  }
  /** Data raggiunta da un'altra campagna, se successiva a quella corrente. */
  vissuto(): number | null {
    const oggi = this.oggi();
    return oggi === null ? null : (this.p.campagne.oltre(oggi)[0]?.giorno ?? null);
  }
  /** Data di riferimento di un orologio; per il mondo, quella della campagna più avanzata. */
  segno(n: Nota): string {
    return lista(n.fm.campagna).length ? this.p.dati.oggi : this.p.campagne.finDove();
  }
  /** Avanza la data e gli orologi. Restituisce il resoconto. */
  async passa(giorni: number): Promise<string[]> {
    const oggi = this.oggi();
    const p = this.prova(giorni);
    if (oggi === null || !p) return [];
    for (const m of p.mosse)
      await this.p.note.aggiorna(m.nota.file, (fm) => {
        fm.passi = m.a;
        fm.mosso_il = m.mosso_il;
      });
    for (const n of p.avviati)
      await this.p.note.aggiorna(n.file, (fm) => {
        fm.mosso_il = this.segno(n);
      });
    for (const o of p.obiettivi)
      await this.p.note.aggiorna(o.nota.file, (fm) => {
        fm.progetti = o.righe;
        for (const m of o.mossi) if (m.a >= m.totali) ricorda(fm, o.turno_il, `obiettivo raggiunto, ${m.testo}`);
        fm.turno_il = o.turno_il;
      });
    this.p.dati.oggi = scriviData(this.c, oggi + giorni);
    await this.p.campagne.segnaOggi();
    await this.p.salva();
    return racconta(this.c, p);
  }
  /** Aggiunge il resoconto alle note dell'ultima sessione. */
  async annota(righe: string[], giorni: number) {
    const s = this.p.indice.ultimaSessione();
    if (!s || !righe.length) return;
    const testa = `**Passano ${giorni} ${giorni === 1 ? "giorno" : "giorni"}: è il ${this.p.dati.oggi}.**`;
    await this.p.note.aggiornaBlocco(s.file.path, "sessione", (d) =>
      aggiungi(d, "note", [testa, ...righe].join("\n\n")),
    );
    new Notice(`Scritto negli appunti di «${s.nome}».`);
  }

  /** Rifugi con mantenimento periodico e data del pagamento successivo. */
  daPagare(): { nota: Nota; giorno: number; data: string; detto: string }[] {
    const oggi = this.oggi();
    return this.p.indice.alTavolo("luogo").flatMap((nota) => {
      const ogni = Math.floor(numero(nota.fm.pagare_ogni) ?? 0),
        ultimo = leggiData(this.c, nota.fm.pagato_il);
      if (nota.fm.genere !== "rifugio" || ogni <= 0 || ultimo?.precisione !== "giorno") return [];
      const giorno = ultimo.giorno + ogni;
      const data = scriviData(this.c, giorno),
        detto = `${oggi !== null && giorno < oggi ? "mantenimento scaduto" : "da pagare"} ${this.quanto(data)}`;
      return [{ nota, giorno, data, detto }];
    });
  }

  // --- Orologi ---
  /** Orologi da mostrare. A fine sessione comprende quelli completati e privi di conseguenze. */
  daSeguire(ancheCompiuti = false) {
    const conSeguito = (n: Nota) => this.p.indice.legami(n).some((l) => l.relazione.id === "causa" && !l.inversa);
    return this.p.indice
      .orologi()
      .filter(({ nota, orologio: o }) => inCorso(o) || (ancheCompiuti && compiuto(o) && !conSeguito(nota)));
  }
  /** Modifica manuale di un passo. */
  async muovi(n: Nota, verso: 1 | -1) {
    await this.cambia(n, (fm) => {
      const o = leggiOrologio(fm);
      if (!o) return;
      fm.passi = Math.min(o.totali, Math.max(0, o.passi + verso));
      if (o.ogni && this.p.dati.oggi) fm.mosso_il = this.segno(n);
    });
  }
  /** Imposta il numero di passi; 0 rimuove l'orologio e conserva i presagi. */
  async passi(n: Nota, totali: number) {
    await this.cambia(n, (fm) => {
      const giusti = Math.min(MASSIMO, Math.max(0, Math.floor(totali)));
      if (!giusti) {
        for (const k of ["passi", "passi_totali", "ogni", "mosso_il", "fermato"]) delete fm[k];
        return;
      }
      fm.passi_totali = giusti;
      fm.passi = Math.min(giusti, leggiOrologio(fm)?.passi ?? 0);
    });
  }
  async presagio(n: Nota, i: number, scritto: string) {
    await this.cambia(n, (fm) => {
      const tutti = lista(fm.presagi).map(testo);
      while (tutti.length <= i) tutti.push("");
      tutti[i] = scritto;
      while (tutti.length && !tutti.at(-1)) tutti.pop();
      if (tutti.length) fm.presagi = tutti;
      else delete fm.presagi;
    });
  }
  /** Intervallo di avanzamento automatico in giorni; 0 per l'avanzamento manuale. */
  async ogni(n: Nota, giorni: number) {
    await this.cambia(n, (fm) => {
      if (giorni > 0) {
        fm.ogni = Math.floor(giorni);
        if (this.p.dati.oggi) fm.mosso_il = this.segno(n);
      } else {
        delete fm.ogni;
        delete fm.mosso_il;
      }
    });
  }
  /** Interrompe o riprende l'orologio. */
  async ferma(n: Nota, si: boolean) {
    await this.cambia(n, (fm) => {
      if (si) fm.fermato = true;
      else delete fm.fermato;
    });
  }
  chiediConseguenza(n: Nota) {
    const fai = (nome: string) => void this.conseguenza(n, nome);
    new Domanda(
      this.p.app,
      `«${n.nome}» è completato. Indicare l'evento conseguente.`,
      "Titolo dell'evento",
      "Crea l'evento",
      fai,
    ).open();
  }
  /** Crea un nuovo evento collegato all'orologio completato. */
  async conseguenza(n: Nota, nome: string) {
    const f = await this.p.note.crea("evento", nome, { quando: this.p.dati.oggi });
    if (!f) return;
    const relazione = this.p.config.modello.relazioni.find((r) => r.id === "causa");
    if (relazione?.da.includes(n.tipo))
      await this.p.legami.lega(n, { file: f, nome: f.basename, tipo: "evento", fm: {} }, { relazione, inversa: false });
    await this.p.note.apri(f);
  }
  private cambia(n: Nota, fn: (fm: Dati) => void) {
    return this.p.note.cambiaFm(n.file, fn);
  }
}
