// PACCHI: un'avventura parte con le sue note verso un altro master, e ne arriva una da fuori.
import { arrayBufferToBase64, base64ToArrayBuffer, normalizePath, Notice, type TFile } from "obsidian";
import type { IdRelazione } from "../cuore/entita";
import { citati } from "../cuore/meccaniche";
import { eImmagine, nomeFile } from "../cuore/modello";
import { accogli, leggiPacco, prepara, scriviPacco, type Figura, type Pacco } from "../cuore/pacco";
import { MODIFICATO } from "../cuore/propri";
import { lista, testo, type Dati } from "../cuore/valori";
import { FinestraImporta } from "../finestre/pacco";
import type Nucleo from "../main";
import { eSua } from "./campagne";
import type { Nota } from "./indice";

/** Una nota che può partire. `perche` è il motivo per cui non può; `subito`: è dell'avventura, non solo citata. */
export type Parte = { nota: Nota; subito: boolean; perche: string };
type Verso = [IdRelazione, boolean];
/** Da un'avventura e dalle sue missioni si seguono questi legami. */
const TRAMA: Verso[] = [
  ["contro", false],
  ["affidata_da", false],
  ["si_trova_in", false],
  ["coinvolge", false],
  ["porta_a", true],
  ["riguarda", true],
];
const MAI = ["mondo", "campagna", "sessione"];

export class Pacchi {
  constructor(private p: Nucleo) {}

  /** Copiata da un manuale, o presa da una raccolta che non dice con che licenza si può passare. */
  private daManuale(n: Nota): boolean {
    const f = testo(n.fm.fonte);
    return (
      !!f &&
      !f.startsWith(MODIFICATO) &&
      !this.p.contenuti.raccolte.some((r) => r.licenza && f.startsWith(r.nome) && f.includes(r.licenza))
    );
  }
  /** Quello che serve per giocarla, e poi quello che le sue note citano. */
  raccogli(a: Nota): Parte[] {
    const { avventure, qui, indice, note } = this.p,
      missioni = avventure.missioni(a),
      scelte = new Map<string, Parte>();
    const metti = (n: Nota, subito: boolean) => {
      if (MAI.includes(n.tipo) || n.fm.genere === "giocante" || n.altrui || scelte.has(n.file.path)) return;
      scelte.set(n.file.path, { nota: n, subito, perche: this.daManuale(n) ? "da un manuale" : "" });
    };
    for (const n of [a, ...missioni]) metti(n, true);
    const schema = avventure.schema(a);
    for (const s of schema.scene) for (const n of s.note) metti(n, true);
    for (const x of [...schema.passi.map((q) => q.filo), ...schema.sospesi, ...schema.scene.flatMap((s) => s.indizi)]) {
      const n = x && indice.nota(x);
      if (n) metti(n, true);
    }
    for (const n of [a, ...missioni])
      for (const [id, inversa] of TRAMA) for (const x of qui.verso(n, id, inversa)) metti(x, true);
    // Nei suoi luoghi: gli scontri pronti, le trappole, chi ci vive. Una regione intera però no.
    for (const { nota: l } of [...scelte.values()])
      if (l.tipo === "luogo" && testo(l.fm.genere) !== "regione")
        for (const x of qui.verso(l, "si_trova_in", true))
          if (["scontro", "pericolo", "oggetto", "indizio"].includes(x.tipo)) metti(x, true);
    for (const { nota: s } of [...scelte.values()])
      if (s.tipo === "scontro") for (const x of qui.verso(s, "partecipa")) metti(x, true);
    // Un passo più in là: si propone, ma sceglie chi condivide.
    for (const { nota: n } of [...scelte.values()]) {
      for (const l of indice.legami(n)) if (l.altra && !l.finito) metti(l.altra, false);
      for (const v of Object.values(n.fm))
        for (const x of lista(v))
          for (const l of citati(testo(x))) {
            const y = note.risolvi(l, n.file.path),
              z = y && indice.nota(y.path);
            if (z) metti(z, false);
          }
    }
    return [...scelte.values()];
  }

  /** Scrive il file. Torna il suo percorso. */
  async condividi(a: Nota, scelte: Nota[]): Promise<string> {
    const { app, note, config, dati, atlas } = this.p,
      { vault, metadataCache } = app,
      dentro = new Set(scelte.map((n) => n.file.path)),
      relazioni = new Set<string>(config.modello.relazioni.map((r) => r.id)),
      figure = new Map<string, Figura>(),
      nomi = new Map<string, string>();
    // Due note con lo stesso nome in cartelle diverse: la seconda prende il suo tipo.
    for (const n of scelte) {
      const usato = [...nomi.values()].some((x) => x.toLowerCase() === n.nome.toLowerCase());
      nomi.set(n.file.path, usato ? `${n.nome} (${config.tipo(n.tipo)?.nome.toLowerCase() ?? n.tipo})` : n.nome);
    }
    const pronte = [];
    for (const n of scelte) {
      // Di una scena di Atlas parte l'immagine: la scena si rifà dall'altra parte.
      const immagini = new Map<string, TFile>();
      const porta = (link: string): TFile | null => {
        const f = metadataCache.getFirstLinkpathDest(link, n.file.path);
        return (f && immagini.get(f.path)) ?? f;
      };
      for (const k of ["mappa"]) {
        const f = note.risolvi(n.fm[k], n.file.path);
        if (f?.extension !== "atlasmap") continue;
        const sotto = await atlas.leggiSfondo(f);
        if (sotto) immagini.set(f.path, sotto);
      }
      const dove = (link: string): string | null => {
        const f = porta(link);
        if (!f) return null;
        if (dentro.has(f.path)) return nomi.get(f.path)!;
        if (!eImmagine(f.path)) return null;
        if (!figure.has(f.path)) {
          const usato = [...figure.values()].some((x) => x.nome === f.name);
          figure.set(f.path, { nome: usato ? `${f.basename} ${figure.size}.${f.extension}` : f.name, dati: "" });
        }
        return figure.get(f.path)!.nome;
      };
      pronte.push({
        tipo: n.tipo,
        nome: nomi.get(n.file.path)!,
        testo: prepara(n.tipo, await vault.read(n.file), relazioni, dove),
      });
    }
    for (const [path, x] of figure) x.dati = arrayBufferToBase64(await vault.readBinary(note.file(path)!));
    const pacco: Pacco = { nome: a.nome, gioco: dati.gioco, note: pronte, immagini: [...figure.values()] },
      path = `Documenti/${nomeFile(a.nome)}, avventura.json`;
    await note.cartella("Documenti");
    await vault.adapter.write(path, scriviPacco(pacco));
    return path;
  }

  leggi = (json: string) => leggiPacco(json, new Set(this.p.config.modello.tipi.map((t) => t.id)));
  /** Chiede il file, e mostra che cosa contiene. */
  scegli() {
    const i = createEl("input", { type: "file", attr: { accept: ".json,application/json" } });
    i.onchange = async () => {
      const f = i.files?.[0];
      if (f) this.apri(await f.text(), f.name);
    };
    i.click();
  }
  apri(json: string, nome: string) {
    try {
      new FinestraImporta(this.p, this.leggi(json)).open();
    } catch (e) {
      new Notice(`«${nome}»: ${(e as Error).message}.`);
    }
  }
  /** I nomi del pacco che nel vault ci sono già. */
  doppie(x: Pacco): string[] {
    const { metadataCache } = this.p.app;
    return x.note.flatMap((n) => (metadataCache.getFirstLinkpathDest(n.nome, "") ? [n.nome] : []));
  }
  /** Le note entrano nel mondo. Dove il nome c'è già: o vale la tua, o arriva con un nome diverso. */
  async importa(x: Pacco, tieniLeMie: boolean): Promise<{ avventura: TFile | null; quante: number }> {
    const { app, config, note, campagne, dati } = this.p,
      doppie = new Set(this.doppie(x)),
      nomi = new Map<string, string>(),
      entra = x.note.filter((n) => !(tieniLeMie && doppie.has(n.nome)));
    const libero = (nome: string) => {
      let n = `${nome} (${nomeFile(x.nome).slice(0, 40)})`;
      for (let i = 2; app.metadataCache.getFirstLinkpathDest(n, ""); i++) n = `${nome} (${i})`;
      return n;
    };
    for (const n of entra) if (doppie.has(n.nome)) nomi.set(n.nome.toLowerCase(), libero(n.nome));
    for (const i of x.immagini) {
      const path = await app.fileManager.getAvailablePathForAttachment(i.nome),
        f = await app.vault.createBinary(path, base64ToArrayBuffer(i.dati));
      if (f.name !== i.nome) nomi.set(i.nome.toLowerCase(), f.name);
    }
    const a = campagne.attiva();
    let avventura: TFile | null = null,
      quante = 0;
    for (const n of entra) {
      const t = config.tipo(n.tipo)!,
        qui: Dati = {
          tipo: n.tipo,
          ...(a && eSua(n.tipo, "") && { campagna: [note.link(a.file, "")] }),
          ...(t.nasce.campaign !== undefined && { campaign: dati.mondo }),
        },
        path = normalizePath(`${t.cartella}/${nomi.get(n.nome.toLowerCase()) ?? n.nome}.md`);
      if (app.vault.getAbstractFileByPath(path)) continue;
      await note.cartella(t.cartella);
      const f = await app.vault.create(path, accogli(n.testo, nomi, qui));
      quante++;
      if (n.tipo === "avventura" && (!avventura || n.nome === nomeFile(x.nome))) avventura = f;
    }
    return { avventura, quante };
  }
  avvisa(path: string, quante: number, fuori: number) {
    new Notice(
      `Pronta: «${path}», ${quante} ${quante === 1 ? "nota" : "note"}.${fuori ? ` ${fuori} da un manuale ${fuori === 1 ? "è rimasta" : "sono rimaste"} fuori.` : ""} Si apre in un altro vault con «Importa un'avventura».`,
      10000,
    );
  }
}
