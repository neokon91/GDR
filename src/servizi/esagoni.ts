/** @file Gestione delle mappe a esagoni: spostamento del gruppo, contenuto delle caselle e versione per i giocatori. */
import { Notice, type TFile } from "obsidian";
import { bloccoSano } from "../cuore/blocchi";
import { ritaglia } from "../cuore/azgaar/esagoni";
import {
  angoli,
  cE,
  centro,
  climaDi,
  conEsagoni,
  disegna,
  fileTerreno,
  inventa,
  leggiEsagoni,
  misure,
  racconta,
  scriviEsagoni,
  senzaEsagoni,
  terrenoDi,
  territori,
  VUOTA,
  type Casella,
  type Esagoni as Griglia,
  type Lettera,
  type Mare,
  type Vista,
} from "../cuore/esagoni";
import { aggiungi, fiumi, intera, senza, strade, viaggio } from "../cuore/percorsi";
import { iconaDi } from "../cuore/segnaposti";
import type { Data } from "../cuore/calendario";
import { perNome, testo } from "../cuore/valori";
import { ScegliNota, eVoce } from "../finestre/scegli";
import type Nucleo from "../main";
import { disegnaPng } from "./invia";
import type { Nota } from "./indice";

/** Strumenti di disegno: fiume, strada, gomma. */
export type Linea = "fiumi" | "vie" | "gomma";
export type Da = "vuota" | "caso" | "azgaar" | "dintorni";
/** Scala per i dintorni di un luogo. */
const DINTORNI = { km: 10, colonne: 15, righe: 12 };
const POSTI = ["regione", "natura", "piano"];
/** Risoluzione del PNG esportato in Atlas, in pixel per unità del disegno. */
const FITTO = 3;
/** Colori territoriali, leggibili sulla mappa in ogni tema. Il blu è l'ultimo, perché usato anche per la selezione. */
const TINTE = ["#7b3fa0", "#c2410c", "#0f766e", "#be185d", "#a16207", "#334155", "#4d7c0f", "#1d4ed8"];

export class EsagoniDelMondo {
  constructor(private p: Nucleo) {}

  puo = (n: Nota): boolean => n.tipo === "mondo" || (n.tipo === "luogo" && POSTI.includes(testo(n.fm.genere)));
  /** `esagoni`: `true` oppure il collegamento alla scena di Atlas generata. */
  ha = (n: Nota): boolean => !!n.fm.esagoni;
  /** Indica se la mappa della nota è il disegno completo, da non mostrare ai giocatori. */
  eIntera = (n: Nota): boolean => typeof n.fm.esagoni === "string" && n.fm.esagoni === n.fm.mappa;
  private campagna(): string {
    const a = this.p.campagne.attiva();
    return a ? `[[${a.nome}]]` : "";
  }
  async leggi(n: Nota): Promise<Griglia | null> {
    return leggiEsagoni(bloccoSano(await this.p.app.vault.cachedRead(n.file), "esagoni"), this.campagna());
  }
  daDati = (d: Record<string, unknown>) => leggiEsagoni(d, this.campagna());
  /** Mappa in uso: quella del luogo più vicino al gruppo. */
  attiva(): Nota | null {
    const mondo = this.p.indice.mondo();
    return [...this.p.qui.giro(), ...(mondo ? [mondo] : [])].find(this.ha) ?? null;
  }

  // --- Creazione ed eliminazione ---
  /** Regno di Azgaar associato alla nota: `null` per l'intero mondo, `undefined` se non disponibile. */
  private regno(n: Nota): number | null | undefined {
    if (!this.p.azgaar.file()) return undefined;
    if (n.tipo === "mondo") return null;
    const m = /^(?:terra|regno):(\d+)$/.exec(testo(n.fm.azgaar));
    return m ? Number(m[1]) : undefined;
  }
  daAzgaar = (n: Nota): boolean => this.regno(n) !== undefined;
  /** Centro dell'area di gioco: posizione del gruppo, se interna, o capoluogo. */
  centroDi(n: Nota): { nome: string; x: number; y: number } | null {
    const { qui, azgaar } = this.p,
      dentro = this.sotto(n),
      cerca = [
        n,
        ...qui.giro().filter((x) => dentro.some((y) => y.file === x.file)),
        ...qui.verso(n, "capoluogo_di", true),
        ...dentro,
      ];
    if (!azgaar.file()) return null;
    for (const x of cerca) {
      const chiave = testo(x.fm.azgaar),
        dove = /^(terra|regno):/.test(chiave) ? null : azgaar.registro?.cose[chiave]?.dove;
      if (dove) return { nome: x.nome, ...dove };
    }
    return null;
  }
  async comincia(n: Nota, da: Da, colonne = 12, righe = 10, km = 10, mare: Mare = "niente") {
    const { p } = this;
    let g: Griglia = {
      colonne,
      righe,
      km,
      terreno: new Map(),
      caselle: new Map(),
      fiumi: [],
      vie: [],
      visti: new Set(),
      qui: "",
      ore: 0,
      strada: [],
      passo: "normale",
    };
    const centro = da === "dintorni" ? this.centroDi(n) : null;
    if (da === "azgaar" || centro) {
      const a = await p.azgaar.aperta();
      if (typeof a === "string") return void new Notice(a);
      const t = ritaglia(
        a.mappa,
        centro ? { ...DINTORNI, x: centro.x * a.mappa.larga, y: centro.y * a.mappa.alta } : (this.regno(n) ?? null),
      );
      if (!t) return void new Notice("Impossibile ricavare il terreno da questa mappa.");
      g = { ...g, colonne: t.colonne, righe: t.righe, km: t.km, terreno: t.terreno, fiumi: t.fiumi, vie: t.vie };
      const note = p.azgaar.note(),
        dentro = new Set(this.sotto(n).map((x) => x.file.path));
      for (const [chiave, cosa] of Object.entries(p.azgaar.registro?.cose ?? {})) {
        const x = note.get(chiave);
        if (!x || !cosa.dove || chiave.startsWith("terra:") || !dentro.has(x.file.path)) continue;
        const i = t.dove(cosa.dove.x * a.mappa.larga, cosa.dove.y * a.mappa.alta);
        // Un esagono contiene un solo luogo; gli altri sono citati nella descrizione. Una città costiera rende
        // l'esagono terrestre.
        if (i && g.terreno.get(i) === "a") g.terreno.set(i, "k");
        const c = i && g.caselle.get(i);
        if (c) c.testo = [c.testo, p.note.link(x.file, n.file.path)].filter(Boolean).join(", ");
        else if (i) g.caselle.set(i, { luogo: p.note.link(x.file, n.file.path), testo: "" });
      }
    } else if (da === "caso") {
      const seme = Date.now() % 1e9;
      g.terreno = inventa(g, climaDi(this.clima(n)), seme, mare);
      g.fiumi = fiumi(g, seme);
    }
    const righeYaml = [`km: ${g.km}`, "terreno:", ...fileTerreno(g).map((x) => `  - "${x}"`)].join("\n");
    await p.annulla.insieme(async () => {
      await p.note.cambiaTesto(n.file.path, (t) => conEsagoni(t, righeYaml));
      if (g.caselle.size || g.fiumi.length || g.vie.length) await this.scrivi(n, g);
      await p.note.cambiaFm(n.file, (fm) => void (fm.esagoni = true));
    });
  }
  async togli(n: Nota) {
    await this.p.note.cambiaTesto(n.file.path, senzaEsagoni);
    await this.p.note.cambiaFm(n.file, (fm) => void delete fm.esagoni);
  }
  private clima = (n: Nota) => [testo(n.fm.clima), testo(n.fm.terreno)].join(" ");
  /** Luoghi contenuti, a qualsiasi livello. */
  private sotto(n: Nota): Nota[] {
    if (n.tipo === "mondo") return this.p.indice.diTipo("luogo");
    const r = this.p.config.modello.relazioni.find((x) => x.id === "si_trova_in");
    return r
      ? this.p.indice.diTipo("luogo").filter((x) => this.p.indice.catena(x, r).some((y) => y.file === n.file))
      : [];
  }

  // --- Modifica ---
  scrivi(n: Nota, g: Griglia) {
    return this.p.note.cambiaBlocco(n.file.path, "esagoni", (d) => scriviEsagoni(d, g, this.campagna()));
  }
  dipingi(n: Nota, g: Griglia, quali: Iterable<string>, l: Lettera | typeof VUOTA) {
    const terreno = new Map(g.terreno);
    for (const i of quali)
      if (l === VUOTA) terreno.delete(i);
      else terreno.set(i, l);
    return this.scrivi(n, { ...g, terreno });
  }
  /** Aggiunge un tratto o ne cancella una parte. */
  traccia(n: Nota, g: Griglia, quali: string[], che: Linea) {
    if (che === "gomma") {
      const via = new Set(quali),
        si = (i: string) => via.has(i);
      return this.scrivi(n, { ...g, fiumi: senza(g.fiumi, si), vie: senza(g.vie, si) });
    }
    return this.scrivi(n, { ...g, [che]: aggiungi(g[che], intera(g, quali)) });
  }
  /** Esagoni associati a un luogo. */
  abitati = (n: Nota, g: Griglia): string[] => [...g.caselle.keys()].filter((i) => this.luogo(n, g, i));
  unisci(n: Nota, g: Griglia) {
    return this.scrivi(n, { ...g, vie: strade(g, this.abitati(n, g)) });
  }
  scorri(n: Nota, g: Griglia) {
    return this.scrivi(n, { ...g, fiumi: fiumi(g, Date.now() % 1e9) });
  }
  /** Popola circa un terzo degli esagoni terrestri vuoti. */
  daPopolare(g: Griglia): string[] {
    const vuoti = [...g.terreno].flatMap(([i, l]) =>
      l !== "a" && !g.visti.has(i) && !g.caselle.get(i)?.luogo && !g.caselle.get(i)?.testo ? [i] : [],
    );
    for (let k = vuoti.length - 1; k > 0; k--) {
      const j = Math.floor(Math.random() * (k + 1));
      [vuoti[k], vuoti[j]] = [vuoti[j]!, vuoti[k]!];
    }
    return vuoti.slice(0, Math.ceil(vuoti.length / 3));
  }
  popola(n: Nota, g: Griglia, quali: string[]) {
    const { qui } = this.p,
      che = qui.generatori.find((x) => x.id === "scoperta")!,
      caselle = new Map(g.caselle);
    for (const i of quali) {
      let t = "";
      // Esclude la regione stessa dai riferimenti.
      for (let prove = 0; prove < 8 && (!t || t.includes(`[[${n.nome}`)); prove++)
        t = testo(qui.genera(che).campi.in_breve);
      caselle.set(i, { luogo: "", testo: t });
    }
    return this.scrivi(n, { ...g, caselle });
  }
  riempi(n: Nota, g: Griglia) {
    return this.scrivi(n, { ...g, terreno: inventa(g, climaDi(this.clima(n)), Date.now() % 1e9) });
  }
  casella(n: Nota, g: Griglia, i: string, che: Partial<Casella>) {
    const caselle = new Map(g.caselle);
    caselle.set(i, { luogo: "", testo: "", ...g.caselle.get(i), ...che });
    return this.scrivi(n, { ...g, caselle });
  }
  /** Elementi eliminati dalla riduzione della mappa. */
  fuori = (g: Griglia, colonne: number, righe: number): number =>
    [...new Set([...g.caselle.keys(), ...g.visti])].filter((i) => !cE({ colonne, righe }, i)).length;
  misura(n: Nota, g: Griglia, colonne: number, righe: number, km: number) {
    const m = { colonne, righe },
      resta = (i: string) => cE(m, i);
    return this.scrivi(n, {
      ...g,
      ...m,
      km,
      visti: new Set([...g.visti].filter(resta)),
      qui: resta(g.qui) ? g.qui : "",
      strada: g.strada.filter(resta),
      fiumi: senza(g.fiumi, (i) => !resta(i)),
      vie: senza(g.vie, (i) => !resta(i)),
    });
  }
  esplorato(n: Nota, g: Griglia, i: string, si: boolean) {
    const visti = new Set(g.visti);
    if (si) visti.add(i);
    else visti.delete(i);
    return this.scrivi(n, { ...g, visti });
  }
  luogo(n: Nota, g: Griglia, i: string): Nota | null {
    const dove = g.caselle.get(i)?.luogo,
      f = dove ? this.p.note.risolvi(dove, n.file.path) : null;
    return f ? this.p.indice.nota(f.path) : null;
  }
  /** Associa un luogo a un esagono. I luoghi nuovi ne ereditano il terreno. */
  scegliLuogo(n: Nota, g: Griglia, i: string) {
    const { p } = this,
      r = p.config.modello.relazioni.find((x) => x.id === "si_trova_in");
    new ScegliNota(p, new Set(["luogo"]), n.file.path, (v) => {
      if (eVoce(v)) return;
      void p.annulla.insieme(async () => {
        const nuova = typeof v === "string",
          terreno = terrenoDi(g.terreno.get(i) ?? ""),
          scritto = g.caselle.get(i)?.testo ?? "";
        const f = nuova
          ? await p.note.crea("luogo", v, {
              genere: "natura",
              ...(terreno && { terreno }),
              ...(scritto && { in_breve: scritto }),
            })
          : v.file;
        if (!f) return;
        const x: Nota = nuova ? { file: f, nome: f.basename, tipo: "luogo", fm: {} } : v;
        if (r && n.tipo === "luogo" && (nuova || !p.qui.verso(x, "si_trova_in").length))
          await p.legami.lega(x, n, { relazione: r, inversa: false });
        // La descrizione è trasferita alla nota e sostituita dal collegamento.
        await this.casella(n, g, i, { luogo: p.note.link(f, n.file.path), ...(nuova && { testo: "" }) });
      });
    }).open();
  }

  // --- Controllo territoriale ---
  /** Fazioni che hanno controllato almeno un luogo, ciascuna con un colore stabile. */
  poteri(n: Nota, g: Griglia): { nota: Nota; colore: string }[] {
    const chi = new Map<string, Nota>();
    for (const i of this.abitati(n, g))
      for (const c of this.p.tempo.padroni(this.luogo(n, g, i)!, n)) chi.set(c.nota.file.path, c.nota);
    return [...chi.values()].sort(perNome).map((nota, k) => ({ nota, colore: TINTE[k % TINTE.length]! }));
  }
  /** Intervallo di anni in cui il controllo cambia, esteso alla data corrente. */
  anni(n: Nota, g: Griglia): number[] {
    const { tempo, config } = this.p,
      oggi = tempo.oggi(),
      giorni = this.abitati(n, g).flatMap((i) => tempo.passaggi(this.luogo(n, g, i)!, n).map((d) => d.giorno)),
      anni = [...giorni, ...(oggi === null ? [] : [oggi])].map((x) => Math.floor(x / config.calendario.anno));
    return anni.length ? [Math.min(...anni), Math.max(...anni)] : [];
  }
  /**
   * Controllo di ogni esagono a una data e numero di luoghi per fazione, comprese quelle senza territori. Senza data
   * usa quella corrente.
   */
  politica(n: Nota, g: Griglia, d: Data | null, raggio: number) {
    const poteri = this.poteri(n, g),
      colore = new Map(poteri.map((x) => [x.nota.file.path, x.colore])),
      sedi = new Map<string, string>(),
      quanti = new Map<string, number>();
    for (const i of this.abitati(n, g)) {
      const di = this.p.tempo.padrone(this.luogo(n, g, i)!, n, d)?.file.path;
      if (!di) continue;
      sedi.set(i, di);
      quanti.set(di, (quanti.get(di) ?? 0) + 1);
    }
    const suoli = territori(g, sedi, raggio);
    return {
      territori: new Map([...suoli].map(([i, di]) => [i, colore.get(di)!])),
      di: (i: string): Nota | null => poteri.find((x) => x.nota.file.path === suoli.get(i))?.nota ?? null,
      chi: poteri.map((x) => ({ ...x, luoghi: quanti.get(x.nota.file.path) ?? 0 })),
    };
  }

  // --- Viaggio ---
  private strada(g: Griglia, a: string): { via: string[]; ore: number } {
    return viaggio(g, g.qui, a, g.passo, (t) => this.p.config.modulo?.regole.viaggio.terreni[t]?.passo);
  }
  /** Ore necessarie per raggiungere un esagono. */
  quanto(g: Griglia, i: string): number {
    return g.qui && g.qui !== i ? this.strada(g, i).ore : 0;
  }
  /**
   * Sposta il gruppo. Il primo posizionamento non ha durata; i successivi conteggiano le ore ed esplorano gli esagoni
   * attraversati.
   */
  async vai(n: Nota, g: Griglia, i: string, prendi?: (t: string) => void) {
    const { p } = this,
      primo = !g.qui,
      via = primo ? [i] : this.strada(g, i).via,
      quante = this.quanto(g, i),
      x = this.luogo(n, g, i),
      r = p.config.modello.relazioni.find((y) => y.id === "si_trova_in"),
      meta = x ?? (n.tipo === "luogo" ? n : null);
    await p.annulla.insieme(async () => {
      await this.scrivi(n, {
        ...g,
        visti: new Set([...g.visti, ...via]),
        qui: i,
        ore: g.ore + quante,
        strada: primo ? [i] : [...(g.strada.length ? g.strada : [g.qui]), ...via],
      });
      // Aggiorna la posizione del gruppo al luogo dell'esagono o, in sua assenza, alla regione.
      if (r && meta)
        for (const pg of p.indice.gruppo())
          if (!p.qui.verso(pg, "si_trova_in").some((y) => y.file === meta.file))
            await p.legami.lega(pg, meta, { relazione: r, inversa: false });
    });
    const t = terrenoDi(g.terreno.get(i) ?? "");
    prendi?.(x ? `Vi spostate: [[${x.nome}]]` : racconta(i, t));
  }
  /** Allinea la posizione sulla mappa quando il gruppo raggiunge un luogo con un'altra funzione. */
  async raggiunto(luogo: Nota) {
    const n = this.attiva(),
      g = n && (await this.leggi(n));
    if (!n || !g) return;
    const i = [...g.caselle.keys()].find((x) => this.luogo(n, g, x)?.file === luogo.file);
    if (!i || i === g.qui) return;
    const via = g.qui ? this.strada(g, i).via : [i];
    await this.scrivi(n, {
      ...g,
      visti: new Set([...g.visti, ...via]),
      qui: i,
      strada: g.qui ? [...(g.strada.length ? g.strada : [g.qui]), ...via] : [i],
    });
  }
  passo(n: Nota, g: Griglia, passo: Griglia["passo"]) {
    return this.scrivi(n, { ...g, passo });
  }
  /** Azzera le ore di marcia giornaliere. */
  async riposo(n: Nota, g: Griglia) {
    await this.scrivi(n, { ...g, ore: 0 });
    if (this.p.tempo.oggi() !== null) this.p.tempo.chiedi(1, `Marcia di ${scriviOre(g.ore)}: il gruppo si accampa.`);
  }

  // --- Visualizzazione ---
  disegna(n: Nota, g: Griglia, v: Omit<Vista, "nome">): string {
    const nomi = (i: string) => {
      const x = this.luogo(n, g, i);
      return x && (v.per === "master" || (x.fm.svelata === true && !x.altrui)) ? x.nome : "";
    };
    return disegna(g, { ...v, nome: nomi, titolo: `${n.nome}, mappa a esagoni` });
  }
  /** Mappa per i giocatori; vuota in assenza di esagoni esplorati. */
  async perIGiocatori(n: Nota, dove?: (x: Nota) => string): Promise<string> {
    const g = await this.leggi(n);
    if (!g) return "";
    return this.disegna(n, g, {
      per: "giocatori",
      ...(dove && {
        dove: (i) => {
          const x = this.luogo(n, g, i);
          return x ? dove(x) : "";
        },
      }),
    });
  }
  /** Esporta la mappa in una scena di Atlas, con griglia esagonale e segnaposti. */
  async inAtlas(n: Nota, g: Griglia) {
    const m = misure(g),
      tutta = { ...g, visti: new Set(g.terreno.keys()), strada: [], qui: "", caselle: new Map<string, Casella>() };
    // Il disegno ha un margine di un'unità.
    const png = await disegnaPng(
      `<div>${disegna(tutta, { per: "giocatori" })}</div>`,
      "svg{display:block;width:100%;height:auto}",
      Math.round(m.larga + 2),
      FITTO,
    );
    const posati = [...g.caselle.keys()].flatMap((i) => {
      const x = this.luogo(n, g, i);
      return x ? [{ path: x.file.path, icona: iconaDi(x.nome, x.fm), ...frazione(g, i) }] : [];
    });
    await this.p.atlas.daDisegno(
      n,
      await png.arrayBuffer(),
      posati,
      Math.round(m.larga + 2) * FITTO,
      Math.round((m.alta + 2) * FITTO),
      { esagono: m.esagono * FITTO, x: FITTO, y: FITTO, km: g.km, scoperti: this.scoperti(g) },
    );
    new Notice("In Atlas la nebbia copre le aree non esplorate.", 6000);
  }
  /** Esagoni esplorati, con i vertici in coordinate della scena. */
  private scoperti = (g: Griglia) =>
    new Map([...g.visti].map((i) => [i, angoli(i).map(([x, y]) => ({ x: (x + 1) * FITTO, y: (y + 1) * FITTO }))]));
  /** Scena di Atlas generata dalla mappa. */
  scena(n: Nota): TFile | null {
    const f = typeof n.fm.esagoni === "string" ? this.p.note.risolvi(n.fm.esagoni, n.file.path) : null;
    return f?.extension === "atlasmap" ? f : null;
  }
  /** Rimuove la nebbia dagli esagoni esplorati dopo la creazione della scena. Quella manuale è conservata. */
  async nebbia(n: Nota, g: Griglia) {
    const f = this.scena(n);
    if (!f) return;
    await this.p.atlas.nebbia(f, this.scoperti(g));
    new Notice("La nebbia di Atlas segue gli esagoni esplorati.");
  }
}
const frazione = (g: Griglia, i: string) => {
  const m = misure(g),
    [x, y] = centro(i);
  return { x: (x + 1) / (m.larga + 2), y: (y + 1) / (m.alta + 2) };
};
/** Formati: «un'ora», «mezz'ora», «6 ore e mezza». */
export function scriviOre(n: number): string {
  const intere = Math.floor(n),
    mezza = n - intere >= 0.5;
  if (!intere) return mezza ? "mezz'ora" : "meno di un'ora";
  return `${intere === 1 ? "un'ora" : `${intere} ore`}${mezza ? " e mezza" : ""}`;
}
