// LA SCHEDA DA STAMPARE: raccoglie i numeri, gli oggetti e quello che i giocatori sanno già. I campi riservati restano fuori.
import { risorseDi } from "../cuore/attivita";
import { MODIFICATO } from "../cuore/propri";
import { Notice } from "obsidian";
import { leggibile, nomeFile, senzaLink } from "../cuore/modello";
import { paginaScheda, type Foglio } from "../cuore/scheda-stampa";
import { testo } from "../cuore/valori";
import { Conferma } from "../finestre/conferma";
import type Nucleo from "../main";
import { suFoglio } from "./figure";
import { conSegno } from "../cuore/giocante";
import { cdDi, comeSiDice, magiaDi } from "../viste/magia";
import type { Nota } from "./indice";

const CARTELLA = "Documenti",
  DI_LUI = ["aspetto", "crede", "tiene", "passato"],
  RISERVATI = ["modi", "teme", "contraddizione", "limite"],
  DI_UN_OGGETTO = ["in_breve", "uso"];

export class Schede {
  constructor(private p: Nucleo) {}

  puo = (n: Nota): boolean => n.tipo === "personaggio" && n.fm.genere === "giocante";
  /** I campi riservati che ha compilati. */
  riservati = (n: Nota): string[] => RISERVATI.flatMap((k) => (testo(n.fm[k]) ? [this.nome(k).toLowerCase()] : []));
  /** Paure e difetti sono riservati, ma il personaggio è del giocatore: lo decide chi stampa. */
  chiedi(n: Nota) {
    const scritti = this.riservati(n);
    if (!scritti.length) return void this.stampa(n);
    new Conferma(
      this.p.app,
      `Stampare la scheda di ${n.nome}?`,
      [`Ci sono campi riservati al master: ${scritti.join(", ")}. Se li avete scelti insieme, puoi stamparli.`],
      "Stampa anche quelli",
      () => void this.stampa(n, true),
      ["Lasciali fuori", () => void this.stampa(n)],
    ).open();
  }
  private nome = (k: string) => this.p.config.tipo("personaggio")?.campi.find((c) => c.chiave === k)?.etichetta ?? k;
  magia(n: Nota) {
    const d = this.p.qui.numeri(n),
      m = magiaDi(this.p, d);
    if (!m) return null;
    const cd = cdDi(d, m.l),
      gradi = [...new Set(m.suoi.map((x) => x.livello))].sort((a, b) => (a ?? 99) - (b ?? 99));
    return {
      cd: cd ? `CD del tiro salvezza ${cd.cd}, per colpire ${conSegno(cd.colpire)}` : "",
      slot: m.slot.map(([l, q]): [string, number] => [`${l}º`, q]),
      pronti: gradi.map((g): [string, string[]] => [
        comeSiDice(g),
        m.suoi.filter((x) => x.livello === g).map((x) => x.nome),
      ]),
    };
  }
  /** Tutto quello che si sa di lui, senza i campi riservati se non si dice altro. */
  async foglio(n: Nota, riservati = false): Promise<Foglio> {
    const { app, note, qui, config, contenuti, campagne, dati } = this.p;
    const campo = (x: Nota, k: string) => {
      const c = config.tipo(x.tipo)?.campi.find((c) => c.chiave === k);
      return c && !c.segreto ? senzaLink(leggibile(c, x.fm[k])) : "";
    };
    const suoi = qui.verso(n, "possiede").filter((x) => x.tipo === "oggetto"),
      f = note.risolvi(n.fm.immagine, n.file.path);
    // Quello che viene da altri dice di chi è.
    const fonti = [n, ...suoi].map((x) => testo(x.fm.fonte)).filter(Boolean),
      raccolte = contenuti.raccolte.filter((r) => r.attribuzione && fonti.some((x) => x.startsWith(r.nome)));
    return {
      nome: n.nome,
      dove: campagne.attiva()?.nome ?? dati.mondo,
      immagine: f
        ? await suFoglio(app, f, 500).then(
            (c) => c.toDataURL("image/webp", 0.85),
            () => "",
          )
        : "",
      frase: campo(n, "in_breve"),
      numeri: qui.numeri(n),
      magia: this.magia(n),
      risorse: risorseDi(contenuti.voci(), qui.numeri(n)).map((r) => [
        r.dado ? `${r.nome} (${r.dado})` : r.nome,
        r.quante,
      ]),
      carattere: [...DI_LUI, ...(riservati ? RISERVATI : [])].flatMap((k): [string, string][] => {
        const v = riservati && RISERVATI.includes(k) ? senzaLink(testo(n.fm[k])) : campo(n, k);
        return v ? [[this.nome(k), v]] : [];
      }),
      oggetti: suoi.map((x) => ({
        nome: x.nome,
        testo: DI_UN_OGGETTO.map((k) => campo(x, k).replace(/\.$/, ""))
          .filter(Boolean)
          .map((t) => `${t}.`)
          .join(" "),
      })),
      storia: this.p.sito.perTutti(await app.vault.cachedRead(n.file)).trim(),
      fonti: [...new Set([...raccolte.map((r) => r.attribuzione), ...fonti.filter((x) => x.startsWith(MODIFICATO))])],
    };
  }
  async stampa(n: Nota, riservati = false) {
    const { app, note, config } = this.p,
      pagina = paginaScheda(await this.foglio(n, riservati), config.modulo);
    await note.cartella(CARTELLA);
    const path = `${CARTELLA}/${nomeFile(n.nome)}, scheda.html`;
    await app.vault.adapter.write(path, pagina);
    new Notice(`Scheda pronta per la stampa: «${path}», nella cartella del vault.`, 7000);
    (app as unknown as { openWithDefaultApp?: (p: string) => void }).openWithDefaultApp?.(path);
  }
}
