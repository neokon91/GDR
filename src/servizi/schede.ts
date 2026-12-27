// LA SCHEDA DA STAMPARE: raccoglie i numeri, gli oggetti e quello che i giocatori sanno già. I campi riservati restano fuori.
import { Notice } from "obsidian";
import { leggibile, nomeFile, senzaLink } from "../cuore/modello";
import { paginaScheda } from "../cuore/scheda-stampa";
import { perIGiocatori } from "../cuore/sito";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import { suFoglio } from "./figure";
import type { Nota } from "./indice";

const CARTELLA = "Documenti",
  DI_UN_OGGETTO = ["in_breve", "uso"];

export class Schede {
  constructor(private p: Nucleo) {}

  puo = (n: Nota): boolean => n.tipo === "personaggio" && n.fm.genere === "giocante";
  async stampa(n: Nota) {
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
    const pagina = paginaScheda(
      {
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
        oggetti: suoi.map((x) => ({
          nome: x.nome,
          testo: DI_UN_OGGETTO.map((k) => campo(x, k).replace(/\.$/, ""))
            .filter(Boolean)
            .map((t) => `${t}.`)
            .join(" "),
        })),
        storia: perIGiocatori(await app.vault.cachedRead(n.file)).trim(),
        fonti: [...new Set(raccolte.map((r) => r.attribuzione))],
      },
      config.modulo,
    );
    await note.cartella(CARTELLA);
    const path = `${CARTELLA}/${nomeFile(n.nome)}, scheda.html`;
    await app.vault.adapter.write(path, pagina);
    new Notice(`Scheda pronta per la stampa: «${path}», nella cartella del vault.`, 7000);
    (app as unknown as { openWithDefaultApp?: (p: string) => void }).openWithDefaultApp?.(path);
  }
}
