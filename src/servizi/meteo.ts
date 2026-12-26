// CHE TEMPO FA dove sta il gruppo. Il clima è quello del posto, o del più vicino che lo contiene e lo dice.
import { annata } from "../cuore/calendario";
import { dici, effetti, EFFETTI, leggiClima, meteo, type Tempo } from "../cuore/meteo";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";

/** Qui dentro il cielo non si vede. */
const AL_CHIUSO = ["dungeon", "stanza"];

export class Meteo {
  constructor(private p: Nucleo) {}

  /** Se siete sotto un tetto di roccia: il tempo è quello di fuori, e non vi tocca. */
  alChiuso(): boolean {
    const qui = this.p.qui.luogo();
    return !!qui && (AL_CHIUSO.includes(testo(qui.fm.genere)) || qui.fm.terreno === "sotterraneo");
  }
  /** Il tempo di oggi, o fra `fra` giorni; niente se non si sa che giorno è, o se il posto è un altro mondo senza clima. */
  di(fra = 0): Tempo | null {
    const { tempo, qui, config, dati } = this.p,
      oggi = tempo.oggi(),
      posti = qui.giro();
    if (oggi === null || !posti.length) return null;
    const primo = (k: "clima" | "terreno") => posti.map((n) => testo(n.fm[k])).find(Boolean) ?? "",
      terreno = primo("terreno");
    if (!primo("clima") && posti.some((n) => n.fm.genere === "piano")) return null;
    const giorno = oggi + fra,
      // Cambiato a mano: vale per quel giorno solo.
      giro = dati.meteo.giorno === giorno ? dati.meteo.giro : 0;
    // La regione di fuori dà il seme: due villaggi della stessa valle hanno lo stesso cielo.
    return meteo(
      leggiClima(primo("clima"), terreno),
      giorno,
      annata(config.calendario, giorno),
      `${dati.mondo}|${posti.at(-1)!.nome}|${giro}`,
    );
  }
  detto = (fra = 0): string => {
    const t = this.di(fra);
    return t ? dici(t) : "";
  };
  /** Che cosa comporta: con le parole del gioco, se le ha. */
  comporta(t: Tempo): string[] {
    if (this.alChiuso()) return [];
    const suoi = this.p.config.modulo?.regole.viaggio.meteo ?? {};
    return effetti(t).map((e) => suoi[e] || EFFETTI[e]);
  }
  /** Oggi il tempo è un altro. */
  async cambia() {
    const giorno = this.p.tempo.oggi();
    if (giorno === null) return;
    const prima = this.detto(),
      { meteo: m } = this.p.dati;
    let giro = m.giorno === giorno ? m.giro : 0;
    // Chi chiede un altro tempo non vuole rileggere lo stesso.
    for (let i = 0; i < 12; i++) {
      this.p.dati.meteo = { giorno, giro: ++giro };
      if (this.detto() !== prima) break;
    }
    await this.p.salva();
    this.p.avvisa();
  }
}
