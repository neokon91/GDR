/** @file Generazione del sito dei giocatori. I criteri di pubblicazione sono definiti in `cuore/sito.ts`. */
import { lista, numero, perNome, testo } from "../cuore/valori";
import { MarkdownView, Notice, type TFile } from "obsidian";
import { bloccoSano } from "../cuore/blocchi";
import { eImmagine, leggibile, pubblico, senzaLink, type Tipo } from "../cuore/modello";
import { riassumi } from "../cuore/sessione";
import {
  senzaIdentita,
  ancora,
  nomeSito,
  perIGiocatori,
  perTutti,
  sito,
  titoliDi,
  TITOLO_SEZIONE,
  type Momento,
  type Pagina,
} from "../cuore/sito";
import { cronologia } from "../cuore/tempo";
import type { Carta } from "../cuore/carta";
import type Nucleo from "../main";
import { suFoglio } from "./figure";
import { CARATTERI } from "./documenti";
import type { Nota } from "./indice";
import type { NotaDatata } from "./tempo";

const LATO_MASSIMO = 900;
/** Risoluzione superiore per le mappe, che contengono testo. */
const LATO_MAPPA = 1600;

export class Sito {
  constructor(private p: Nucleo) {}

  /** Note visibili ai giocatori, escluse quelle di altre campagne. */
  svelate(): Nota[] {
    const { indice } = this.p;
    return indice
      .tutte()
      .filter((n) => n.fm.svelata === true && !n.altrui && (n.tipo !== "campagna" || n === indice.campagna()));
  }
  haSezione(f: TFile): boolean {
    const titoli = this.p.app.metadataCache.getFileCache(f)?.headings ?? [];
    return titoli.some((h) => h.heading.trim().toLowerCase() === TITOLO_SEZIONE.toLowerCase());
  }
  /** Inserisce la sezione prima dei collegamenti e vi posiziona il cursore. */
  async scriviSezione(f: TFile) {
    const titolo = `## ${TITOLO_SEZIONE}`;
    await this.p.note.cambiaTesto(f.path, (t) => {
      const i = t.lastIndexOf("```gdr-legami");
      if (i < 0) return `${t.trimEnd()}\n\n${titolo}\n\n\n`;
      return `${t.slice(0, i).trimEnd()}\n\n${titolo}\n\n\n\n${t.slice(i)}`;
    });
    const vista = this.p.app.workspace.getActiveViewOfType(MarkdownView);
    if (vista?.file?.path !== f.path) return;
    window.setTimeout(() => {
      const { editor } = vista;
      const n = editor.getValue().split("\n").indexOf(titolo);
      if (n < 0) return;
      const qui = { line: n + 2, ch: 0 };
      editor.setCursor(qui);
      editor.scrollIntoView({ from: { line: n, ch: 0 }, to: qui }, true);
      editor.focus();
    }, 150);
  }

  /** Aggiunge un testo alla sezione per i giocatori. La nota è pubblicata solo su richiesta. */
  async mostra(f: TFile, brano: string) {
    const { note, annulla, campagne, indice } = this.p;
    let prima = "",
      dopo: string | null = null;
    await note.cambiaTesto(f.path, (t) => (dopo = perTutti((prima = t), brano)) ?? t);
    if (dopo === null) {
      new Notice("Il testo è già visibile ai giocatori, oppure contiene un blocco che non si può pubblicare.");
      return;
    }
    annulla.testo(f, prima, dopo);
    const n = indice.nota(f.path);
    if (!n || n.fm.svelata === true) {
      new Notice(`Aggiunto a «${TITOLO_SEZIONE}».`);
      return;
    }
    const avviso = new Notice(
      createFragment((x) => {
        x.appendText(
          `Aggiunto a «${TITOLO_SEZIONE}». La nota non è ancora pubblicata: pubblicandola, i giocatori ne vedono anche i campi non riservati. `,
        );
        x.createEl("button", { text: "Pubblica la nota" }).onclick = () => {
          avviso.hide();
          void campagne.segna(n, "svelata", true);
        };
      }),
      12000,
    );
  }

  /** Pagine pubblicate e relativi collegamenti. */
  async raccogli(): Promise<{ pagine: Pagina[]; trova: (link: string, da: string) => string | null }> {
    const { config } = this.p,
      note = this.svelate().sort(perNome);
    const svelate = new Set(note.map((n) => n.file.path));
    const pagine: Pagina[] = [];
    for (const t of config.modello.tipi)
      for (const n of note.filter((x) => x.tipo === t.id)) pagine.push(await this.pagina(n, t, svelate));

    const trova = (link: string, da: string) => {
      const f = this.p.note.risolvi(link, da);
      return f && svelate.has(f.path) ? f.path : null;
    };
    return { pagine, trova };
  }
  /** Sezione «Per i giocatori», escluse le parti riservate a un singolo giocatore. */
  perTutti = (t: string): string => {
    const { indice, schede } = this.p;
    return perIGiocatori(
      t,
      undefined,
      indice
        .tutte()
        .filter(schede.puo)
        .flatMap((n) => titoliDi(n.nome)),
    );
  };

  async genera(apri = true): Promise<string | null> {
    const { app, dati } = this.p;
    if (!this.svelate().length) {
      new Notice("Nessuna nota pubblicata: selezionare «Pubblica nel sito dei giocatori» in una nota.");
      return null;
    }
    const { pagine, trova } = await this.raccogli();
    const piu = this.p.campagne.tutte().length > 1 ? this.p.campagne.attiva() : null;
    const path = nomeSito(piu ? `${dati.mondo}, ${piu.nome}` : dati.mondo);
    await app.vault.adapter.write(
      path,
      sito(dati.mondo, pagine, trova, {
        aspetto: dati.aspettoSito,
        premessa: senzaLink(this.premessa()),
        caratteri: CARATTERI,
        storia: this.storia(),
        bacheca: this.p.bacheca.avvisi(),
        mondoId: this.p.indice.mondo()?.file.path ?? "",
      }),
    );
    const quante = `${pagine.length} ${pagine.length === 1 ? "pagina" : "pagine"}`;
    new Notice(`Sito aggiornato: ${quante}. File «${path}», nella cartella del vault, da inviare ai giocatori.`, 8000);
    if (apri) (app as unknown as { openWithDefaultApp?: (p: string) => void }).openWithDefaultApp?.(path);
    return path;
  }
  private async pagina(n: Nota, t: Tipo, svelate: Set<string>): Promise<Pagina> {
    const grezzo = await this.p.app.vault.cachedRead(n.file);
    const legami = new Map<string, string[]>();
    for (const l of this.p.indice.legami(n)) {
      if (!l.relazione.svelabile || !l.altra || !svelate.has(l.altra.file.path)) continue;
      legami.set(l.etichetta, [...(legami.get(l.etichetta) ?? []), l.altra.file.path]);
    }
    const svelato = (link: string) => svelate.has(this.p.note.risolvi(link, n.file.path)?.path ?? "");
    const { foglio } = await this.foglio(n, svelate);
    const pulito = (x: string) => this.senzaIdentita(x, n.file.path);
    return {
      id: n.file.path,
      nome: n.nome,
      tipo: t.nome,
      gruppo: t.cartella.split("/").pop()!,
      testo: pulito(
        n.tipo === "sessione"
          ? `${this.riassunto(n, grezzo, svelato)}\n\n${this.perTutti(grezzo)}`
          : this.perTutti(grezzo),
      ),
      fatti: foglio ? [] : this.fatti(n, t).map(([k, v]): [string, string] => [k, pulito(v)]),
      legami: [...legami],
      ...(n.tipo === "personaggio" && n.fm.genere !== "giocante" ? { presenta: this.inBreve(n) } : {}),
      ...(n.tipo === "sessione" && {
        sessione: { numero: numero(n.fm.numero) ?? 0, quando: testo(n.fm.quando) },
        diario: pulito(this.diario(grezzo)),
      }),
      ...(n.fm.citta ? { pianta: await this.p.piante.immagine(n) } : {}),
      ...(await this.mappa(n, svelate)),
      ...(n.fm.mappa_svelata === true && this.p.esagoni.ha(n)
        ? { esagoni: await this.p.esagoni.perIGiocatori(n, (x) => `#${ancora(x.file.path)}`) }
        : {}),
      ...(n.fm.stemma ? { stemma: true } : {}),
      // Il documento impaginato comprende già testo e immagine.
      ...(foglio && { foglio }),
      immagine: foglio ? "" : await this.figura(this.p.note.risolvi(n.fm.immagine, n.file.path)),
    };
  }
  /** Cronologia pubblica: solo note pubblicate, campi non riservati ed eventi trascorsi. */
  storia(tutto = false): Momento[] {
    const { indice, tempo, config } = this.p,
      note = new Set(this.svelate().map((n) => n.file.path)),
      detto = (n: Nota, chiave: string) => {
        const c = config.tipo(n.tipo)?.campi.find((x) => x.chiave === chiave);
        return c && (tutto || pubblico(n.tipo, c)) ? testo(n.fm[chiave]) : "";
      };
    const fatti: NotaDatata[] = indice.nelTempo().filter((n) => {
      const quando = config.tipo(n.tipo)?.data ?? "";
      return !n.scade && n.tipo !== "sessione" && !!detto(n, quando);
    });
    const vite = tempo.vite().filter((n) => detto(n, n.campo ?? ""));
    return cronologia(config.calendario, [...fatti, ...vite])
      .datate.filter((x) => tutto || (note.has(x.nota.file.path) && tempo.successo(x.nota.data)))
      .map(({ nota: n }) => ({
        id: n.file.path,
        nome: n.nome,
        quando: n.data,
        cosa: n.cosa ?? "",
        frase: n.cosa ? "" : detto(n, "in_breve"),
        epoca: n.tipo === "epoca",
      }));
  }
  /** Descrizione del mondo, se pubblicata. */
  premessa(): string {
    const { indice, config } = this.p,
      n = indice.mondo(),
      c = n?.fm.svelata === true && config.tipo("mondo")?.campi.find((x) => x.chiave === "in_breve");
    return n && c && pubblico(n.tipo, c) ? testo(n.fm.in_breve) : "";
  }
  /** Descrizione breve, se non riservata. */
  private inBreve(n: Nota): string {
    const c = this.p.config.tipo(n.tipo)?.campi.find((x) => x.chiave === "in_breve");
    return c && pubblico(n.tipo, c) ? senzaLink(testo(n.fm.in_breve)) : "";
  }
  /** Personaggi citati nel testo, limitati a quelli pubblicati, con la descrizione breve. */
  chiSono(t: string, da: string): string[] {
    const { indice, note } = this.p;
    const chi = new Set(
      (this.senzaIdentita(t, da).match(/\[\[[^\]]+\]\]/g) ?? []).map((l) =>
        indice.nota(note.risolvi(l, da)?.path ?? ""),
      ),
    );
    return [...chi].flatMap((n) => {
      const frase = n ? this.inBreve(n) : "";
      return n?.tipo === "personaggio" && n.fm.genere !== "giocante" && n.fm.svelata === true && frase
        ? [`${n.nome}: ${frase}`]
        : [];
    });
  }
  /** Campi pubblici compilati. */
  fatti(n: Nota, t: Tipo): [string, string][] {
    return t.campi.flatMap((c): [string, string][] => {
      const v = n.fm[c.chiave];
      const valore = v === true ? "sì" : v === false ? "" : leggibile(c, v);
      return !pubblico(t.id, c) || !valore ? [] : [[c.etichetta, valore]];
    });
  }
  /** Diario dei giocatori, se pubblicato nella sessione. */
  private diario(grezzo: string): string {
    const d = bloccoSano(grezzo, "sessione");
    return d.diario === true
      ? lista(d.giocatori)
          .map((x) => `- ${testo(x)}`)
          .join("\n")
      : "";
  }
  /** I soprannomi non sono collegati, per non rivelare l'identità. */
  senzaIdentita = (t: string, da: string): string =>
    senzaIdentita(t, (l) => lista(this.p.indice.nota(this.p.note.risolvi(l, da)?.path ?? "")?.fm.aliases).map(testo));
  /** Valore di un campo pubblico; vuoto se riservato. */
  campo(n: Nota, chiave: string): string {
    const c = this.p.config.tipo(n.tipo)?.campi.find((x) => x.chiave === chiave);
    return c && pubblico(n.tipo, c) ? senzaLink(leggibile(c, n.fm[chiave])) : "";
  }
  /** Eventi e scoperte della sessione, senza titolo; vuoto se il blocco non è valido. */
  private riassunto(n: Nota, grezzo: string, svelato: (link: string) => boolean): string {
    try {
      return riassumi(n.nome, bloccoSano(grezzo, "sessione"), [], svelato).split("\n").slice(1).join("\n");
    } catch {
      return "";
    }
  }
  private async foglio(n: Nota, svelate: Set<string>): Promise<{ foglio?: string }> {
    if (!this.p.documenti.e(n)) return {};
    const foglio = await this.p.documenti.foglio(n, true, (l) => {
      const f = this.p.note.risolvi(l, n.file.path);
      return f && svelate.has(f.path) ? f.path : null;
    });
    return foglio ? { foglio } : {};
  }
  /** Mappa con i luoghi pubblicati, collegati alle rispettive pagine. */
  private async mappa(n: Nota, svelate: Set<string>): Promise<{ mappa?: Carta }> {
    const f = n.fm.mappa_svelata === true && (await this.p.platea.mappaLetta(n));
    if (!f) return {};
    const mappa = await this.p.carte.fai(
      n,
      f,
      await this.figura(f, LATO_MAPPA),
      (x) => svelate.has(x.file.path),
      (x) => `#${ancora(x.file.path)}`,
    );
    return mappa?.immagine ? { mappa } : {};
  }
  /** Immagine ridotta e incorporata, per mantenere il sito in un unico file. */
  async figura(f: TFile | null, lato = LATO_MASSIMO): Promise<string> {
    if (!f || !eImmagine(f.path)) return "";
    try {
      return (await suFoglio(this.p.app, f, lato)).toDataURL("image/webp", 0.8);
    } catch {
      return "";
    }
  }
}
