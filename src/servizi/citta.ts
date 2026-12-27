// CITTÀ: la pianta di un insediamento, i suoi luoghi che diventano note, e il passaggio ad Atlas.
import { arrayBufferToBase64, Notice } from "obsidian";
import { daPosto, disegna, figura, leggiCitta, proponi, type Citta, type Place } from "../cuore/citta";
import { nomeFile } from "../cuore/modello";
import { iconaDi } from "../cuore/segnaposti";
import { numero, testo } from "../cuore/valori";
import { toString } from "../esterni/mapsmith/render";
import type Nucleo from "../main";
import type { Nota } from "./indice";

const LATO = 2400;
const seme = () => Math.random().toString(36).slice(2, 8);

export class Piante {
  constructor(private p: Nucleo) {}

  comincia = (n: Nota) => this.scrivi(n, proponi(n.fm, seme()));
  unAltra = (n: Nota) => this.cambia(n, { seme: seme() });
  async cambia(n: Nota, cosa: Partial<Citta>) {
    const ora = leggiCitta(n.fm);
    if (ora) await this.scrivi(n, { ...ora, ...cosa });
  }
  togli = (n: Nota) =>
    this.p.note.cambiaFm(n.file, (fm) => {
      delete fm.citta;
    });
  private scrivi = (n: Nota, c: Citta) =>
    this.p.note.cambiaFm(n.file, (fm) => {
      fm.citta = c;
    });

  /** I luoghi della città che hanno già la loro nota, per numero. */
  note(n: Nota): Map<number, Nota> {
    return new Map(
      this.p.qui.verso(n, "si_trova_in", true).flatMap((x): [number, Nota][] => {
        const k = x.tipo === "luogo" ? numero(x.fm.numero) : undefined;
        return k ? [[k, x]] : [];
      }),
    );
  }
  async nasce(n: Nota, x: Place): Promise<void> {
    // «Taverna del Cervo» può esserci già in un'altra città.
    const gia = this.p.indice.tutte().some((y) => y.nome.toLowerCase() === nomeFile(x.name).toLowerCase());
    const f = await this.p.note.crea("luogo", gia ? `${x.name} (${n.nome})` : x.name, {
      ...daPosto(x),
      si_trova_in: [this.p.note.link(n.file, "")],
    });
    if (f) new Notice(`«${f.basename}» aggiunto ai luoghi di ${n.nome}.`);
  }

  /** La sola pianta, senza numeri: quelli dicono che c'è qualcosa da trovare. */
  async immagine(n: Nota): Promise<string> {
    const c = leggiCitta(n.fm);
    if (!c) return "";
    const t = disegna(c, n.nome, testo(n.fm.dimensione)),
      dati = await inFigura(toString(figura(t, false, false)), 1000);
    return `data:image/webp;base64,${arrayBufferToBase64(dati)}`;
  }

  /** La pianta diventa una scena di Atlas, coi luoghi che hanno una nota già al loro posto. */
  async inAtlas(n: Nota) {
    const c = leggiCitta(n.fm);
    if (!c) return;
    const t = disegna(c, n.nome, testo(n.fm.dimensione)),
      posti = this.note(n);
    await this.p.atlas.daDisegno(
      n,
      await inFigura(toString(figura(t, false, false))),
      [...posti].flatMap(([k, nota]) => {
        const x = t.places[k - 1];
        return x
          ? [{ path: nota.file.path, icona: iconaDi(nota.nome, nota.fm), x: x.at.x / t.w, y: x.at.y / t.h }]
          : [];
      }),
      LATO,
      LATO,
    );
  }
}

/** Un disegno SVG in un'immagine quadrata. */
async function inFigura(svg: string, lato = LATO): Promise<ArrayBuffer> {
  const url = URL.createObjectURL(
    new Blob([svg.replace("<svg ", `<svg width="${lato}" height="${lato}" `)], { type: "image/svg+xml" }),
  );
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = createEl("canvas");
    c.width = c.height = lato;
    c.getContext("2d")!.drawImage(img, 0, 0, lato, lato);
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/webp", 0.92));
    if (!blob) throw new Error("impossibile preparare l'immagine");
    return await blob.arrayBuffer();
  } finally {
    URL.revokeObjectURL(url);
  }
}
