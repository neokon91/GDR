/**
 * @file Suggerimenti per i campi delle schede, da `dati/carattere.yaml` e `dati/spunti.yaml`. Una nota Tabella con lo
 * stesso nome sostituisce l'elenco predefinito.
 */
import CARATTERE from "../../dati/carattere.yaml";
import { riempi } from "../cuore/articoli";
import { adatte } from "../cuore/assi";
import { piano } from "../cuore/catalogo";
import type { Campo } from "../cuore/modello";
import { perLeVoci } from "../cuore/profilo";
import { lista, oggetto, testo, type Dati } from "../cuore/valori";
import { pesca } from "../cuore/viaggio";
import type Nucleo from "../main";
import type { Nota } from "./indice";
import { GENERATORI, PRONTI } from "./pronti";

/** Campi caratteriali proposti, per personaggi giocanti e non giocanti. */
const GIOCANTE = [
    "aspetto",
    "modi",
    "credenza",
    "legame_personale",
    "paura",
    "difetto",
    "limite",
    "passato",
    "questioni_in_sospeso",
  ],
  ALTRI = [
    "aspetto",
    "modi",
    "obiettivo",
    "credenza",
    "paura",
    "difetto",
    "istinto",
    "argomenti_efficaci",
    "motivi_irritazione",
    "frase",
  ];

const maiuscola = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

export class Carattere {
  private readonly voci: Record<string, { tabella: string; voci: string[] }>;
  constructor(private p: Nucleo) {
    this.voci = Object.fromEntries(
      Object.entries(CARATTERE).map(([k, x]) => [
        k,
        { tabella: testo(oggetto(x).tabella), voci: lista(oggetto(x).voci).map(testo) },
      ]),
    );
  }
  /** Indica se sono disponibili suggerimenti per il campo. */
  ha = (tipo: string, chiave: string): boolean =>
    (tipo === "personaggio" && chiave in this.voci) || !!PRONTI[tipo]?.[chiave] || !!this.tabella(chiave, tipo);
  /** Nome della nota Tabella associata a un campo: «Paure», «Luogo, atmosfera». */
  nome(chiave: string, tipo = "personaggio"): string {
    const t = this.p.config.tipo(tipo),
      campo = t?.campi.find((c) => c.chiave === chiave),
      suo = tipo === "personaggio" ? this.voci[chiave]?.tabella : "";
    return suo || (t && campo ? `${t.nome}, ${campo.etichetta.toLowerCase()}` : "");
  }
  /** Elenchi convertibili in tabella, con il relativo nome. */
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
  /** Converte un elenco predefinito in una nota Tabella modificabile, che lo sostituisce. */
  async personalizza(chiave: string, tipo: string) {
    const f =
      this.tabella(chiave, tipo)?.file ??
      (await this.p.note.crea("tabella", this.nome(chiave, tipo), {}, `${this.pronte(chiave, tipo).join("\n")}\n`));
    if (f) await this.p.note.apri(f);
  }
  /** Nota Tabella che sostituisce l'elenco predefinito. */
  tabella(chiave: string, tipo = "personaggio"): Nota | null {
    const nome = piano(this.nome(chiave, tipo));
    return (nome && this.p.indice.diTipo("tabella").find((n) => !n.altrui && piano(n.nome) === nome)) || null;
  }
  /** Campi proposti per il personaggio. */
  campi(genere: string): Campo[] {
    const tipo = this.p.config.tipo("personaggio");
    return (genere === "giocante" ? GIOCANTE : ALTRI).flatMap((k) => tipo?.campi.find((c) => c.chiave === k) ?? []);
  }
  /** Suggerimenti distinti tra cui scegliere. */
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
      // Comprende le voci del generatore di persone.
      ...((persona && GENERATORI.find((g) => g.id === "persona")?.colonne[chiave]) || []),
    ];
  }
  /** Suggerimento casuale compatibile con il profilo, diverso da quello attuale. */
  async tira(chiave: string, prima = "", tipo = "personaggio", profilo: Dati = {}): Promise<string> {
    const sua = this.tabella(chiave, tipo),
      suo = perLeVoci(this.p.config.tipo(tipo), { ...this.p.qui.tono(), ...profilo });
    if (sua) return maiuscola((await this.p.tabelle.pesca(sua.file.path, suo)) ?? prima);
    const pronte = adatte(this.pronte(chiave, tipo), suo);
    for (let i = 0; i < 12; i++) {
      const x = riempi(pesca(pronte) ?? "", this.p.qui.dal).trim(),
        detta = maiuscola(x);
      if (detta && detta !== prima) return detta;
    }
    return prima;
  }
}
