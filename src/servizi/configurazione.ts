// CONFIGURAZIONE: i tipi di nota, i giochi e i pacchetti; quelli di serie, e sopra quelli dell'utente in `_gdr/`.
import { Notice } from "obsidian";
import { parse } from "yaml";
import CALENDARIO from "../../dati/calendario.yaml";
import CAIRN from "../../dati/moduli/cairn.yaml";
import DND55 from "../../dati/moduli/dnd55.yaml";
import PROFONDO from "../../dati/pacchetti/profondo.yaml";
import TIPI from "../../dati/tipi.yaml";
import { leggiCalendario, type Calendario } from "../cuore/calendario";
import { chiModifica, leggiModello, leggiModulo, type Modello, type Modulo, type Tipo } from "../cuore/modello";
import { oggetto, testo, perNome } from "../cuore/valori";
import type Nucleo from "../main";

const PACCHETTI: Record<string, string> = { profondo: PROFONDO };
const MODULI = [CAIRN, DND55];

export class Configurazione {
  modello: Modello = { tipi: [], relazioni: [] };
  calendario: Calendario = leggiCalendario(CALENDARIO, null, []);
  moduli: Modulo[] = [];
  /** Che cosa non va nei file dell'utente: si mostra nelle impostazioni. */
  guai: string[] = [];
  readonly pacchetti = Object.entries(PACCHETTI).map(([id, y]) => {
    const d = oggetto(parse(y));
    return { id, nome: testo(d.nome), descrizione: testo(d.descrizione) };
  });
  constructor(private p: Nucleo) {}

  /** Il gioco scelto; null se il vault non ne ha uno. */
  get modulo(): Modulo | null {
    return this.moduli.find((m) => m.id === this.p.dati.gioco) ?? null;
  }
  tipo(id: string): Tipo | undefined {
    return this.modello.tipi.find((t) => t.id === id);
  }

  /** I tipi divisi per famiglia, nell'ordine del modello. */
  famiglie(): { nome: string; tipi: Tipo[] }[] {
    const tipi = this.modello.tipi.filter((t) => !t.uno);
    return [...new Set(tipi.map((t) => t.famiglia))].map((nome) => ({
      nome,
      tipi: tipi.filter((t) => t.famiglia === nome),
    }));
  }

  async carica() {
    const guai: string[] = [];
    const { adapter } = this.p.app.vault;
    const leggi = async (path: string) => ((await adapter.exists(path)) ? adapter.read(path) : null);
    const utente = await leggi("_gdr/tipi.yaml");
    const accesi = this.p.dati.pacchetti.flatMap((k) => PACCHETTI[k] ?? []);
    this.modello = leggiModello(TIPI, utente, guai, accesi);
    // Le cartelle che l'utente ha rinominato o spostato.
    for (const t of this.modello.tipi) t.cartella = this.p.dati.cartelle[t.id] ?? t.cartella;
    this.calendario = leggiCalendario(CALENDARIO, await leggi("_gdr/calendario.yaml"), guai);
    this.moduli = await this.leggiModuli(guai);
    await this.p.contenuti.carica(guai);
    this.guai = guai;
    if (guai.length)
      new Notice(
        `GDR: ${guai.length === 1 ? "una cosa" : `${guai.length} cose`} da correggere nella cartella _gdr. Le istruzioni sono nelle impostazioni del plugin.`,
      );
    this.p.cambiato();
  }
  /** I file con questa estensione in una cartella di `_gdr`, in ordine; nessuno se la cartella non c'è. */
  async elenca(cartella: string, estensione: RegExp): Promise<string[]> {
    const { adapter } = this.p.app.vault;
    if (!(await adapter.exists(cartella))) return [];
    return (await adapter.list(cartella)).files.filter((f) => estensione.test(f)).sort();
  }
  /** I moduli di serie stanno nel plugin, così si aggiornano con lui; uno dell'utente con lo stesso id lo sostituisce. */
  private async leggiModuli(guai: string[]): Promise<Modulo[]> {
    const moduli = new Map<string, Modulo>();
    const dellUtente = new Set<string>();
    for (const y of MODULI) {
      const m = leggiModulo(y, "di serie", guai);
      if (m) moduli.set(m.id, m);
    }
    for (const f of await this.elenca("_gdr/moduli", /\.ya?ml$/)) {
      const scritto = await this.p.app.vault.adapter.read(f),
        base = chiModifica(scritto),
        diSerie = MODULI.find((x) => testo(oggetto(parse(x)).id) === base);
      if (base && !diSerie) {
        guai.push(`${f}: modifica «${base}», che non è un modulo di serie`);
        continue;
      }
      const m = leggiModulo(diSerie ?? scritto, f.split("/").pop()!, guai, diSerie ? scritto : "");
      if (!m) continue;
      if (dellUtente.has(m.id)) {
        guai.push(`${f}: l'id «${m.id}» c'è già`);
        continue;
      }
      moduli.set(m.id, m);
      dellUtente.add(m.id);
    }
    return [...moduli.values()].sort(perNome);
  }

  /** Una copia da modificare del gioco attuale (o del primo): non sovrascrive mai. */
  async copiaModulo() {
    const id = this.p.dati.gioco || "cairn";
    const yaml = MODULI.find((x) => testo(oggetto(parse(x)).id) === id);
    const path = `_gdr/moduli/${id}.yaml`;
    if (!yaml) {
      new Notice("Questo modulo è già un file tuo, nella cartella _gdr/moduli.");
      return;
    }
    await this.copia(path, yaml, "Per un gioco nuovo cambia l'id.");
  }
  /** Un file per le regole della casa: solo quello che cambia, così il resto si aggiorna col plugin. */
  async regoleDellaCasa() {
    const id = this.p.dati.gioco || "dnd55",
      nome = this.moduli.find((m) => m.id === id)?.nome ?? id;
    await this.copia(
      `_gdr/moduli/${id}-casa.yaml`,
      `# Le vostre regole per ${nome}: scrivete solo quello che cambia, il resto resta com'è.
# Togliete il cancelletto dalle righe che vi servono.
modifica: ${id}
regole:
  # influenza: { cd: 13 }
  # concentrazione: { minimo: 12 }
  # sfida: { livelli: { "1": [40, 60, 90] } }
  # rivendita: 0.3
  # mai_in_vendita: []
  # botteghe:
  #   pescheria: { nome: Pescheria, parole: [pesc], nomi: [rete, razione] }
  # habitat:
  #   vulcano: [salamandra, magmin, mephit del magma]
# Un valore in più nella scheda di chi gioca:
# campi:
#   personaggio:
#     sanita: { etichetta: Sanità, tipo: numero, per: [giocante] }
`,
      "",
    );
  }
  async scriviCalendario(yaml: string) {
    await this.p.note.cartella("_gdr");
    await this.p.app.vault.adapter.write("_gdr/calendario.yaml", yaml);
    await this.carica();
  }
  private async copia(path: string, testo: string, consiglio: string) {
    const { adapter } = this.p.app.vault;
    if (await adapter.exists(path)) {
      new Notice(`C'è già: ${path}`);
      return;
    }
    await this.p.note.cartella(path.split("/").slice(0, -1).join("/"));
    await adapter.write(path, testo);
    new Notice(
      `Copiato in ${path}. Obsidian non mostra questi file: aprilo con un editor di testo, poi premi Rileggi. ${consiglio}`,
      10000,
    );
  }
}
