/**
 * @file Caricamento della configurazione: modello, moduli e pacchetti predefiniti, con le estensioni dell'utente in
 * `_gdr/`.
 */
import { Notice } from "obsidian";
import { parse } from "yaml";
import BILANCIO from "../../dati/aggiunte/bilancio.yaml";
import CORRUZIONE from "../../dati/aggiunte/corruzione.yaml";
import DESTINO from "../../dati/aggiunte/destino.yaml";
import SANITA from "../../dati/aggiunte/sanita.yaml";
import SLANCIO from "../../dati/aggiunte/slancio.yaml";
import STRESS from "../../dati/aggiunte/stress.yaml";
import CALENDARIO from "../../dati/calendario.yaml";
import CAIRN from "../../dati/moduli/cairn.yaml";
import DND55 from "../../dati/moduli/dnd55.yaml";
import PROFONDO from "../../dati/pacchetti/profondo.yaml";
import { leggiAggiunta, scriviAggiunta, type Aggiunta, type BozzaAggiunta } from "../cuore/aggiunte";
import { leggiCalendario, type Calendario } from "../cuore/calendario";
import { BASE } from "../cuore/modello-base";
import { chiModifica, leggiModello, leggiModulo, type Modello, type Modulo, type Tipo } from "../cuore/modello";
import { chiaveDi, scriviGioco, type BozzaGioco } from "../cuore/nuovo-gioco";
import { forse } from "../cuore/regole";
import { oggetto, testo, perNome } from "../cuore/valori";
import type Nucleo from "../main";

const PACCHETTI: Record<string, string> = { profondo: PROFONDO };
const MODULI = [CAIRN, DND55];
const AGGIUNTE = [STRESS, SANITA, CORRUZIONE, DESTINO, SLANCIO, BILANCIO];
const CARTELLA = "_gdr/moduli";
const LORO = "_gdr/aggiunte";
const TIPI_MIEI = "_gdr/tipi.yaml";

export class Configurazione {
  modello: Modello = { tipi: [], relazioni: [] };
  calendario: Calendario = leggiCalendario(CALENDARIO, null, []);
  moduli: Modulo[] = [];
  /** Le regole che si possono accendere sopra il gioco: quelle di serie, poi quelle dell'utente. */
  aggiunte: Aggiunta[] = [];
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
  /** Se il gioco è uno di quelli del plugin. */
  diSerie(id: string): boolean {
    return MODULI.some((x) => testo(oggetto(parse(x)).id) === id);
  }
  tipo(id: string): Tipo | undefined {
    return this.modello.tipi.find((t) => t.id === id);
  }

  private readonly diBase = new Set<string>(leggiModello(BASE, null, [], []).tipi.map((t) => t.id));
  private readonly deiPacchetti = new Set<string>(
    Object.values(PACCHETTI).flatMap((y) => leggiModello(BASE, null, [], [y]).tipi.map((t) => t.id)),
  );
  /** Se un tipo viene da un pacchetto di approfondimento: utile, ma non a chi comincia. */
  approfondito = (id: string): boolean => !this.diBase.has(id) && this.deiPacchetti.has(id);

  /** I tipi divisi per famiglia, nell'ordine del modello. */
  famiglie(): { nome: string; tipi: Tipo[] }[] {
    const tipi = this.modello.tipi.filter((t) => !t.uno);
    return [...new Set(tipi.map((t) => t.famiglia))].map((nome) => ({
      nome,
      tipi: tipi.filter((t) => t.famiglia === nome),
    }));
  }

  private accesi = () => this.p.dati.pacchetti.flatMap((k) => PACCHETTI[k] ?? []);
  async carica() {
    const guai: string[] = [];
    const { adapter } = this.p.app.vault;
    const leggi = async (path: string) => ((await adapter.exists(path)) ? adapter.read(path) : null);
    const utente = await leggi(TIPI_MIEI);
    this.modello = leggiModello(BASE, utente, guai, this.accesi());
    // Le cartelle che l'utente ha rinominato o spostato.
    for (const t of this.modello.tipi) t.cartella = this.p.dati.cartelle[t.id] ?? t.cartella;
    this.calendario = leggiCalendario(CALENDARIO, await leggi("_gdr/calendario.yaml"), guai);
    this.moduli = await this.leggiModuli(guai);
    this.aggiunte = await this.leggiAggiunte(guai);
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
  /** Una dell'utente con lo stesso id prende il posto di quella di serie. */
  private async leggiAggiunte(guai: string[]): Promise<Aggiunta[]> {
    const tutte = new Map<string, Aggiunta>();
    for (const y of AGGIUNTE) {
      const a = leggiAggiunta(y, "di serie", guai);
      if (a) tutte.set(a.id, a);
    }
    for (const f of await this.elenca(LORO, /\.ya?ml$/)) {
      const a = leggiAggiunta(await this.p.app.vault.adapter.read(f), f.split("/").pop()!, guai);
      if (a) tutte.set(a.id, a);
    }
    return [...tutte.values()];
  }
  /** I moduli di serie stanno nel plugin, così si aggiornano con lui; uno dell'utente con lo stesso id lo sostituisce. */
  private async leggiModuli(guai: string[]): Promise<Modulo[]> {
    const moduli = new Map<string, Modulo>();
    const dellUtente = new Set<string>();
    for (const y of MODULI) {
      const m = leggiModulo(y, "di serie", guai);
      if (m) moduli.set(m.id, m);
    }
    for (const f of await this.elenca(CARTELLA, /\.ya?ml$/)) {
      const m = this.unModulo(f, await this.p.app.vault.adapter.read(f), guai);
      if (!m) continue;
      if (dellUtente.has(m.id)) {
        guai.push(`${f.split("/").pop()!}: esiste già un altro file per il gioco «${m.id}»`);
        continue;
      }
      moduli.set(m.id, m);
      dellUtente.add(m.id);
    }
    return [...moduli.values()].sort(perNome);
  }

  private unModulo(path: string, scritto: string, guai: string[]): Modulo | null {
    const file = path.split("/").pop()!,
      base = chiModifica(scritto),
      diSerie = MODULI.find((x) => testo(oggetto(parse(x)).id) === base);
    if (base && !diSerie) {
      guai.push(`${file}: modifica «${base}», che non è un gioco incluso nel plugin`);
      return null;
    }
    const m = leggiModulo(diSerie ?? scritto, file, guai, diSerie ? scritto : "");
    // Anche un tipo di un pacchetto spento va bene: qui interessa solo se il nome esiste.
    const tipi = [...leggiModello(BASE, null, [], Object.values(PACCHETTI)).tipi, ...this.modello.tipi].map(
      (t): string => t.id,
    );
    for (const t of new Set([m?.campi, m?.tiri, m?.schede].flatMap((x) => Object.keys(x ?? {}))))
      if (!tipi.includes(t)) {
        const suo = forse(t, tipi);
        guai.push(`${file}: «${t}» non è un tipo di nota${suo && `. Forse «${suo}»?`}`);
      }
    return m;
  }

  // --- I file dell'utente ---
  /** Che cosa non va in un file di `_gdr`, prima di salvarlo. */
  prova(path: string, scritto: string): string[] {
    const guai: string[] = [];
    if (path.startsWith(CARTELLA)) this.unModulo(path, scritto, guai);
    else if (path.startsWith(LORO)) leggiAggiunta(scritto, path.split("/").pop()!, guai);
    else leggiModello(BASE, scritto, guai, this.accesi());
    return guai;
  }
  /** I file che si possono cambiare dalle impostazioni. */
  async mieiFile(): Promise<string[]> {
    const { adapter } = this.p.app.vault;
    return [
      ...((await adapter.exists(TIPI_MIEI)) ? [TIPI_MIEI] : []),
      ...(await this.elenca(CARTELLA, /\.ya?ml$/)),
      ...(await this.elenca(LORO, /\.ya?ml$/)),
    ];
  }
  async scrivi(path: string, scritto: string) {
    await this.p.note.cartella(path.split("/").slice(0, -1).join("/"));
    await this.p.app.vault.adapter.write(path, scritto);
    await this.carica();
    await this.p.atlas.preparaModelli();
    await this.p.manutenzione.aggiornaTabelle();
  }
  /** Nel cestino di Obsidian. I valori di quel gioco restano nelle note, e tornano se il file torna. */
  async cestina(path: string) {
    await this.p.app.vault.adapter.trashLocal(path);
    await this.carica();
    if (!this.modulo && this.p.dati.gioco) {
      this.p.dati.gioco = "";
      await this.p.salva();
    }
  }
  /** Scrive un gioco nuovo e ne torna l'id. */
  async nuovoGioco(b: BozzaGioco): Promise<string> {
    const { id, yaml } = scriviGioco(b, new Set(this.moduli.map((m) => m.id)), [
      ...this.modello.tipi.flatMap((t) => t.campi.map((c) => c.chiave)),
      ...this.modello.relazioni.map((r) => r.id),
    ]);
    await this.scrivi(await this.libero(id), yaml);
    return id;
  }
  /** Una regola aggiuntiva scritta dall'utente; torna il suo id. */
  async nuovaAggiunta(b: BozzaAggiunta): Promise<string> {
    const id = chiaveDi(b.nome, new Set(this.aggiunte.map((a) => a.id)));
    await this.scrivi(await this.libero(id, LORO), scriviAggiunta(b, id));
    return id;
  }
  /** Un gioco scritto da altri. Dice che cosa non va, e non sovrascrive quello che c'è. */
  async installa(nome: string, scritto: string): Promise<Modulo | null> {
    const guai: string[] = [],
      m = this.unModulo(nome, scritto, guai);
    if (!m) {
      new Notice(guai[0] ?? `${nome}: non è un gioco`);
      return null;
    }
    await this.scrivi(await this.libero(nome.replace(/\.ya?ml$/i, "")), scritto);
    return m;
  }
  private async libero(nome: string, cartella = CARTELLA): Promise<string> {
    const { adapter } = this.p.app.vault;
    let path = `${cartella}/${nome}.yaml`;
    for (let n = 2; await adapter.exists(path); n++) path = `${cartella}/${nome}-${n}.yaml`;
    return path;
  }
  /** Un file da modificare: se non c'è lo prepara. Torna dove sta. */
  private async prepara(path: string, scritto: string): Promise<string> {
    const { adapter } = this.p.app.vault;
    if (!(await adapter.exists(path))) {
      await this.p.note.cartella(CARTELLA);
      await adapter.write(path, scritto);
    }
    return path;
  }
  /** Il gioco di serie scelto, copiato per intero: da lì in poi non si aggiorna più col plugin. */
  async copiaModulo(): Promise<string | null> {
    const { gioco } = this.p.dati,
      yaml = MODULI.find((x) => testo(oggetto(parse(x)).id) === gioco);
    return yaml ? this.prepara(`${CARTELLA}/${gioco}.yaml`, yaml) : null;
  }
  /** Un file per le regole della casa: solo quello che cambia, così il resto si aggiorna col plugin. */
  async regoleDellaCasa(): Promise<string | null> {
    const { gioco: id } = this.p.dati;
    if (!this.diSerie(id)) return null;
    const nome = this.modulo?.nome ?? id;
    return this.prepara(
      `${CARTELLA}/${id}-casa.yaml`,
      `# Regole modificate per ${nome}: indicare solo le differenze.
# Rimuovere il cancelletto dalle righe necessarie.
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
    );
  }
  async scriviCalendario(yaml: string) {
    await this.p.note.cartella("_gdr");
    await this.p.app.vault.adapter.write("_gdr/calendario.yaml", yaml);
    await this.carica();
  }
}
