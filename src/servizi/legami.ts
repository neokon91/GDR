/**
 * @file Creazione, modifica e rimozione delle relazioni. Ogni relazione è scritta in una sola nota; l'inversa è
 * calcolata dall'indice.
 */
import { primaDi, suggerito } from "../cuore/frase";
import type { IdTipo } from "../cuore/entita";
import { Notice, type TFile } from "obsidian";
import {
  campoFrase,
  conMotivo,
  destinazione,
  motivo,
  nomeDa,
  nomeFile,
  relazioniFra,
  type Partenza,
  type Relazione,
  type Tipo,
  type Verso,
} from "../cuore/modello";
import { quantiNe } from "../cuore/bottino";
import { mettiLink } from "../cuore/ricerca";
import { lista, testo } from "../cuore/valori";
import { Domanda } from "../finestre/domanda";
import { eVoce, Scegli, ScegliAzione, ScegliNota } from "../finestre/scegli";
import type Nucleo from "../main";
import type { Legame, Nota } from "./indice";

export class Legami {
  constructor(private p: Nucleo) {}

  /** Chiede con che cosa collegare la nota, e poi con quale relazione. */
  collega(n: Nota) {
    const { modello } = this.p.config;
    const possibili = modello.tipi.filter((t) => relazioniFra(modello, n.tipo, t.id).length);
    new ScegliNota(this.p, new Set(possibili.map((t) => t.id)), n.file.path, (v) => {
      if (typeof v !== "string") {
        if (!eVoce(v)) this.scegliRelazione(n, v);
        return;
      }
      const crea = async (tipo: IdTipo) => {
        const f = await this.p.note.crea(tipo, v);
        if (f) this.scegliRelazione(n, { file: f, nome: f.basename, tipo, fm: {} });
      };
      const creabili = possibili.filter((t) => t.id !== "sessione");
      new Scegli(
        this.p.app,
        creabili,
        (t) => t.nome,
        (t) => void crea(t.id),
        `Che cos'è «${v}»?`,
      ).open();
    }).open();
  }
  /** Le note citate nel testo e non ancora collegate, coi rapporti possibili. */
  daLegare(nota: Nota): { nota: Nota; versi: Verso[] }[] {
    return this.p.indice.citate(nota).flatMap((c) => {
      const versi = relazioniFra(this.p.config.modello, nota.tipo, c.tipo);
      return versi.length ? [{ nota: c, versi }] : [];
    });
  }
  /** Le note citate e non collegate, ognuna col rapporto che la frase fa pensare, quando lo fa pensare. */
  async proposti(nota: Nota): Promise<{ nota: Nota; verso: Verso }[]> {
    const citate = this.daLegare(nota);
    if (!citate.length) return [];
    const nellaScheda = Object.values(nota.fm).filter((v): v is string => typeof v === "string"),
      detti = new Map<string, string[]>();
    for (const [nome, frasi] of primaDi([await this.p.app.vault.cachedRead(nota.file), ...nellaScheda].join("\n"))) {
      const f = this.p.note.risolvi(`[[${nome}]]`, nota.file.path);
      if (f) detti.set(f.path, [...(detti.get(f.path) ?? []), ...frasi]);
    }
    return citate.flatMap(({ nota: c, versi }) => {
      const verso = suggerito(detti.get(c.file.path) ?? [], versi);
      return verso ? [{ nota: c, verso }] : [];
    });
  }
  /** Scrive in una volta i rapporti proposti. Uno che può essere uno solo non prende il posto di quello che c'è già. */
  accettaProposti(note: Nota[]) {
    return this.p.annulla.insieme(async () => {
      const occupati = new Set<string>();
      let quanti = 0;
      for (const n of note)
        for (const { nota: altra, verso } of await this.proposti(n)) {
          const da = verso.inversa ? altra : n,
            { relazione } = verso,
            posto = `${da.file.path} ${relazione.id}`,
            coppia = [n.file.path, altra.file.path].sort().join(" ");
          // Se si citano a vicenda, basta il legame della prima: l'altra direzione si ricava.
          if (occupati.has(coppia)) continue;
          if (relazione.unico.includes(da.tipo)) {
            const preso = this.p.indice.legami(da).some((l) => l.relazione.id === relazione.id && !l.inversa);
            if (preso || occupati.has(posto)) continue;
            occupati.add(posto);
          }
          occupati.add(coppia);
          await this.scrivi(n, altra, verso);
          quanti++;
        }
      new Notice(quanti === 1 ? "Un collegamento aggiunto." : `${quanti} collegamenti aggiunti.`);
    });
  }
  /** Sceglie, o crea, la nota all'altro capo di una relazione già decisa. */
  collegaCon(n: Nota, relazione: Relazione, inversa: boolean) {
    const { p } = this,
      detti = inversa ? relazione.da : relazione.a,
      tipi = p.config.modello.tipi.filter((t) => !t.uno && (!detti.length || detti.includes(t.id)));
    const nuova = (nome: string) => {
      const nasce = (t: Tipo) =>
        void p.annulla.insieme(
          async () =>
            void (await this.nasce(
              n,
              { nome: t.nome, tipo: t.id, relazione: relazione.id, inversa, per: [], genere: "" },
              nome,
              "",
            )),
        );
      if (tipi.length === 1) return nasce(tipi[0]!);
      new ScegliAzione(
        p.app,
        tipi.map((t) => ({ icona: t.icona, titolo: t.nome, sotto: "", fai: () => nasce(t) })),
        `Che cos'è «${nome}»?`,
      ).open();
    };
    new ScegliNota(p, new Set(tipi.map((t) => t.id)), n.file.path, (altra) => {
      if (typeof altra === "string") return nuova(altra);
      if (eVoce(altra)) return;
      void this.lega(n, altra, { relazione, inversa });
    }).open();
  }
  /** Tante note dello stesso tipo, collegate tutte alla stessa: gli abitanti di un villaggio, i membri di una gilda. */
  collegaTutte(note: Nota[]) {
    const { modello } = this.p.config,
      prima = note[0];
    if (!prima) return;
    const possibili = modello.tipi.filter((t) => relazioniFra(modello, prima.tipo, t.id).length);
    new ScegliNota(this.p, new Set(possibili.map((t) => t.id)), "", (altra) => {
      if (typeof altra === "string" || eVoce(altra)) {
        new Notice("Scegliere una nota esistente.");
        return;
      }
      const lega = (v: Verso) =>
        void this.p.annulla.insieme(async () => {
          for (const n of note) if (n.file !== altra.file) await this.scrivi(n, altra, v);
          new Notice(
            `${note.length === 1 ? "Una nota collegata" : `${note.length} note collegate`} a «${altra.nome}».`,
          );
        });
      const versi = relazioniFra(modello, prima.tipo, altra.tipo);
      if (versi.length === 1) return lega(versi[0]!);
      new ScegliAzione(
        this.p.app,
        versi.map((v) => ({ titolo: v.nome, sotto: `Per tutte, rispetto a ${altra.nome}`, fai: () => lega(v) })),
        `Rapporto con «${altra.nome}»?`,
      ).open();
    }).open();
  }
  scegliRelazione(n: Nota, altra: Nota) {
    const versi = relazioniFra(this.p.config.modello, n.tipo, altra.tipo);
    const sola = versi[0];
    if (versi.length === 1 && sola) return void this.lega(n, altra, sola);
    // Sotto ogni nome, la frase intera: così si vede da che parte va.
    const frase = ({ relazione: r, inversa }: Verso) => {
      const [chi, cosa] = inversa ? [altra, n] : [n, altra];
      return `${chi.nome} · ${nomeDa(r, chi.tipo, false).toLowerCase()} · ${cosa.nome}`;
    };
    new ScegliAzione(
      this.p.app,
      versi.map((v) => ({ titolo: v.nome, sotto: frase(v), fai: () => void this.lega(n, altra, v) })),
      `Rapporto tra «${n.nome}» e «${altra.nome}»?`,
    ).open();
  }

  /** Una nota nuova che nasce da `n`, già collegata. Se c'è già, si collega e basta. Torna la nota. */
  async nasce(n: Nota, che: Partenza, nome: string, frase: string): Promise<Nota | null> {
    const relazione = this.p.config.modello.relazioni.find((r) => r.id === che.relazione),
      t = this.p.config.tipo(che.tipo),
      pulito = nomeFile(nome);
    if ((!relazione && che.relazione) || !t || !pulito) return null;
    const gia = this.p.indice.cerca(pulito, new Set([t.id])).find((x) => x.nome.toLowerCase() === pulito.toLowerCase());
    if (gia) {
      if (gia.file !== n.file && relazione) await this.lega(n, gia, { relazione, inversa: che.inversa });
      return gia;
    }
    const file = await this.p.note.crea(t.id, pulito, {
      ...(che.genere && { genere: che.genere }),
      ...(frase && campoFrase(t) && { [campoFrase(t)]: frase }),
      // Quando il legame lo scrive lei, nasce già con quello.
      ...(che.inversa && relazione && { [relazione.id]: [this.p.note.link(n.file, `${t.cartella}/${pulito}.md`)] }),
    });
    if (!file) return null;
    const nuova: Nota = { file, nome: file.basename, tipo: t.id, fm: {} };
    if (!che.inversa && relazione) await this.lega(n, nuova, { relazione, inversa: false });
    return nuova;
  }

  /** Un nome scritto nel testo diventa un link, la prima volta che compare. */
  async linkNelTesto(n: Nota, altra: Nota, nome: string) {
    let prima = "",
      dopo = "";
    const meta = this.p.app.metadataCache.fileToLinktext(altra.file, n.file.path);
    await this.p.note.cambiaTesto(n.file.path, (t) => (dopo = mettiLink((prima = t), nome, meta)));
    this.p.annulla.testo(n.file, prima, dopo);
  }

  lega(n: Nota, altra: Nota, v: Omit<Verso, "nome">) {
    return this.p.annulla.insieme(() => this.scrivi(n, altra, v));
  }
  private async scrivi(n: Nota, altra: Nota, v: Omit<Verso, "nome">) {
    const { relazione: r } = v;
    const [da, a] = v.inversa ? [altra, n] : [n, altra];
    if (this.p.indice.legami(da).some((l) => l.relazione.id === r.id && !l.inversa && l.altra?.file === a.file)) return;
    if (r.catena && this.p.indice.catena(a, r).some((x) => x.file === da.file)) {
      new Notice(`«${a.nome}» è già contenuto in «${da.nome}»: il collegamento creerebbe un riferimento circolare.`);
      return;
    }
    for (const x of r.esclude) {
      await this.togli(da.file, x, a.file);
      await this.togli(a.file, x, da.file);
    }
    await this.p.note.cambiaFm(da.file, (fm) => {
      const ora = r.unico.includes(da.tipo) ? [] : lista(fm[r.id]);
      fm[r.id] = [...ora, this.p.note.link(a.file, da.file.path)];
    });
  }
  /** Dà a qualcuno `n` di questi oggetti, o glieli toglie. Il dettaglio del legame dice quanti: «×3». */
  async possiede(chi: Nota, oggetto: TFile, n: number) {
    await this.p.note.cambiaFm(chi.file, (fm) => {
      const tutti = lista(fm.possiede),
        i = tutti.findIndex((x) => this.p.note.risolvi(x, chi.file.path)?.path === oggetto.path),
        detto = i < 0 ? "" : motivo(tutti[i]);
      const ora = i < 0 ? 0 : quantiNe(detto);
      // «eredità di famiglia» non è un numero: resta com'è scritto, finché non lo si toglie.
      const dopo = ora === null ? (n > 0 ? null : 0) : Math.max(0, ora + n);
      if (dopo === null) return;
      const link = conMotivo(this.p.note.link(oggetto, chi.file.path), dopo > 1 ? `×${dopo}` : "");
      if (!dopo) tutti.splice(i, i < 0 ? 0 : 1);
      else if (i < 0) tutti.push(link);
      else tutti[i] = link;
      if (tutti.length) fm.possiede = tutti;
      else delete fm.possiede;
    });
  }
  private async togli(da: TFile, relazione: string, a: TFile) {
    const e = (x: unknown) => this.p.note.risolvi(x, da.path)?.path === a.path;
    if (!lista(this.p.indice.nota(da.path)?.fm[relazione]).some(e)) return;
    await this.p.note.cambiaFm(da, (fm) => {
      const resto = lista(fm[relazione]).filter((x) => !e(x));
      if (resto.length) fm[relazione] = resto;
      else delete fm[relazione];
    });
  }
  /** Chiede ruolo, motivo o durata di questo legame. Quello che si scrive sta nel link, dalla parte che lo ha scritto. */
  chiediMotivo(l: Legame) {
    new Domanda(
      this.p.app,
      `${l.da.basename} · ${l.relazione.etichetta} · ${l.link.split("/").pop()}`,
      // La distanza scritta qui la legge «Sposta il gruppo».
      ["vicino_a", "collega"].includes(l.relazione.id) ? "Es. due giorni di marcia" : "Es. capitano, dal 1002 al 1015",
      "Salva",
      (t) => void this.motiva(l, t),
      l.motivo,
    ).open();
  }
  /** Scrive il dettaglio di un legame, nella nota che lo ha. */
  motiva(l: Legame, t: string) {
    return this.p.note.cambiaFm(l.da, (fm) => {
      fm[l.relazione.id] = lista(fm[l.relazione.id]).map((x) =>
        destinazione(x) === l.link ? conMotivo(testo(x), t) : x,
      );
    });
  }
  /** Rimuove il legame dalla nota che lo ha scritto, da qualunque dei due lati si guardi. */
  scollega(l: Legame) {
    return this.p.annulla.insieme(() => this.stacca(l));
  }
  private async stacca(l: Legame) {
    await this.p.note.cambiaFm(l.da, (fm) => {
      const resto = lista(fm[l.relazione.id]).filter((x) => destinazione(x) !== l.link);
      if (resto.length) fm[l.relazione.id] = resto;
      else delete fm[l.relazione.id];
    });
    // Una relazione uguale nei due versi può essere scritta in tutte e due le note.
    if (l.altra && l.relazione.etichetta === l.relazione.inversa) {
      const qui = l.inversa ? this.p.indice.legami(l.altra).find((x) => x.relazione === l.relazione && !x.inversa) : l;
      if (qui?.altra) await this.togli(qui.altra.file, l.relazione.id, qui.da);
    }
  }
}
