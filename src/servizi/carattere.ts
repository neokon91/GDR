// IL CARATTERE di un personaggio: paure, credenze, difetti. Le voci pronte stanno in `dati/carattere.yaml`; una nota Tabella con
// lo stesso nome prende il loro posto, così ogni mondo può avere le sue.
import { parse } from "yaml";
import CARATTERE from "../../dati/carattere.yaml";
import { piano } from "../cuore/catalogo";
import type { Campo } from "../cuore/modello";
import { lista, oggetto, testo } from "../cuore/valori";
import { pesca } from "../cuore/viaggio";
import type Nucleo from "../main";
import type { Nota } from "./indice";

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
  ha = (tipo: string, chiave: string): boolean => tipo === "personaggio" && chiave in this.voci;
  /** La nota Tabella che prende il posto delle voci pronte. */
  tabella(chiave: string): Nota | null {
    const nome = piano(this.voci[chiave]?.tabella ?? "");
    return (nome && this.p.indice.diTipo("tabella").find((n) => !n.altrui && piano(n.nome) === nome)) || null;
  }
  /** I campi da proporre per questo personaggio, coi nomi della sua scheda. */
  campi(genere: string): Campo[] {
    const tipo = this.p.config.tipo("personaggio");
    return (genere === "giocante" ? GIOCANTE : ALTRI).flatMap((k) => tipo?.campi.find((c) => c.chiave === k) ?? []);
  }
  /** Una voce a caso, diversa da quella che c'è. */
  async tira(chiave: string, prima = ""): Promise<string> {
    const sua = this.tabella(chiave);
    if (sua) return maiuscola((await this.p.tabelle.pesca(sua.file.path)) ?? prima);
    const pronte = [
      ...(this.voci[chiave]?.voci ?? []),
      // Il generatore di persone ne ha altre per gli stessi campi.
      ...(this.p.qui.generatori.find((g) => g.id === "persona")?.colonne[chiave] ?? []),
    ];
    for (let i = 0; i < 12; i++) {
      const x = (pesca(pronte) ?? "").replace(/\{([^{}]+)\}/g, (_, k: string) => this.p.qui.dal(k)).trim(),
        detta = maiuscola(x);
      if (detta && detta !== prima) return detta;
    }
    return prima;
  }
}
