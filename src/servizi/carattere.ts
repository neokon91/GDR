// IL CARATTERE di un personaggio e GLI SPUNTI per le altre note. Le voci pronte stanno in `dati/carattere.yaml` e
// `dati/spunti.yaml`; una nota Tabella con lo stesso nome prende il loro posto, così ogni mondo può avere le sue.
import { parse } from "yaml";
import CARATTERE from "../../dati/carattere.yaml";
import { riempi } from "../cuore/articoli";
import { adatte } from "../cuore/assi";
import { perLeVoci } from "../cuore/profilo";
import { piano } from "../cuore/catalogo";
import type { Campo } from "../cuore/modello";
import { lista, oggetto, testo, type Dati } from "../cuore/valori";
import { pesca } from "../cuore/viaggio";
import type Nucleo from "../main";
import type { Nota } from "./indice";
import { GENERATORI, PRONTI } from "./pronti";

/** Quelli che fanno una persona, nell'ordine in cui conviene leggerli. Chi gioca e chi conduce non chiedono le stesse cose. */
const GIOCANTE = ["aspetto", "modi", "crede", "tiene", "teme", "contraddizione", "limite", "passato", "sospeso"],
  ALTRI = ["aspetto", "modi", "vuole", "crede", "teme", "contraddizione", "istinto", "convince", "irrita", "frase"];

const maiuscola = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

export class Carattere {
  private readonly voci: Record<string, { tabella: string; voci: string[] }>;
  constructor(private p: Nucleo) {
    this.voci = Object.fromEntries(
      Object.entries(oggetto(parse(CARATTERE))).map(([k, x]) => [
        k,
        { tabella: testo(oggetto(x).tabella), voci: lista(oggetto(x).voci).map(testo) },
      ]),
    );
  }
  /** Se per questo campo c'è da pescare. */
  ha = (tipo: string, chiave: string): boolean =>
    (tipo === "personaggio" && chiave in this.voci) || !!PRONTI[tipo]?.[chiave] || !!this.tabella(chiave, tipo);
  /** Come si chiama la nota Tabella di un campo: «Paure», o «Luogo, atmosfera», com'è scritto nella scheda. */
  nome(chiave: string, tipo = "personaggio"): string {
    const t = this.p.config.tipo(tipo),
      campo = t?.campi.find((c) => c.chiave === chiave),
      suo = tipo === "personaggio" ? this.voci[chiave]?.tabella : "";
    return suo || (t && campo ? `${t.nome}, ${campo.etichetta.toLowerCase()}` : "");
  }
  /** Tutti gli elenchi da cui può nascere una tabella, coi nomi che avrebbe. */
  elenchi(): { nome: string; voci: string[] }[] {
    const chiavi = [
      ...Object.keys(this.voci).map((k) => ["personaggio", k] as const),
      ...Object.entries(PRONTI).flatMap(([t, x]) => Object.keys(x).map((k) => [t, k] as const)),
    ];
    return chiavi
      .flatMap(([t, k]) => (this.nome(k, t) ? [{ nome: this.nome(k, t), voci: this.pronte(k, t) }] : []))
      .filter((x, i, tutti) => tutti.findIndex((y) => y.nome === x.nome) === i)
      .sort((a, b) => a.nome.localeCompare(b.nome, "it"));
  }
  /** Le voci pronte diventano una nota Tabella, da cambiare: da quel momento valgono le sue. */
  async personalizza(chiave: string, tipo: string) {
    const f =
      this.tabella(chiave, tipo)?.file ??
      (await this.p.note.crea("tabella", this.nome(chiave, tipo), {}, `${this.pronte(chiave, tipo).join("\n")}\n`));
    if (f) await this.p.note.apri(f);
  }
  /** La nota Tabella che prende il posto delle voci pronte. */
  tabella(chiave: string, tipo = "personaggio"): Nota | null {
    const nome = piano(this.nome(chiave, tipo));
    return (nome && this.p.indice.diTipo("tabella").find((n) => !n.altrui && piano(n.nome) === nome)) || null;
  }
  /** I campi da proporre per questo personaggio, coi nomi della sua scheda. */
  campi(genere: string): Campo[] {
    const tipo = this.p.config.tipo("personaggio");
    return (genere === "giocante" ? GIOCANTE : ALTRI).flatMap((k) => tipo?.campi.find((c) => c.chiave === k) ?? []);
  }
  /** Qualche voce diversa, da cui scegliere. */
  async alcune(tipo: string, chiave: string, quante: number, profilo: Dati = {}): Promise<string[]> {
    const out = new Set<string>();
    for (let i = 0; i < quante * 5 && out.size < quante; i++) {
      const x = await this.tira(chiave, "", tipo, profilo);
      if (x) out.add(x);
    }
    return [...out];
  }
  private pronte(chiave: string, tipo: string): string[] {
    const persona = tipo === "personaggio";
    return [
      ...(PRONTI[tipo]?.[chiave] ?? []),
      ...((persona && this.voci[chiave]?.voci) || []),
      // Il generatore di persone ne ha altre per gli stessi campi.
      ...((persona && GENERATORI.find((g) => g.id === "persona")?.colonne[chiave]) || []),
    ];
  }
  /** Una voce a caso, diversa da quella che c'è, fra quelle che somigliano al profilo della nota. */
  async tira(chiave: string, prima = "", tipo = "personaggio", profilo: Dati = {}): Promise<string> {
    const sua = this.tabella(chiave, tipo);
    if (sua)
      return maiuscola(
        (await this.p.tabelle.pesca(sua.file.path, perLeVoci(this.p.config.tipo(tipo), profilo))) ?? prima,
      );
    const pronte = adatte(this.pronte(chiave, tipo), perLeVoci(this.p.config.tipo(tipo), profilo));
    for (let i = 0; i < 12; i++) {
      const x = riempi(pesca(pronte) ?? "", this.p.qui.dal).trim(),
        detta = maiuscola(x);
      if (detta && detta !== prima) return detta;
    }
    return prima;
  }
}
