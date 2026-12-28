// TEMPO: che giorno è nel mondo, gli orologi, e che cosa si muove quando i giorni passano.
import { Notice } from "obsidian";
import { conAnno, distanza, leggiData, scriviData } from "../cuore/calendario";
import { dubbi, eta, inAnni, leggiArco, type Arco, type Datata, type Dubbio } from "../cuore/vita";
import { compiuto, inCorso, leggiOrologio, MASSIMO, passaTempo, racconta, type Passaggio } from "../cuore/tempo";
import { ricorda } from "../cuore/meccaniche";
import { aggiungi } from "../cuore/blocchi";
import { lista, numero, testo, type Dati } from "../cuore/valori";
import { Domanda } from "../finestre/domanda";
import { FinestraTempo } from "../finestre/tempo";
import type Nucleo from "../main";
import type { Nota } from "./indice";

export type NotaDatata = Nota & { data: string; scade: boolean; cosa?: string; anni?: number };

export class Tempo {
  constructor(private p: Nucleo) {}
  private get c() {
    return this.p.config.calendario;
  }

  /** Oggi, contato in giorni; null finché nessuno l'ha detto. */
  oggi(): number | null {
    const d = leggiData(this.c, this.p.dati.oggi);
    return d?.precisione === "giorno" ? d.giorno : null;
  }
  /** Dice che giorno è. False se la data non è di questo calendario. */
  async decidi(scritta: string): Promise<boolean> {
    const d = leggiData(this.c, conAnno(this.c, scritta, this.oggi()));
    if (d?.precisione !== "giorno") return false;
    this.p.dati.oggi = scriviData(this.c, d.giorno);
    await this.p.campagne.segnaOggi();
    await this.p.salva();
    return true;
  }
  /** La data di una nota, con l'anno se non l'ha scritto. */
  conAnno(scritta: string, campo: string): string {
    return conAnno(this.c, scritta, this.oggi(), campo === "entro");
  }
  /** Se è una data di questo calendario. */
  riconosce(scritta: string): boolean {
    return leggiData(this.c, scritta) !== null;
  }
  /** Una data scritta bene, coi mesi di questo mondo e intorno all'anno in corso. */
  esempio(): string {
    const anno = /-?\d+$/.exec(this.p.dati.oggi)?.[0] ?? "1021";
    return `12 ${this.c.mesi[Math.min(2, this.c.mesi.length - 1)]!.nome} ${anno}`;
  }
  /** «fra 3 giorni»; vuoto se la data non si riconosce, o se non si sa che giorno è. */
  quanto(scritta: string): string {
    const d = leggiData(this.c, scritta);
    const oggi = this.oggi();
    return d && oggi !== null ? distanza(this.c, d, oggi) : "";
  }

  private arco(n: Nota): Arco {
    return leggiArco(this.c, n.fm, this.p.config.tipo(n.tipo)?.vita ?? null);
  }
  private get adessoData() {
    const giorno = this.oggi();
    return giorno === null ? null : ({ giorno, precisione: "giorno" } as const);
  }
  /** Gli anni di qualcuno o di qualcosa, e se sono finiti; vuoto se non si può dire. */
  anni(n: Nota): { quanti: string; finito: boolean } | null {
    const a = this.arco(n),
      quanti = eta(this.c, a, this.adessoData);
    if (quanti === null) return null;
    return {
      quanti: inAnni(quanti),
      finito: !!a.fine && (!this.adessoData || a.fine.giorno <= this.adessoData.giorno),
    };
  }
  /** Inizi e fini come momenti della cronologia: una nascita, una fondazione. I tipi che hanno già una data ci sono da sé. */
  vite(): NotaDatata[] {
    return this.p.indice.tutte().flatMap((n) => {
      const t = this.p.config.tipo(n.tipo);
      if (!t?.vita || t.data) return [];
      const { inizio, fine } = t.vita;
      return [inizio, fine].flatMap((k) => {
        const data = k ? testo(n.fm[k]) : "",
          cosa = t.campi.find((c) => c.chiave === k)?.etichetta.toLowerCase() ?? "";
        return data && this.riconosce(data) ? [{ ...n, data, scade: false, cosa }] : [];
      });
    });
  }
  /** Le date che si contraddicono: in tutto il mondo, o solo quelle che toccano una nota. */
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
        x.legami = this.p.indice
          .legami(n)
          .flatMap((l) => (l.altra && !l.inversa ? [{ id: l.relazione.id, altra: carta(l.altra) }] : []));
        return x;
      });
    return dubbi(this.c, da, this.adessoData)
      .filter((d) => !di || d.note.some((n) => n.file.path === di.file.path))
      .map((d) => ({ ...d, chiave: [...d.note.map((n) => n.file.path), d.testo].join("|") }))
      .filter((d) => !this.p.dati.dateBuone.includes(d.chiave));
  }
  /** Va bene così: è un non morto, un viaggio nel tempo, una leggenda. */
  async vaBene(chiave: string) {
    this.p.dati.dateBuone = [...this.p.dati.dateBuone, chiave];
    await this.p.salva();
  }

  /** Se è già passata. Una data che non si riconosce, o senza un oggi, vale come passata: chi scrive «fino a» parla di prima. */
  passata(scritta: string): boolean {
    const d = leggiData(this.c, scritta),
      oggi = this.oggi();
    return !d || oggi === null || d.giorno <= oggi;
  }

  /** Come si data una cosa che succede adesso: il giorno nel mondo, o la sessione se non si sa. */
  adesso(): string {
    return this.p.dati.oggi || this.p.indice.ultimaSessione()?.nome || "";
  }
  /** `giorni`: quanti proporne, e `perche`. */
  chiedi(giorni = 1, perche = "") {
    new FinestraTempo(this.p, giorni, perche).open();
  }
  /** Che cosa succederebbe: non scrive niente. */
  prova(giorni: number): Passaggio<NotaDatata> | null {
    const oggi = this.oggi();
    if (oggi === null) return null;
    // Il tempo del mondo passa una volta sola: dove un'altra campagna è già stata, gli orologi si sono già mossi.
    const vissuto = this.vissuto() ?? oggi;
    // Una missione chiusa non scade, una sessione non accade: contano solo le cose ancora in ballo.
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
  /** Il giorno a cui è già arrivata un'altra campagna, se è dopo oggi. */
  vissuto(): number | null {
    const oggi = this.oggi();
    return oggi === null ? null : (this.p.campagne.oltre(oggi)[0]?.giorno ?? null);
  }
  /** La data da segnare su un orologio: per il mondo, il giorno della campagna più avanti. */
  segno(n: Nota): string {
    return lista(n.fm.campagna).length ? this.p.dati.oggi : this.p.campagne.finDove();
  }
  /** Passano i giorni: si spostano la data e gli orologi. Torna il racconto. */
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
  /** Il racconto nelle note dell'ultima sessione, così non si perde. */
  async annota(righe: string[], giorni: number) {
    const s = this.p.indice.ultimaSessione();
    if (!s || !righe.length) return;
    const testa = `**Passano ${giorni} ${giorni === 1 ? "giorno" : "giorni"}: è il ${this.p.dati.oggi}.**`;
    await this.p.note.aggiornaBlocco(s.file.path, "sessione", (d) =>
      aggiungi(d, "note", [testa, ...righe].join("\n\n")),
    );
    new Notice(`Scritto negli appunti di «${s.nome}».`);
  }

  /** I rifugi col mantenimento a scadenza, e il giorno del prossimo pagamento. */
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
  /** Quelli da tenere d'occhio. A fine sessione anche i compiuti da cui non è ancora nato niente. */
  daSeguire(ancheCompiuti = false) {
    const conSeguito = (n: Nota) => this.p.indice.legami(n).some((l) => l.relazione.id === "causa" && !l.inversa);
    return this.p.indice
      .orologi()
      .filter(({ nota, orologio: o }) => inCorso(o) || (ancheCompiuti && compiuto(o) && !conSeguito(nota)));
  }
  /** Avanti o indietro di un passo, a mano. */
  async muovi(n: Nota, verso: 1 | -1) {
    await this.cambia(n, (fm) => {
      const o = leggiOrologio(fm);
      if (!o) return;
      fm.passi = Math.min(o.totali, Math.max(0, o.passi + verso));
      if (o.ogni && this.p.dati.oggi) fm.mosso_il = this.segno(n);
    });
  }
  /** Quanti passi: 0 toglie l'orologio, ma i presagi scritti restano nella nota. */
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
  /** Ogni quanti giorni avanza da solo; 0 per muoverlo solo a mano. */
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
  /** I personaggi l'hanno fermato, o riparte. */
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
  /** Da quello che è successo ne nasce un altro, già collegato. */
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
