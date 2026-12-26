// DOCUMENTI: il foglio di una nota, coi suoi caratteri. Dice che cosa ci va scritto, e lo prepara per stamparlo.
import { Notice } from "obsidian";
import { foglio, paginaFoglio, aspetto } from "../cuore/foglio";
import { nomeFile } from "../cuore/modello";
import { perIGiocatori } from "../cuore/sito";
import { testo } from "../cuore/valori";
import aurore from "../esterni/caratteri/aurore.woff2";
import fell from "../esterni/caratteri/fell.woff2";
import pirata from "../esterni/caratteri/pirata.woff2";
import type Nucleo from "../main";
import { suFoglio } from "./figure";
import type { Nota } from "./indice";

const FAMIGLIE = { "GDR Aurore": aurore, "GDR Fell": fell, "GDR Pirata": pirata };
export const CARATTERI = Object.entries(FAMIGLIE)
  .map(([nome, dati]) => `@font-face{font-family:"${nome}";src:url(${dati}) format("woff2");font-display:swap}`)
  .join("");
const CARTELLA = "Documenti";

export class Documenti {
  constructor(private p: Nucleo) {}

  /** Lettere, bandi, libri: oggetti e indizi scritti. */
  e = (n: Nota): boolean => ["oggetto", "indizio"].includes(n.tipo) && n.fm.genere === "documento";

  /** Quello che c'è scritto: la sezione «Per i giocatori», o il campo «Testo». */
  async testo(n: Nota): Promise<string> {
    return perIGiocatori(await this.p.app.vault.cachedRead(n.file)).trim() || testo(n.fm.contenuto);
  }
  /** Lo stemma di chi l'ha scritto o, se è una persona, della sua gente. */
  private stemma(n: Nota): string {
    const { qui, note, app } = this.p,
      autori = [...qui.verso(n, "ha_creato", true), ...qui.verso(n, "possiede", true)];
    for (const x of [...autori, ...autori.flatMap((a) => qui.verso(a, "appartiene_a"))]) {
      const f = x.fm.stemma ? note.risolvi(x.fm.immagine, x.file.path) : null;
      if (f) return app.vault.getResourcePath(f);
    }
    return "";
  }
  /** Il foglio pronto da mostrare; vuoto se non c'è scritto niente. `intere` mette le immagini dentro la pagina. */
  async foglio(n: Nota, intere = false, trova?: (link: string) => string | null): Promise<string> {
    const t = await this.testo(n);
    if (!t) return "";
    const f = this.p.note.risolvi(n.fm.immagine, n.file.path);
    let immagine = f ? this.p.app.vault.getResourcePath(f) : "",
      stemma = this.stemma(n);
    if (intere) {
      const dentro = async (url: string) => {
        const file = url && this.p.app.vault.getFiles().find((x) => this.p.app.vault.getResourcePath(x) === url);
        return file ? (await suFoglio(this.p.app, file, 1200)).toDataURL("image/webp", 0.85) : "";
      };
      [immagine, stemma] = [await dentro(immagine), await dentro(stemma)];
    }
    return foglio({ aspetto: aspetto(testo(n.fm.foglio)), testo: t, immagine, stemma }, trova);
  }
  /** Una pagina da stampare, in un file che si apre nel browser. */
  async stampa(n: Nota) {
    const { app } = this.p,
      corpo = await this.foglio(n, true);
    if (!corpo) return void new Notice("Scrivi prima il testo del documento.");
    await this.p.note.cartella(CARTELLA);
    const path = `${CARTELLA}/${nomeFile(n.nome)}.html`;
    await app.vault.adapter.write(path, paginaFoglio(n.nome, corpo, CARATTERI));
    new Notice(`Documento pronto per la stampa: «${path}», nella cartella del vault.`, 7000);
    (app as unknown as { openWithDefaultApp?: (p: string) => void }).openWithDefaultApp?.(path);
  }
  /** I caratteri si caricano una volta per finestra: quella dei giocatori è un'altra. */
  private pronte = new WeakSet<Document>();
  caratteri(d: Document) {
    if (this.pronte.has(d)) return;
    this.pronte.add(d);
    for (const [nome, dati] of Object.entries(FAMIGLIE)) {
      const F = (d.defaultView as unknown as { FontFace?: typeof FontFace } | null)?.FontFace ?? FontFace;
      d.fonts.add(new F(nome, `url(${dati})`));
    }
  }
}
