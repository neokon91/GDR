// CARTE DA STAMPARE: quelle messe da parte, e come diventano un foglio. Restano finché non si tolgono.
import { Notice } from "obsidian";
import { leggibile } from "../cuore/modello";
import { paginaCarte, type CartaDaGioco } from "../cuore/mazzo";
import { perIGiocatori } from "../cuore/sito";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import { suFoglio } from "./figure";
import type { Nota } from "./indice";

const CARTELLA = "Documenti",
  DI = ["oggetto", "personaggio", "creatura", "luogo", "fazione"];
/** Quello che di una nota sta bene su una carta, se non è riservato. */
const CAMPI = ["in_breve", "aspetto", "uso", "potere", "attivazione", "requisiti", "durata"];
const COLORI: Record<string, string> = {
  oggetto: "#2a8a94",
  personaggio: "#3b6fb5",
  creatura: "#a8443a",
  luogo: "#3f8a4d",
  fazione: "#7a56b0",
};

export class Mazzo {
  constructor(private p: Nucleo) {}

  /** `voce:…` è del catalogo, il resto è una nota. */
  get tutte(): string[] {
    return this.p.dati.mazzo;
  }
  puo = (n: Nota): boolean => DI.includes(n.tipo);
  ha = (id: string): boolean => this.tutte.includes(id);
  async cambia(id: string) {
    this.p.dati.mazzo = this.ha(id) ? this.tutte.filter((x) => x !== id) : [...this.tutte, id];
    await this.p.salva();
    this.p.avvisa();
  }
  async svuota() {
    this.p.dati.mazzo = [];
    await this.p.salva();
    this.p.avvisa();
  }
  rinominata(prima: string, dopo: string) {
    if (!this.ha(prima)) return;
    this.p.dati.mazzo = this.tutte.map((x) => (x === prima ? dopo : x));
    void this.p.salva();
  }
  nome(id: string): string {
    return id.startsWith("voce:")
      ? (this.p.contenuti.voce(id.slice(5))?.nome ?? "")
      : (this.p.indice.nota(id)?.nome ?? "");
  }

  private async carta(id: string): Promise<CartaDaGioco | null> {
    if (id.startsWith("voce:")) {
      const v = this.p.contenuti.voce(id.slice(5));
      return (
        v && {
          nome: v.nome,
          riga: v.riga || v.genere,
          testo: this.p.contenuti.testo(v),
          immagine: "",
          colore: COLORI[v.tipo] ?? "#8c6a2f",
        }
      );
    }
    const n = this.p.indice.nota(id),
      tipo = n && this.p.config.tipo(n.tipo);
    if (!n || !tipo) return null;
    const righe = CAMPI.flatMap((k) => {
      const c = tipo.campi.find((x) => x.chiave === k),
        v = c && !c.segreto ? leggibile(c, n.fm[k]) : "";
      return v ? [k === "in_breve" ? v : `**${c!.etichetta}:** ${v}`] : [];
    });
    const detto = perIGiocatori(await this.p.app.vault.cachedRead(n.file)).trim(),
      f = this.p.note.risolvi(n.fm.immagine, n.file.path);
    return {
      nome: n.nome,
      riga: testo(n.fm.ruolo) || testo(n.fm.genere) || tipo.nome.toLowerCase(),
      testo: [...righe, detto].filter(Boolean).join("\n\n"),
      immagine: f
        ? await suFoglio(this.p.app, f, 700).then(
            (c) => c.toDataURL("image/webp", 0.85),
            () => "",
          )
        : "",
      colore: COLORI[n.tipo] ?? "#8c6a2f",
    };
  }
  async stampa() {
    const { app } = this.p,
      carte = (await Promise.all(this.tutte.map((x) => this.carta(x)))).filter((x) => x !== null);
    if (!carte.length) return;
    // Quello che viene da altri dice di chi è.
    const fonti = [
      ...new Set(
        this.tutte.flatMap((x) =>
          x.startsWith("voce:") ? (this.p.contenuti.voce(x.slice(5))?.raccolta.attribuzione ?? []) : [],
        ),
      ),
    ];
    await this.p.note.cartella(CARTELLA);
    const path = `${CARTELLA}/Carte da stampare.html`;
    await app.vault.adapter.write(path, paginaCarte("Carte da stampare", carte, fonti));
    new Notice(`Carte pronte per la stampa: «${path}», nella cartella del vault.`, 7000);
    (app as unknown as { openWithDefaultApp?: (p: string) => void }).openWithDefaultApp?.(path);
  }
}
