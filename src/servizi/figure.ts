// RIFARE UN'IMMAGINE: più piccola, o in un altro formato. Il contenuto si legge dal file: da un'immagine caricata col suo
// indirizzo, che è di un'altra origine, Obsidian non lascia ricavare niente.
import type { App, TFile } from "obsidian";

const TIPI: Record<string, string> = { svg: "image/svg+xml", jpg: "image/jpeg" };

/** L'immagine su un foglio, col lato più lungo ridotto a `massimo`. */
export async function suFoglio(app: App, f: TFile, massimo: number): Promise<HTMLCanvasElement> {
  const tipo = TIPI[f.extension.toLowerCase()] ?? `image/${f.extension.toLowerCase()}`,
    url = URL.createObjectURL(new Blob([await app.vault.readBinary(f)], { type: tipo }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const larga = img.naturalWidth || massimo,
      alta = img.naturalHeight || massimo,
      k = Math.min(1, massimo / Math.max(larga, alta));
    const c = createEl("canvas");
    c.width = Math.max(1, Math.round(larga * k));
    c.height = Math.max(1, Math.round(alta * k));
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Quanto è grande, senza ridisegnarla. */
export async function misura(app: App, f: TFile): Promise<{ larga: number; alta: number }> {
  const img = new Image();
  img.src = app.vault.getResourcePath(f);
  await img.decode();
  return { larga: img.naturalWidth || 1, alta: img.naturalHeight || 1 };
}
