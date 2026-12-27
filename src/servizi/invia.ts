// INVIARE AL GRUPPO: un testo o un'immagine da mettere nella chat. Sul telefono si apre il menu di condivisione; sul computer
// finisce negli appunti, pronto da incollare, e l'immagine resta anche fra i documenti.
import { Notice, Platform } from "obsidian";
import { carta as disegnaCarta, STILE_CARTA } from "../cuore/carta";
import { STILE_FOGLIO } from "../cuore/foglio";
import { nomeFile } from "../cuore/modello";
import { inChat } from "../cuore/sessione";
import type Nucleo from "../main";
import { CARATTERI } from "./documenti";
import { suFoglio } from "./figure";
import type { Nota } from "./indice";

const CARTELLA = "Documenti",
  LARGA_FOGLIO = 640,
  LARGA_CARTA = 1600,
  LARGA_ESAGONI = 900;

export class Invia {
  constructor(private p: Nucleo) {}

  /** Dove il sistema ha un menu di condivisione che vale la pena di usare: telefoni e tablet. */
  readonly condivide = Platform.isMobileApp && typeof navigator.share === "function";

  async testo(markdown: string) {
    const t = inChat(markdown);
    if (this.condivide && (await this.condividi({ text: t }))) return;
    await navigator.clipboard.writeText(t).then(
      () => new Notice("Testo copiato: incollalo nella chat del gruppo."),
      () => new Notice("Non riesco a copiare: seleziona il testo a mano."),
    );
  }
  async documento(n: Nota) {
    const corpo = await this.p.documenti.foglio(n, true);
    if (!corpo) return void new Notice("Scrivi prima il testo del documento.");
    await this.immagine(n.nome, () => disegnaPng(corpo, CARATTERI + STILE_FOGLIO, LARGA_FOGLIO, 2));
  }
  /** Com'è sullo schermo dei giocatori: solo i luoghi pubblicati, la strada fatta e dove sono. */
  async mappa(n: Nota) {
    const f = await this.p.platea.mappaLetta(n);
    if (!f) return void new Notice("Questa nota non ha una mappa da inviare.");
    await this.immagine(`${n.nome}, mappa`, async () => {
      const dentro = (await suFoglio(this.p.app, f, LARGA_CARTA)).toDataURL("image/jpeg", 0.9),
        c = await this.p.carte.fai(n, f, dentro, (x) => x.fm.svelata === true && !x.altrui);
      if (!c) throw new Error("mappa illeggibile");
      return disegnaPng(disegnaCarta(c, n.nome), STILE_CARTA, LARGA_CARTA, 1);
    });
  }

  /** Gli esagoni che hanno esplorato. */
  async esagoni(n: Nota) {
    const svg = await this.p.esagoni.perIGiocatori(n);
    if (!svg) return void new Notice("I giocatori non hanno ancora esplorato niente.");
    // Pochi esagoni non devono riempire lo schermo di chi riceve la mappa.
    const larga = Math.min(
      LARGA_ESAGONI,
      Math.round(Number(/--larga:([\d.]+)/.exec(svg)?.[1] ?? 0) * 2) || LARGA_ESAGONI,
    );
    const stile = "body{background:#f4eedd}svg{display:block;width:100%;height:auto}";
    await this.immagine(`${n.nome}, esagoni`, () => disegnaPng(svg, stile, larga, 2));
  }

  private async immagine(nome: string, fai: () => Promise<Blob>) {
    let png: Blob;
    try {
      png = await fai();
    } catch (e) {
      console.error("GDR Nucleo", e);
      return void new Notice("Non riesco a preparare l'immagine su questo dispositivo.");
    }
    const file = new File([png], `${nomeFile(nome)}.png`, { type: "image/png" });
    if (this.condivide && navigator.canShare?.({ files: [file] }) && (await this.condividi({ files: [file] }))) return;
    await this.p.note.cartella(CARTELLA);
    const path = `${CARTELLA}/${file.name}`;
    await this.p.app.vault.adapter.writeBinary(path, await png.arrayBuffer());
    const copiata = await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]).then(
      () => true,
      () => false,
    );
    new Notice(
      copiata
        ? `Immagine copiata: incollala nella chat del gruppo. È anche in «${path}».`
        : `Immagine pronta: «${path}».`,
      7000,
    );
  }
  /** Falso se il menu non si è aperto: allora si passa dagli appunti. */
  private async condividi(che: ShareData): Promise<boolean> {
    try {
      await navigator.share(che);
      return true;
    } catch (e) {
      // Chi chiude il menu ha cambiato idea: non è un errore.
      return (e as Error).name === "AbortError";
    }
  }
}

/** Una pagina diventa un'immagine. Tutto quello che mostra deve già stare dentro: immagini e caratteri compresi. */
export async function disegnaPng(html: string, stile: string, larga: number, fitto: number): Promise<Blob> {
  // Quanto è alta lo dice una pagina vera, fuori dalla vista e senza gli stili di Obsidian.
  const prova = document.body.createEl("iframe", {
    attr: { style: `position:fixed;left:-9999px;width:${larga}px;height:10px` },
  });
  const regole = `${stile}*{box-sizing:border-box}html{overflow:hidden}html,body{margin:0;font-size:16px}.foglio{max-width:none;box-shadow:none}.carta>em::after{animation:none}.carta img{border-radius:0}`;
  let alta: number, dentro: string;
  try {
    const d = prova.contentDocument!;
    const css = d.createElement("style");
    css.textContent = regole;
    d.head.append(css);
    d.body.append(...Array.from(new DOMParser().parseFromString(html, "text/html").body.childNodes));
    await d.fonts.ready;
    await Promise.all(Array.from(d.images, (i) => i.decode().catch(() => undefined)));
    alta = Math.ceil(d.body.getBoundingClientRect().height);
    dentro = new XMLSerializer().serializeToString(d.body);
  } finally {
    prova.remove();
  }
  const css = regole.replace(/&/g, "&amp;").replace(/</g, "&lt;"),
    svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${larga * fitto}" height="${alta * fitto}" viewBox="0 0 ${larga} ${alta}"><foreignObject width="${larga}" height="${alta}"><div xmlns="http://www.w3.org/1999/xhtml"><style>${css}</style>${dentro}</div></foreignObject></svg>`;
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const c = createEl("canvas");
  c.width = larga * fitto;
  c.height = alta * fitto;
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("immagine vuota"))), "image/png"));
}
