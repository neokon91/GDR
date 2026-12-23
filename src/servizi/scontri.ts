// SCONTRI: chi entra, con quali punti; l'iniziativa; la fine. I campi del gioco li dice il modulo.
import { Notice } from "obsidian";
import type { Document } from "yaml";
import { aggiungi, leggiBlocco } from "../cuore/blocchi";
import { piano, type Voce } from "../cuore/catalogo";
import { tira } from "../cuore/dadi";
import { leggiGioco, scriviGioco } from "../cuore/gioco";
import { rendiCompleto } from "../cuore/modelli";
import { combattenti, nomi, nuovoId, type Combattente } from "../cuore/scontro";
import { lista, numero, oggetto, type Dati } from "../cuore/valori";
import { eVoce, ScegliNota } from "../finestre/scegli";
import type Nucleo from "../main";
import type { Nota } from "./indice";

const QUANTI = /\s*[x×*]\s*\d{1,2}$/i;

export class Scontri {
  constructor(private p: Nucleo) {}

  /** I personaggi dei giocatori. */
  gruppo(): Nota[] {
    return this.p.indice.diTipo("personaggio").filter((n) => n.fm.giocante === true);
  }
  private datiGioco(n: Nota): Dati {
    const { modulo } = this.p.config;
    return modulo ? leggiGioco(n.fm, modulo, n.tipo) : {};
  }
  /** I punti dai valori di gioco; quello che manca resta fuori. */
  private punti(g: Dati): { punti?: number; massimo?: number } {
    const s = this.p.config.modulo?.scontro;
    if (!s) return {};
    const massimo = numero(g[s.massimo]);
    const punti = numero(g[s.punti]) ?? massimo;
    return { ...(punti === undefined ? {} : { punti }), ...(massimo === undefined ? {} : { massimo }) };
  }
  /** Mette in campo uno o più combattenti: `Goblin x3` sono tre, coi numeri che continuano. */
  private entra(d: Document, scritto: string, dati: Dati) {
    const cc = combattenti(oggetto(d.toJS()));
    const id = cc.map((c) => c.id);
    for (const nome of nomi(
      scritto,
      cc.map((c) => c.nome),
    )) {
      const nuovo = nuovoId(id);
      id.push(nuovo);
      aggiungi(d, "combattenti", { id: nuovo, nome, ...dati });
    }
  }

  async nuovo(sessione: Nota | null) {
    const base = sessione ? `${sessione.nome}, scontro` : "Scontro";
    const usati = new Set(this.p.indice.diTipo("scontro").map((n) => n.nome));
    let n = 1;
    while (usati.has(`${base} ${n}`)) n++;
    const f = await this.p.note.crea("scontro", `${base} ${n}`);
    if (!f) return;
    if (sessione)
      await this.p.note.cambiaFm(sessione.file, (fm) => {
        fm.in_gioco = [...lista(fm.in_gioco), `[[${f.basename}]]`];
      });
    await this.p.note.apri(f);
  }

  /** Un nome scritto a mano: se il catalogo ha esattamente quello, entra coi suoi punti. */
  async schieraScritto(path: string, scritto: string) {
    const nome = piano(scritto.replace(QUANTI, ""));
    const v = this.p.contenuti.voci().find((x) => x.tipo === "personaggio" && piano(x.nome) === nome);
    if (v) await this.schieraVoce(path, v, v.nome + (QUANTI.exec(scritto)?.[0] ?? ""));
    else await this.p.note.cambiaBlocco(path, "scontro", (d) => this.entra(d, scritto, { gruppo: false }));
  }
  private async schieraVoce(path: string, v: Voce, scritto: string) {
    const dati = { voce: v.id, gruppo: false, ...this.punti(v.gioco) };
    await this.p.note.cambiaBlocco(path, "scontro", (d) => this.entra(d, scritto, dati));
  }
  private async schieraNote(path: string, note: Nota[]) {
    await this.p.note.cambiaBlocco(path, "scontro", (d) => {
      for (const n of note) {
        const nota = this.p.note.link(n.file, path);
        this.entra(d, n.nome, { nota, gruppo: n.fm.giocante === true, ...this.punti(this.datiGioco(n)) });
      }
    });
    const qui = this.p.indice.nota(path);
    const relazione = this.p.config.modello.relazioni.find((r) => r.id === "partecipa");
    if (!qui || !relazione) return;
    for (const n of note)
      if (relazione.a.includes(n.tipo)) await this.p.legami.lega(qui, n, { relazione, inversa: false });
  }
  schieraGruppo(path: string) {
    return this.schieraNote(path, this.gruppo());
  }
  /** Chiede chi schierare, dal mondo o dal catalogo. */
  scegliChi(path: string) {
    const schiera = (v: Nota | Voce | string) => {
      if (typeof v === "string")
        return this.p.note.cambiaBlocco(path, "scontro", (d) => this.entra(d, v, { gruppo: false }));
      return eVoce(v) ? this.schieraVoce(path, v, v.nome) : this.schieraNote(path, [v]);
    };
    new ScegliNota(this.p, new Set(["personaggio", "fazione"]), path, (v) => void schiera(v), true).open();
  }

  /** Tira per chi non ha ancora un'iniziativa; chi non ha i suoi valori tira il dado liscio. */
  async tiraIniziativa(path: string) {
    const { modulo } = this.p.config;
    const formula = modulo?.scontro.iniziativa;
    if (!formula) return;
    await this.p.note.cambiaBlocco(path, "scontro", (d) => {
      for (const c of combattenti(oggetto(d.toJS()))) {
        if (c.iniziativa !== undefined) continue;
        const valori = this.valoriDi(c, path);
        const t = tira((valori && rendiCompleto(formula, valori)) || modulo.dado);
        if (t) d.setIn(["combattenti", c.i, "iniziativa"], t.totale);
      }
    });
  }
  private valoriDi(c: Combattente, path: string): Dati | null {
    const voce = c.voce ? this.p.contenuti.voce(c.voce) : null;
    if (voce) return voce.gioco;
    const f = this.p.note.risolvi(c.nota, path);
    const n = f && this.p.indice.nota(f.path);
    return n && this.datiGioco(n);
  }

  /** Chiude lo scontro e riporta i punti sulle note del gruppo; gli altri restano com'erano. */
  async fine(path: string) {
    const f = this.p.note.file(path);
    if (!f) return;
    let cc: Combattente[] = [];
    try {
      cc = combattenti(leggiBlocco(await this.p.app.vault.read(f), "scontro") ?? {});
    } catch {
      return; // YAML rotto: il blocco lo dice da sé, e non si scrive
    }
    const riportati = await this.riportaPunti(cc, path);
    await this.p.note.cambiaBlocco(path, "scontro", (d) => {
      d.delete("round");
      d.delete("turno");
      for (const c of cc) d.deleteIn(["combattenti", c.i, "iniziativa"]);
    });
    const su = `${riportati} ${riportati === 1 ? "personaggio" : "personaggi"}`;
    new Notice(
      riportati ? `Scontro finito. ${this.p.config.modulo!.scontro.nome} riportati su ${su}.` : "Scontro finito.",
    );
  }
  private async riportaPunti(cc: Combattente[], path: string): Promise<number> {
    const m = this.p.config.modulo;
    if (!m?.scontro.punti) return 0;
    let fatti = 0;
    for (const c of cc) {
      const nota = c.gruppo && c.punti !== undefined ? this.p.note.risolvi(c.nota, path) : null;
      if (!nota) continue;
      const tipo = this.p.indice.nota(nota.path)?.tipo ?? "personaggio";
      await this.p.note.cambiaFm(nota, (fm) => scriviGioco(fm, m, tipo, { [m.scontro.punti]: c.punti }, nota.basename));
      fatti++;
    }
    return fatti;
  }
}
