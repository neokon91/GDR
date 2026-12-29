// FINE SESSIONE: quello che il gruppo si è guadagnato e che non è ancora scritto da nessuna parte. Da ogni nota passa una volta
// sola: lo scontro e la missione ricordano l'esperienza già data, la cassa da dove vengono le monete, la sessione i sì contati.
import { aggiungi, bloccoSano } from "../cuore/blocchi";
import type { Aggiunta, Traccia } from "../cuore/aggiunte";
import { stato } from "../cuore/aggiunte";
import { esperienza, pezziDiBottino } from "../cuore/bottino";
import { conMigliaia, type Somma } from "../cuore/cassa";
import { haCrescita, peDi } from "../cuore/livelli";
import { combattenti } from "../cuore/scontro";
import { lista, numero, oggetto, testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "./indice";

export type Guadagni = {
  /** `aTesta`: la cifra vale già per uno. */
  pe: { nota: Nota; quanti: number; aTesta: boolean }[];
  monete: { nota: Nota; somma: Somma; motivo: string }[];
  punti: { regola: Aggiunta; traccia: Traccia; quanti: number }[];
  /** Dove può esserci qualcosa da dividere, con chi lo aveva. */
  oggetti: { nota: Nota; scritto: string; nemici: Nota[] }[];
  /** Scontri con avversari di cui il gioco non sa quanto valgono: la loro esperienza non è nel conto. */
  ignoti: { nota: Nota; chi: string[] }[];
};

export class Chiusure {
  constructor(private p: Nucleo) {}

  /** Se il gioco conta i punti esperienza. */
  conta = (): boolean => !!this.p.config.modulo && haCrescita(this.p.config.modulo.regole);

  /** Gli scontri giocati e le missioni compiute in questa sessione. */
  private da(s: Nota, dati: Dati): Nota[] {
    const { indice, note, qui } = this.p;
    const citate = lista(dati.note)
      .flatMap((x) => testo(x).match(/\[\[[^\]]+\]\]/g) ?? [])
      .flatMap((l) => indice.nota(note.risolvi(l, s.file.path)?.path ?? "") ?? []);
    return [...new Set([...qui.verso(s, "in_gioco"), ...citate])].filter(
      (n) =>
        !n.altrui && ((n.tipo === "scontro" && testo(n.fm.esito)) || (n.tipo === "missione" && n.fm.status === "done")),
    );
  }
  async guadagni(s: Nota, dati: Dati): Promise<Guadagni> {
    const { p } = this,
      out: Guadagni = { pe: [], monete: [], punti: [], oggetti: [], ignoti: [] };
    for (const nota of this.da(s, dati)) {
      const scontro = nota.tipo === "scontro";
      const contro = scontro
        ? p.scontri.avversari(
            nota.file.path,
            combattenti(bloccoSano(await p.app.vault.cachedRead(nota.file), "scontro")),
          )
        : [];
      const nemici = contro.flatMap((x) => x.nota ?? []),
        scritto = scontro
          ? [nota, ...nemici]
              .map((n) => testo(n.fm.bottino))
              .filter(Boolean)
              .join("\n")
          : testo(nota.fm.rewards);
      if (this.conta() && !nota.fm.pe_dati) {
        const detta = esperienza(scritto),
          vale = contro.reduce((n, x) => n + (x.vale ?? 0) * x.quanti, 0);
        if (vale) out.pe.push({ nota, quanti: vale, aTesta: false });
        else if (detta) out.pe.push({ nota, ...detta });
        const senza = contro.filter((x) => typeof x.vale !== "number").map((x) => x.c.nome);
        if (senza.length && (vale || !detta)) out.ignoti.push({ nota, chi: [...new Set(senza)] });
      }
      for (const { monete } of pezziDiBottino(scritto))
        if (monete && !p.cassa.da(nota, monete))
          out.monete.push({ nota, somma: monete, motivo: scontro ? "bottino" : "ricompensa" });
      if (scritto || nemici.length) out.oggetti.push({ nota, scritto, nemici });
    }
    const si = lista(dati.si).map(testo),
      contati = oggetto(dati.contati);
    for (const regola of p.aggiunte.accese()) {
      const traccia = regola.tracce.find((t) => t.id === regola.vale),
        quanti = regola.domande.filter((d) => si.includes(d)).length - (numero(contati[regola.id]) ?? 0);
      if (traccia && quanti > 0) out.punti.push({ regola, traccia, quanti });
    }
    return out;
  }
  /** Quanta esperienza spetta a ognuno, divisa fra chi c'era. */
  aTesta = (g: Guadagni, chi: number, altri = 0): number =>
    altri + g.pe.reduce((n, x) => n + (x.aTesta ? x.quanti : Math.floor(x.quanti / Math.max(1, chi))), 0);

  /** Scrive tutto in una volta; un annulla solo lo toglie. */
  async scrivi(s: Nota, g: Guadagni, chi: Nota[], altri: number) {
    const { p } = this,
      m = p.config.modulo,
      pe = this.aTesta(g, chi.length, altri),
      detto: string[] = [];
    await p.annulla.insieme(async () => {
      if (m && pe) {
        for (const n of chi) await p.agganci.aMano(n, "pe", peDi(m.regole, p.qui.numeri(n)) + pe);
        for (const x of g.pe)
          await p.note.cambiaFm(
            x.nota.file,
            (fm) => void (fm.pe_dati = x.aTesta ? x.quanti : Math.floor(x.quanti / Math.max(1, chi.length))),
          );
        detto.push(`${conMigliaia(pe)} PE a testa`);
      }
      for (const { nota, somma, motivo } of g.monete) {
        await p.cassa.segna({ ...somma, per: p.cassa.motivo(motivo, nota) });
        detto.push(`${conMigliaia(somma.quante)} ${somma.che} in cassa`);
      }
      for (const { traccia, quanti } of g.punti) {
        const dove = p.cassa.dove();
        for (const n of traccia.del === "gruppo" ? (dove ? [dove] : []) : chi) {
          const { ora, massimo } = stato(traccia, n.fm);
          await p.aggiunte.segna(n, traccia.id, Math.min(massimo, ora + quanti));
        }
        detto.push(`${traccia.nome} +${quanti}`);
      }
      if (chi.length < p.indice.gruppo().length) detto.push(`a ${chi.map((n) => n.nome).join(", ")}`);
      await p.note.cambiaBlocco(s.file.path, "sessione", (d) => {
        for (const { regola } of g.punti)
          d.setIn(["contati", regola.id], regola.domande.filter((x) => this.si(d.toJS()).includes(x)).length);
        aggiungi(d, "dato", detto.join(", "));
      });
    });
  }
  private si = (d: unknown): string[] => lista(oggetto(d).si).map(testo);

  /** Chi c'era: chi ha il giocatore fra i presenti, o tutti se non si è segnato nessuno. */
  presenti(s: Nota): Nota[] {
    const nomi = lista(s.fm.presenti).map((x) => testo(x).toLowerCase()),
      gruppo = this.p.indice.gruppo(),
      cera = (n: Nota) => [n.nome, testo(n.fm.giocatore)].some((x) => x && nomi.includes(x.toLowerCase()));
    return gruppo.some(cera) ? gruppo.filter(cera) : gruppo;
  }
}
