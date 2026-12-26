// STEMMI: la ricetta sta nella nota, il disegno fra gli allegati. Per il resto è un'immagine come le altre.
import { TFile } from "obsidian";
import { disegnaStemma, inParole, leggiStemma, type Stemma } from "../cuore/stemma";
import { nomeFile } from "../cuore/modello";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "./indice";

export class Stemmi {
  constructor(private p: Nucleo) {}

  async salva(n: Nota, s: Stemma) {
    const { vault, fileManager } = this.p.app,
      prima = leggiStemma(n.fm),
      disegno = disegnaStemma(s);
    // Solo il file disegnato qui si riscrive: un'immagine messa a mano resta dov'è.
    const suo = prima && this.p.note.risolvi(n.fm.immagine, n.file.path);
    let f: TFile;
    if (suo instanceof TFile && suo.extension === "svg") {
      await vault.modify(suo, disegno);
      f = suo;
    } else
      f = await vault.create(
        await fileManager.getAvailablePathForAttachment(`Stemma - ${nomeFile(n.nome)}.svg`, n.file.path),
        disegno,
      );
    await this.p.note.cambiaFm(n.file, (fm) => {
      fm.stemma = s;
      fm.immagine = this.p.note.link(f, n.file.path);
      if (fm.statblock) fm.image = f.path;
      // Il simbolo scritto a mano non si tocca; quello venuto da qui segue il disegno.
      const detto = testo(fm.simbolo);
      if (!detto || (prima && detto === inParole(prima))) fm.simbolo = inParole(s);
      if (!fm.simbolo) delete fm.simbolo;
    });
  }
}
