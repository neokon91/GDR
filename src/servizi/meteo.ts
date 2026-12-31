/** @file Condizioni meteorologiche nella posizione del gruppo. */
import { annata } from "../cuore/calendario";
import { dici, effetti, EFFETTI, leggiClima, meteo, type Tempo } from "../cuore/meteo";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";

/** Generi di luogo sotterranei o chiusi. */
const AL_CHIUSO = ["dungeon", "stanza"];

export class Meteo {
  constructor(private p: Nucleo) {}

  /** Indica se il luogo è al chiuso: il meteo è mostrato senza effetti. */
  alChiuso(): boolean {
    const qui = this.p.qui.luogo();
    return !!qui && (AL_CHIUSO.includes(testo(qui.fm.genere)) || qui.fm.terreno === "sotterraneo");
  }
  /** Meteo corrente o tra `fra` giorni; assente senza una data o per i piani privi di clima. */
  di(fra = 0): Tempo | null {
    const { tempo, qui, config, dati } = this.p,
      oggi = tempo.oggi(),
      posti = qui.giro();
    if (oggi === null || !posti.length) return null;
    const primo = (k: "clima" | "terreno") => posti.map((n) => testo(n.fm[k])).find(Boolean) ?? "",
      terreno = primo("terreno");
    if (!primo("clima") && posti.some((n) => n.fm.genere === "piano")) return null;
    const giorno = oggi + fra,
      // Le modifiche manuali valgono per un solo giorno.
      giro = dati.meteo.giorno === giorno ? dati.meteo.giro : 0;
    // Il seme deriva dalla regione, per garantire lo stesso meteo ai luoghi vicini.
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
  /** Effetti del meteo, con la terminologia del gioco se disponibile. */
  comporta(t: Tempo): string[] {
    if (this.alChiuso()) return [];
    const suoi = this.p.config.modulo?.regole.viaggio.meteo ?? {};
    return effetti(t).map((e) => suoi[e] || EFFETTI[e]);
  }
  /** Modifica il meteo del giorno corrente. */
  async cambia() {
    const giorno = this.p.tempo.oggi();
    if (giorno === null) return;
    const prima = this.detto(),
      { meteo: m } = this.p.dati;
    let giro = m.giorno === giorno ? m.giro : 0;
    // Garantisce un risultato diverso dal precedente.
    for (let i = 0; i < 12; i++) {
      this.p.dati.meteo = { giorno, giro: ++giro };
      if (this.detto() !== prima) break;
    }
    await this.p.salva();
    this.p.avvisa();
  }
}
