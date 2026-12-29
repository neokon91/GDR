// LA BACHECA: le missioni che il gruppo può accettare e quelle che ha in corso, come le leggono i giocatori.
import type { Avviso } from "../cuore/sito";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "./indice";

const IN_BACHECA = ["open", "active"];

export class Bacheca {
  constructor(private p: Nucleo) {}

  /** Quelle disponibili o in corso, pubblicate o no: le guarda chi conduce, per scegliere. */
  missioni = (): Nota[] =>
    this.p.indice.alTavolo("missione").filter((n) => !n.altrui && IN_BACHECA.includes(testo(n.fm.status)));

  /** Solo quelle pubblicate, coi campi che non sono riservati. */
  avvisi(): Avviso[] {
    const { sito, qui } = this.p;
    return this.missioni()
      .filter((n) => n.fm.svelata === true)
      .map((n) => {
        const da = qui.verso(n, "affidata_da").filter((x) => x.fm.svelata === true),
          ricompensa = sito.campo(n, "rewards"),
          entro = sito.campo(n, "entro");
        return {
          id: n.file.path,
          nome: n.nome,
          testo: sito.campo(n, "obiettivo"),
          attiva: n.fm.status === "active",
          dettagli: [
            da.length ? `Da ${da.map((x) => x.nome).join(", ")}` : "",
            ricompensa && `Ricompensa: ${ricompensa}`,
            entro && `Entro: ${entro}`,
          ].filter(Boolean),
        };
      })
      .sort((a, b) => Number(a.attiva) - Number(b.attiva));
  }
  /** Per la chat, e per lo schermo dei giocatori. */
  inTesto(): string {
    const parte = (titolo: string, aa: Avviso[]) =>
      aa.length
        ? [
            `**${titolo}**`,
            aa
              .map((a) => `- **${a.nome}**${a.testo && `: ${a.testo}`}${a.dettagli.map((d) => `. ${d}`).join("")}`)
              .join("\n"),
          ]
        : [];
    const tutti = this.avvisi();
    return [
      ...parte(
        "Disponibili",
        tutti.filter((a) => !a.attiva),
      ),
      ...parte(
        "In corso",
        tutti.filter((a) => a.attiva),
      ),
    ].join("\n\n");
  }
}
