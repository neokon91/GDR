// IL LIBRO DEL MONDO: raccoglie le note da impaginare, per chi conduce o per i giocatori.
import { Notice } from "obsidian";
import { libro, prosa, type Capitolo, type VoceLibro } from "../cuore/libro";
import { leggibile, nomeFile, type Tipo } from "../cuore/modello";
import { perNome, testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "./indice";

const CARTELLA = "Documenti",
  DEL_TAVOLO = "Al tavolo";
export type Scelte = { giocatori: boolean; famiglie: string[] };

export class LibroDelMondo {
  constructor(private p: Nucleo) {}

  /** Quante note ci sarebbero, famiglia per famiglia. */
  famiglie(giocatori: boolean): { nome: string; quante: number; subito: boolean }[] {
    return this.p.config.famiglie().map(({ nome, tipi }) => ({
      nome,
      quante: tipi.reduce((n, t) => n + this.note(t, giocatori).length, 0),
      // Sessioni e scontri sono appunti di gioco: nel libro di un mondo si aggiungono, non si danno per scontati.
      subito: nome !== DEL_TAVOLO,
    }));
  }
  private note = (t: Tipo, giocatori: boolean): Nota[] =>
    this.p.indice
      .diTipo(t.id)
      .filter((n) => !n.altrui && (!giocatori || n.fm.svelata === true))
      .sort(perNome);

  async genera({ giocatori, famiglie }: Scelte, apri = true): Promise<string | null> {
    const { app, dati, indice, note, sito, config } = this.p,
      mondo = indice.mondo(),
      { pagine, trova } = await sito.raccogli(),
      pubblicate = new Map(pagine.map((x) => [x.id, x]));
    const capitoli: Capitolo[] = [];
    for (const { nome, tipi } of config.famiglie()) {
      if (!famiglie.includes(nome)) continue;
      for (const t of tipi) {
        const voci: VoceLibro[] = [];
        for (const n of this.note(t, giocatori)) voci.push(await this.voce(n, t, giocatori, pubblicate));
        capitoli.push({ nome: t.cartella.split("/").pop()!, voci });
      }
    }
    if (!capitoli.some((c) => c.voci.length)) {
      new Notice(giocatori ? "Nessuna nota pubblicata nelle parti scelte." : "Nessuna nota nelle parti scelte.");
      return null;
    }
    const suo = mondo && (!giocatori || mondo.fm.svelata === true) ? mondo : null;
    const h = libro(
      {
        mondo: dati.mondo,
        premessa: suo ? (giocatori ? sito.premessa() : testo(suo.fm.in_breve)) : "",
        copertina: suo ? await sito.figura(note.risolvi(suo.fm.immagine, suo.file.path)) : "",
        sottotitolo: giocatori ? "Edizione per i giocatori" : "Edizione per il master, con le informazioni riservate",
        capitoli,
        storia: sito.storia(!giocatori),
      },
      giocatori
        ? trova
        : (l, da) => {
            const f = note.risolvi(l, da);
            return f && indice.nota(f.path) ? f.path : null;
          },
    );
    await note.cartella(CARTELLA);
    const path = `${CARTELLA}/${nomeFile(dati.mondo) || "Mondo"} - libro${giocatori ? " per i giocatori" : ""}.html`;
    await app.vault.adapter.write(path, h);
    new Notice(`Libro pronto: «${path}», nella cartella del vault. Dal browser si stampa o si salva in PDF.`, 9000);
    if (apri) (app as unknown as { openWithDefaultApp?: (x: string) => void }).openWithDefaultApp?.(path);
    return path;
  }

  private async voce(
    n: Nota,
    t: Tipo,
    giocatori: boolean,
    pubblicate: Map<string, { testo: string; fatti: [string, string][] }>,
  ): Promise<VoceLibro> {
    const { sito, note, app, indice } = this.p,
      id = n.file.path,
      genere = giocatori ? sito.campo(n, "genere") : testo(n.fm.genere),
      frase = sito.campo(n, "in_breve");
    // La descrizione breve e il genere stanno già in cima.
    const campi = t.campi.filter(
      (c) => !["in_breve", "genere"].includes(c.chiave) && !c.poli.length && c.tipo !== "si_no",
    );
    const righe = (segreti: boolean) =>
      campi.flatMap((c): [string, string][] => {
        const v = !!c.segreto === segreti && leggibile(c, n.fm[c.chiave]);
        return v ? [[c.etichetta, giocatori ? sito.senzaIdentita(v, id) : v]] : [];
      });
    const legami = new Map<string, { id: string; nome: string; motivo: string }[]>();
    for (const l of indice.legami(n)) {
      if (!l.altra || l.altra.tipo === "sessione") continue;
      if (giocatori && !(l.relazione.svelabile && l.altra.fm.svelata === true)) continue;
      const gia = legami.get(l.etichetta) ?? [];
      gia.push({ id: l.altra.file.path, nome: l.altra.nome, motivo: giocatori ? "" : l.motivo });
      legami.set(l.etichetta, gia);
    }
    return {
      id,
      nome: n.nome,
      sotto: [t.nome, genere].filter(Boolean).join(", "),
      frase,
      testo: giocatori ? (pubblicate.get(id)?.testo.trim() ?? "") : prosa(await app.vault.cachedRead(n.file)),
      fatti: righe(false),
      segreti: giocatori ? [] : righe(true),
      legami: [...legami],
      immagine: await sito.figura(note.risolvi(n.fm.immagine, id)),
      stemma: !!n.fm.stemma,
    };
  }
}
