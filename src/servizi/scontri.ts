/** @file Preparazione degli scontri e trasferimento ad Atlas VTT. */
import type { IdTipo } from "../cuore/entita";
import { aggiungi, bloccoSano } from "../cuore/blocchi";
import { alPlurale, piano, type Voce, simili } from "../cuore/catalogo";
import { nomeFile } from "../cuore/modello";
import { SENZA_REGOLE } from "../cuore/regole";
import { combattenti, leggiQuanti, type Combattente } from "../cuore/scontro";
import { inMedia, valgono } from "../cuore/sfida";
import { lista, testo, type Dati } from "../cuore/valori";
import { Domanda } from "../finestre/domanda";
import { eVoce, ScegliNota } from "../finestre/scegli";
import type Nucleo from "../main";
import type { Nota } from "./indice";

/** Tipi di nota utilizzabili come partecipanti. */
const CHI = new Set<IdTipo>(["creatura", "personaggio"]);

export class Scontri {
  constructor(private p: Nucleo) {}

  async nuovo(sessione: Nota | null) {
    const base = sessione ? `${sessione.nome}, scontro` : "Scontro";
    const usati = new Set(this.p.indice.diTipo("scontro").map((n) => n.nome));
    let n = 1;
    while (usati.has(`${base} ${n}`)) n++;
    const f = await this.p.note.crea("scontro", `${base} ${n}`);
    if (!f) return;
    if (sessione)
      await this.p.note.aggiorna(sessione.file, (fm) => {
        fm.in_gioco = [...lista(fm.in_gioco), `[[${f.basename}]]`];
      });
    await this.p.note.apri(f);
  }

  /** Avversari, quantità e valore. */
  avversari(path: string, cc: Combattente[]) {
    const { note, indice, reputazione, config, qui, contenuti } = this.p,
      regole = config.modulo?.regole ?? SENZA_REGOLE;
    return cc.flatMap((c) => {
      const f = c.nota ? note.risolvi(c.nota, path) : null,
        nota = f && indice.nota(f.path),
        gioco: Dati = nota ? qui.numeri(nota) : (contenuti.voce(c.voce)?.gioco ?? {});
      const amico = nota && (nota.fm.genere === "giocante" || reputazione.di(nota).valore === "alleato");
      return amico ? [] : [{ c, nota, vale: valgono(regole, gioco), quanti: inMedia(c.quanti) }];
    });
  }
  /** Scontri da giocare, con priorità a quelli della sessione e dei suoi luoghi. */
  pronti(sessione: Nota): Nota[] {
    const vicini = new Set(this.p.indice.legami(sessione).flatMap((l) => (l.altra ? [l.altra.file.path] : [])));
    const vicino = (n: Nota) =>
      vicini.has(n.file.path) ||
      this.p.indice.legami(n).some((l) => l.relazione.id === "si_trova_in" && vicini.has(l.altra?.file.path ?? ""));
    return this.p.indice
      .alTavolo("scontro")
      .filter((n) => !testo(n.fm.esito))
      .sort((a, b) => Number(vicino(b)) - Number(vicino(a)) || b.file.stat.mtime - a.file.stat.mtime)
      .slice(0, 6);
  }
  /** L'esito è registrato nello scontro e nella sessione. */
  async finito(n: Nota, esito: string) {
    const sessione = this.p.indice
      .legami(n)
      .flatMap((l) => (l.relazione.id === "in_gioco" && l.inversa && l.altra?.tipo === "sessione" ? [l.altra] : []))
      .sort((a, b) => b.file.stat.ctime - a.file.stat.ctime)[0];
    await this.p.annulla.insieme(async () => {
      await this.p.note.cambiaFm(n.file, (fm) => void (fm.esito = esito));
      if (sessione) await this.p.sessioni.annota(sessione, `${esito} ([[${n.nome}]])`);
    });
  }
  /** Trasferisce uno scontro ad Atlas senza aprirne la nota. */
  async inAtlas(n: Nota) {
    const dati = bloccoSano(await this.p.app.vault.cachedRead(n.file), "scontro");
    const cc = combattenti(dati);
    if (cc.length) await this.p.atlas.scontro(n.file.path, cc);
    else await this.p.note.apri(n.file);
  }

  /**
   * Suggerimenti durante la digitazione, con priorità alle note del mondo. «Capitano dei banditi» corrisponde a «Capo
   * dei Banditi».
   */
  simili(scritto: string): string[] {
    const { nome, quanti } = leggiQuanti(scritto);
    const nomi = [
      ...[...CHI].flatMap((t) => this.p.indice.diTipo(t)).filter((n) => n.fm.genere !== "giocante" && !n.altrui),
      ...this.p.contenuti.voci().filter((v) => CHI.has(v.tipo)),
    ].map((x) => x.nome);
    const giusti = simili(nomi, nome);
    if (giusti.some((n) => piano(n) === piano(nome))) return [];
    return giusti.slice(0, 5).map((n) => (quanti === "1" ? n : `${n} x${quanti}`));
  }
  /** Risolve un nome digitato in una nota o voce del catalogo. */
  async schieraScritto(path: string, scritto: string) {
    const intero = piano(scritto.trim()),
      // Una nota omonima prevale sull'interpretazione come quantità: «Sette Occhi».
      { nome, quanti } = [...CHI].some((t) => this.p.indice.diTipo(t).some((n) => piano(n.nome) === intero))
        ? { nome: scritto.trim(), quanti: "1" }
        : leggiQuanti(scritto);
    if (!nome) return;
    const uguale = (x: { nome: string }) => piano(x.nome) === piano(nome);
    const voce = this.p.contenuti.voci().find((v) => CHI.has(v.tipo) && uguale(v));
    const intesa = this.p.indice.intesa(nome, CHI);
    const nota = intesa && (uguale(intesa) || !voce) ? intesa : null;
    // Riconosce la forma singolare: «scheletri x4».
    if (!nota && !voce && quanti !== "1") {
      const uno = (x: { nome: string }) => alPlurale(x.nome, nome);
      const sua = [...CHI].flatMap((t) => this.p.indice.diTipo(t)).find((n) => uno(n) && !n.altrui);
      if (sua) return this.schieraNota(path, sua, quanti);
      const suaVoce = this.p.contenuti.voci().find((v) => CHI.has(v.tipo) && uno(v));
      if (suaVoce) return this.entra(path, { nome: suaVoce.nome, quanti, voce: suaVoce.id });
    }
    if (nota) await this.schieraNota(path, nota, quanti);
    else await this.entra(path, voce ? { nome: voce.nome, quanti, voce: voce.id } : { nome, quanti });
  }
  /** Sostituisce una riga non riconosciuta con una voce simile. */
  sostituisci(path: string, i: number, scritto: string) {
    return this.p.annulla.insieme(async () => {
      await this.p.note.cambiaBlocco(path, "scontro", (d) => void d.deleteIn(["combattenti", i]));
      await this.schieraScritto(path, scritto);
    });
  }
  /** Crea una nota Creatura per un avversario non riconosciuto. */
  nasce(path: string, c: { i: number; nome: string; quanti: string }) {
    const crea = async (nome: string) => {
      const pulito = nomeFile(nome);
      if (!pulito) return;
      await this.p.annulla.insieme(async () => {
        const f = await this.p.note.crea("creatura", pulito);
        if (!f) return;
        await this.p.note.cambiaBlocco(path, "scontro", (d) => {
          d.setIn(
            ["combattenti", c.i],
            d.createNode({ nome: f.basename, quanti: c.quanti, nota: this.p.note.link(f, path) }),
          );
        });
        // Apre la nota sulla sezione delle statistiche.
        if (this.p.dati.gioco) {
          this.p.schermo.linguette.set(f.path, "Statistiche");
          this.p.schermo.aperte.add(f.path);
          await this.p.agganci.scrivi({ file: f, nome: f.basename, tipo: "creatura", fm: {} });
        }
        await this.p.note.apri(f);
      });
    };
    const nome = c.nome.charAt(0).toUpperCase() + c.nome.slice(1);
    if (c.quanti === "1") void crea(nome);
    else new Domanda(this.p.app, "Nome al singolare", "Es. Lupo", "Crea", (t) => void crea(t), nome).open();
  }
  /** Selezione di un partecipante dal mondo o dal catalogo. */
  scegliChi(path: string) {
    const schiera = (v: Nota | Voce | string) => {
      if (typeof v === "string") return this.schieraScritto(path, v);
      return eVoce(v) ? this.entra(path, { nome: v.nome, quanti: "1", voce: v.id }) : this.schieraNota(path, v, "1");
    };
    new ScegliNota(this.p, new Set([...CHI, "fazione"]), path, (v) => void schiera(v), true).open();
  }

  private entra(path: string, chi: Dati) {
    return this.p.note.cambiaBlocco(path, "scontro", (d) => aggiungi(d, "combattenti", chi));
  }
  private async schieraNota(path: string, n: Nota, quanti: string) {
    await this.entra(path, { nome: n.nome, quanti, nota: this.p.note.link(n.file, path) });
    const qui = this.p.indice.nota(path);
    const relazione = this.p.config.modello.relazioni.find((r) => r.id === "partecipa");
    if (qui && relazione?.a.includes(n.tipo)) await this.p.legami.lega(qui, n, { relazione, inversa: false });
  }
}
