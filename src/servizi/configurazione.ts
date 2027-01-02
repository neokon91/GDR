/**
 * @file Caricamento della configurazione: modello, moduli e pacchetti predefiniti, con le estensioni dell'utente in
 * `_gdr/`.
 */
import { Notice } from "obsidian";
import BILANCIO from "../../dati/aggiunte/bilancio.yaml";
import CORRUZIONE from "../../dati/aggiunte/corruzione.yaml";
import DESTINO from "../../dati/aggiunte/destino.yaml";
import SANITA from "../../dati/aggiunte/sanita.yaml";
import SLANCIO from "../../dati/aggiunte/slancio.yaml";
import STRESS from "../../dati/aggiunte/stress.yaml";
import CALENDARIO from "../../dati/calendario.yaml";
import CAIRN from "../../dati/moduli/cairn.yaml?testo";
import DND55 from "../../dati/moduli/dnd55.yaml?testo";
import PROFONDO from "../../dati/pacchetti/profondo.yaml";
import { leggiAggiunta, scriviAggiunta, type Aggiunta, type BozzaAggiunta } from "../cuore/aggiunte";
import { leggiCorpo } from "../cuore/blocchi";
import { leggiCalendario, type Calendario } from "../cuore/calendario";
import { chiModifica, leggiModello, leggiModulo, type Modello, type Modulo, type Tipo } from "../cuore/modello";
import { BASE } from "../cuore/modello-base";
import { chiaveDi, scriviGioco, type BozzaGioco } from "../cuore/nuovo-gioco";
import { forse } from "../cuore/regole";
import { oggetto, perNome, testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";

const PACCHETTI: Record<string, Dati> = { profondo: PROFONDO };
/** Giochi inclusi. Il testo originale è conservato per la copia modificabile dall'utente. */
const MODULI = [CAIRN, DND55].map((yaml) => {
  const dati = leggiCorpo(yaml);
  return { id: testo(dati.id), yaml, dati };
});
/** Tipi del nucleo e dei pacchetti di approfondimento. */
const DEL_NUCLEO = Object.keys(oggetto(BASE.tipi)),
  DEI_PACCHETTI = Object.values(PACCHETTI).flatMap((x) => Object.keys(oggetto(x.tipi)));
const AGGIUNTE = [STRESS, SANITA, CORRUZIONE, DESTINO, SLANCIO, BILANCIO];
const CARTELLA = "_gdr/moduli";
const LORO = "_gdr/aggiunte";
const TIPI_MIEI = "_gdr/tipi.yaml";

export class Configurazione {
  modello: Modello = { tipi: [], relazioni: [] };
  calendario: Calendario = leggiCalendario(CALENDARIO, null, []);
  moduli: Modulo[] = [];
  /** Regole aggiuntive disponibili: predefinite e dell'utente. */
  aggiunte: Aggiunta[] = [];
  /** Errori nei file dell'utente, mostrati nelle impostazioni. */
  guai: string[] = [];
  readonly pacchetti = Object.entries(PACCHETTI).map(([id, d]) => ({
    id,
    nome: testo(d.nome),
    descrizione: testo(d.descrizione),
  }));
  constructor(private p: Nucleo) {}

  /** Gioco selezionato; `null` se assente. */
  get modulo(): Modulo | null {
    return this.moduli.find((m) => m.id === this.p.dati.gioco) ?? null;
  }
  /** Indica se il gioco è incluso nel plugin. */
  diSerie(id: string): boolean {
    return MODULI.some((m) => m.id === id);
  }
  tipo(id: string): Tipo | undefined {
    return this.modello.tipi.find((t) => t.id === id);
  }

  /** Indica se il tipo appartiene a un pacchetto di approfondimento. */
  approfondito = (id: string): boolean => !DEL_NUCLEO.includes(id) && DEI_PACCHETTI.includes(id);

  /** Tipi divisi per famiglia, nell'ordine del modello. */
  famiglie(): { nome: string; tipi: Tipo[] }[] {
    const tipi = this.modello.tipi.filter((t) => !t.uno);
    return [...new Set(tipi.map((t) => t.famiglia))].map((nome) => ({
      nome,
      tipi: tipi.filter((t) => t.famiglia === nome),
    }));
  }

  private accesi = (): Dati[] => this.p.dati.pacchetti.filter((k) => k in PACCHETTI).map((k) => PACCHETTI[k]!);
  async carica() {
    const guai: string[] = [];
    const { adapter } = this.p.app.vault;
    const leggi = async (path: string) => ((await adapter.exists(path)) ? adapter.read(path) : null);
    const utente = await leggi(TIPI_MIEI);
    this.modello = leggiModello(BASE, utente, guai, this.accesi());
    // Cartelle rinominate o spostate dall'utente.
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
  /** File con l'estensione indicata in una cartella di `_gdr`; vuoto se la cartella non esiste. */
  async elenca(cartella: string, estensione: RegExp): Promise<string[]> {
    const { adapter } = this.p.app.vault;
    if (!(await adapter.exists(cartella))) return [];
    return (await adapter.list(cartella)).files.filter((f) => estensione.test(f)).sort();
  }
  /** A parità di id, la definizione dell'utente sostituisce quella predefinita. */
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
  /** I moduli inclusi sono aggiornati con il plugin; a parità di id prevale quello dell'utente. */
  private async leggiModuli(guai: string[]): Promise<Modulo[]> {
    const moduli = new Map<string, Modulo>();
    const dellUtente = new Set<string>();
    for (const { dati } of MODULI) {
      const m = leggiModulo(dati, "di serie", guai);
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
      diSerie = MODULI.find((m) => m.id === base);
    if (base && !diSerie) {
      guai.push(`${file}: modifica «${base}», che non è un gioco incluso nel plugin`);
      return null;
    }
    const m = leggiModulo(diSerie?.dati ?? scritto, file, guai, diSerie ? scritto : "");
    // Sono ammessi anche i tipi dei pacchetti disattivati, perché è verificata solo l'esistenza del nome.
    const tipi = [...DEL_NUCLEO, ...DEI_PACCHETTI, ...this.modello.tipi.map((t) => t.id)];
    for (const t of new Set([m?.campi, m?.tiri, m?.schede].flatMap((x) => Object.keys(x ?? {}))))
      if (!tipi.includes(t)) {
        const suo = forse(t, tipi);
        guai.push(`${file}: «${t}» non è un tipo di nota${suo && `. Forse «${suo}»?`}`);
      }
    return m;
  }

  // --- File dell'utente ---
  /** Errori di un file di `_gdr`, verificati prima del salvataggio. */
  prova(path: string, scritto: string): string[] {
    const guai: string[] = [];
    if (path.startsWith(CARTELLA)) this.unModulo(path, scritto, guai);
    else if (path.startsWith(LORO)) leggiAggiunta(scritto, path.split("/").pop()!, guai);
    else leggiModello(BASE, scritto, guai, this.accesi());
    return guai;
  }
  /** File modificabili dalle impostazioni. */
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
  /** Sposta il file nel cestino. I valori del gioco restano nelle note. */
  async cestina(path: string) {
    await this.p.app.vault.adapter.trashLocal(path);
    await this.carica();
    if (!this.modulo && this.p.dati.gioco) {
      this.p.dati.gioco = "";
      await this.p.salva();
    }
  }
  /** Scrive un nuovo modulo e ne restituisce l'id. */
  async nuovoGioco(b: BozzaGioco): Promise<string> {
    const { id, yaml } = scriviGioco(b, new Set(this.moduli.map((m) => m.id)), [
      ...this.modello.tipi.flatMap((t) => t.campi.map((c) => c.chiave)),
      ...this.modello.relazioni.map((r) => r.id),
    ]);
    await this.scrivi(await this.libero(id), yaml);
    return id;
  }
  /** Scrive una regola aggiuntiva e ne restituisce l'id. */
  async nuovaAggiunta(b: BozzaAggiunta): Promise<string> {
    const id = chiaveDi(b.nome, new Set(this.aggiunte.map((a) => a.id)));
    await this.scrivi(await this.libero(id, LORO), scriviAggiunta(b, id));
    return id;
  }
  /** Importa un modulo di gioco, verificandone la validità e senza sovrascrivere quelli esistenti. */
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
  /** Prepara un file da modificare, se assente, e ne restituisce il percorso. */
  private async prepara(path: string, scritto: string): Promise<string> {
    const { adapter } = this.p.app.vault;
    if (!(await adapter.exists(path))) {
      await this.p.note.cartella(CARTELLA);
      await adapter.write(path, scritto);
    }
    return path;
  }
  /** Copia integrale del gioco selezionato, non più aggiornata con il plugin. */
  async copiaModulo(): Promise<string | null> {
    const incluso = MODULI.find((m) => m.id === this.p.dati.gioco);
    return incluso ? this.prepara(`${CARTELLA}/${incluso.id}.yaml`, incluso.yaml) : null;
  }
  /** File delle regole della casa, limitato alle differenze rispetto al modulo originale. */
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
  # ricettazione: 0.2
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
