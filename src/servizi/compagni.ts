/** @file Personaggi non giocanti e creature che viaggiano con il gruppo. */
import { muovi, SCALA } from "../cuore/reputazione";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { IdTipo } from "../cuore/entita";
import type { Nota } from "./indice";

export const TIPI: IdTipo[] = ["personaggio", "creatura"];

export class Compagni {
  constructor(private p: Nucleo) {}

  tutti(): Nota[] {
    return this.p.indice.compagni();
  }
  /** Personaggi giocanti e compagni. */
  brigata(): Nota[] {
    return [...this.p.indice.gruppo(), ...this.tutti()];
  }
  puo(n: Nota): boolean {
    return TIPI.includes(n.tipo) && n.fm.genere !== "giocante";
  }
  /** Aggiunge o rimuove un compagno. La posizione segue quella del gruppo e l'evento è annotato nella sessione. */
  async cambia(n: Nota, si: boolean) {
    const { annulla, campagne, qui, legami, config, sessioni, indice } = this.p;
    await annulla.insieme(async () => {
      await campagne.segna(n, "compagno", si);
      const dove = qui.luogo(),
        r = config.modello.relazioni.find((x) => x.id === "si_trova_in");
      if (si && dove && r && dove.file !== n.file) await legami.lega(n, dove, { relazione: r, inversa: false });
      const s = indice.ultimaSessione();
      if (s && sessioni.fase(s.file.path) !== "prepara")
        await sessioni.annota(s, `[[${n.nome}]] ${si ? "si unisce al gruppo" : "lascia il gruppo"}.`);
    });
  }
  /** Atteggiamento attuale e successivo; `dopo` coincide con `ora` agli estremi della scala. */
  passo(n: Nota, verso: 1 | -1): { ora: string; dopo: string } {
    const ora = this.p.reputazione.di(n).valore || "neutrale";
    return { ora, dopo: muovi(ora, verso) };
  }
  /** Indica se il compagno potrebbe lasciare il gruppo. */
  incerto(n: Nota): boolean {
    const i = SCALA.indexOf(testo(this.p.reputazione.di(n).valore) as (typeof SCALA)[number]);
    return i >= 0 && i < 2;
  }
}
