// LE PAGINE PERSONALI: una per giocatore. Scheda, quello che sa solo lui, e le note pubblicate per tutti.
import { Notice } from "obsidian";
import { risorseDi } from "../cuore/attivita";
import { nomeFile, senzaLink } from "../cuore/modello";
import { personale } from "../cuore/pagina-giocatore";
import { perIGiocatori, sito, titoliDi } from "../cuore/sito";
import { testo } from "../cuore/valori";
import { Conferma } from "../finestre/conferma";
import type Nucleo from "../main";
import { comeSiDice, magiaDi } from "./magia";
import { CARATTERI } from "./documenti";
import type { Nota } from "./indice";

const CARTELLA = "Documenti";

export class Pagine {
  constructor(private p: Nucleo) {}

  /** I personaggi del gruppo di adesso. */
  giocanti = (): Nota[] => this.p.indice.gruppo().filter((n) => this.p.schede.puo(n));

  /** I segreti legati a lui con «Conosce». */
  private segreti = (n: Nota): Nota[] => this.p.qui.verso(n, "conosce").filter((x) => testo(x.fm.in_breve));

  /** Che cosa c'è di riservato lo decide chi conduce, e prima vede di che cosa si tratta. */
  chiedi(nn: Nota[]) {
    if (!nn.length) return void new Notice("Nessun personaggio giocante.");
    const righe = nn.flatMap((n) => {
      const campi = this.p.schede.riservati(n),
        sa = this.segreti(n).map((x) => `«${x.nome}»`),
        che = [campi.length && campi.join(", "), sa.length && `i segreti che conosce: ${sa.join(", ")}`].filter(
          Boolean,
        );
      return che.length ? [`${n.nome}: ${che.join("; ")}.`] : [];
    });
    if (!righe.length) return void this.crea(nn, false);
    new Conferma(
      this.p.app,
      "Includere le informazioni riservate?",
      ["Ogni giocatore riceve solo le proprie.", ...righe],
      "Includile",
      () => void this.crea(nn, true),
      ["Escludile", () => void this.crea(nn, false)],
    ).open();
  }

  async crea(nn: Nota[], riservati: boolean, apri = nn.length === 1): Promise<string[]> {
    const { app, note } = this.p,
      { pagine, trova } = await this.p.sito.raccogli();
    await note.cartella(CARTELLA);
    const path: string[] = [];
    for (const n of nn) {
      const f = `${CARTELLA}/${nomeFile(n.nome)}, pagina del giocatore.html`;
      await app.vault.adapter.write(f, await this.pagina(n, riservati, pagine, trova));
      path.push(f);
    }
    new Notice(
      path.length === 1
        ? `Pagina pronta: «${path[0]}», nella cartella del vault. Destinata solo a chi interpreta ${nn[0]!.nome}.`
        : `${path.length} pagine pronte nella cartella «${CARTELLA}» del vault. Ciascuna è destinata solo al rispettivo giocatore.`,
      9000,
    );
    if (apri) (app as unknown as { openWithDefaultApp?: (p: string) => void }).openWithDefaultApp?.(path[0]!);
    return path;
  }

  private async pagina(
    n: Nota,
    riservati: boolean,
    pagine: Parameters<typeof sito>[1],
    trova: Parameters<typeof sito>[2],
  ): Promise<string> {
    const { config, contenuti, dati, qui, schede } = this.p,
      numeri = qui.numeri(n),
      foglio = await schede.foglio(n, riservati),
      m = magiaDi(this.p, numeri),
      usati = m?.suoi.flatMap((x) => (x.voce ? [x.voce] : [])) ?? [],
      gradi = [...new Set(m?.suoi.map((x) => x.livello))].sort((a, b) => (a ?? 99) - (b ?? 99));
    // Il testo degli incantesimi viene da una raccolta: si dice quale.
    foglio.fonti = [...new Set([...foglio.fonti, ...usati.map((v) => v.raccolta?.attribuzione ?? "")])].filter(Boolean);
    return sito(dati.mondo, pagine, trova, {
      aspetto: dati.aspettoSito,
      premessa: senzaLink(this.p.sito.premessa()),
      caratteri: CARATTERI,
      storia: this.p.sito.storia(),
      bacheca: this.p.bacheca.avvisi(),
      mondoId: this.p.indice.mondo()?.file.path ?? "",
      prima: personale(
        {
          foglio,
          slot: (m?.slot ?? []).map(([l, quante, usate]) => ({
            nome: `Slot di ${l}º livello`,
            quante,
            usate,
            breve: m?.l?.breve ? quante : 0,
          })),
          risorse: risorseDi(contenuti.voci(), numeri).map((r) => ({
            nome: r.dado ? `${r.nome} (${r.dado})` : r.nome,
            quante: r.quante,
            usate: r.usate,
            breve: r.breve,
          })),
          incantesimi: gradi.map((g) => ({
            livello: comeSiDice(g),
            voci: m!.suoi
              .filter((x) => x.livello === g)
              .map((x) => ({ nome: x.nome, riga: x.voce?.riga ?? "", testo: x.voce?.testo ?? "" })),
          })),
          soloLui: await this.soloLui(n, riservati),
          percorso: await this.p.percorsi.perChiLoGioca(n),
        },
        config.modulo,
        (l) => trova(l, n.file.path),
      ),
    });
  }
  /** Le sezioni «Per Ysolde» di ogni nota, e i segreti che conosce se si è scelto di dirli. */
  private async soloLui(n: Nota, riservati: boolean): Promise<{ titolo: string; testo: string }[]> {
    const { app, indice } = this.p,
      titoli = titoliDi(n.nome),
      out: { titolo: string; testo: string }[] = [];
    // «Per Ysolde» vale solo se nel gruppo ce n'è una: con due, serve il nome intero.
    const altri = this.giocanti().filter((x) => x.file !== n.file && x.nome.split(" ")[0] === n.nome.split(" ")[0]),
      miei = altri.length ? titoli.slice(0, 1) : titoli;
    for (const x of indice.tutte()) {
      if (x.altrui) continue;
      const hh = app.metadataCache.getFileCache(x.file)?.headings ?? [];
      if (!hh.some((h) => miei.includes(h.heading.trim().toLowerCase()))) continue;
      const t = perIGiocatori(await app.vault.cachedRead(x.file), miei);
      if (t)
        out.push({ titolo: x.file === n.file ? "Su di te" : x.nome, testo: this.p.sito.senzaIdentita(t, x.file.path) });
    }
    if (riservati) for (const s of this.segreti(n)) out.push({ titolo: s.nome, testo: testo(s.fm.in_breve) });
    return out;
  }
}
