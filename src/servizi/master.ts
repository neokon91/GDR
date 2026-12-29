// A PORTATA DI MANO: le regole e le note fissate restano da una serata all'altra, e si stampano.
import { Notice } from "obsidian";
import { piano, type Voce } from "../cuore/catalogo";
import { rendiCompleto } from "../cuore/modelli";
import { paginaSchermo, type Scheda } from "../cuore/schermo";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "./indice";

const CARTELLA = "Documenti",
  CONDIZIONI = "Condizioni";
export class Master {
  constructor(private p: Nucleo) {}

  // --- Quello che è fissato ---
  /** `voce:…` è del catalogo, il resto è una nota. Quelle che non ci sono più, o di un altro gioco, non si vedono. */
  fissate(): { id: string; voce: Voce | null; nota: Nota | null }[] {
    const voci = new Map(this.p.contenuti.voci().map((v) => [`voce:${v.id}`, v]));
    return this.p.dati.master.fissate.flatMap((id) => {
      const voce = voci.get(id) ?? null,
        nota = voce ? null : this.p.indice.nota(id);
      return voce || nota ? [{ id, voce, nota }] : [];
    });
  }
  ha = (id: string): boolean => this.p.dati.master.fissate.includes(id);
  private async scrivi(fissate: string[]) {
    this.p.dati.master = { fissate };
    await this.p.salva();
    this.p.avvisa();
  }
  /** L'ultima fissata sta in cima: è quella che serve adesso. */
  fissa(id: string) {
    const { fissate } = this.p.dati.master;
    return this.scrivi(this.ha(id) ? fissate.filter((x) => x !== id) : [id, ...fissate]);
  }
  /** Una posizione più in alto: fra quelle che si vedono, non fra quelle di un altro gioco. */
  sopra(id: string) {
    const viste = this.fissate().map((x) => x.id),
      prima = viste[viste.indexOf(id) - 1];
    if (!prima) return;
    const altre = this.p.dati.master.fissate.filter((x) => x !== id);
    altre.splice(altre.indexOf(prima), 0, id);
    return this.scrivi(altre);
  }
  rinominata(prima: string, dopo: string) {
    const { fissate } = this.p.dati.master;
    if (!fissate.includes(prima)) return;
    this.p.dati.master.fissate = fissate.map((x) => (x === prima ? dopo : x));
    void this.p.salva();
  }
  condizioni = (): Voce[] => this.p.contenuti.voci().filter((v) => v.genere === CONDIZIONI);
  /** Le regole che al tavolo si cercano più spesso, secondo il gioco: per chi comincia da uno schermo vuoto. */
  consigliate(): Voce[] {
    const voci = this.p.contenuti.voci().filter((v) => v.genere === "Regole");
    return (this.p.config.modulo?.schermo.regole ?? []).flatMap(
      (nome) => voci.find((v) => piano(v.nome) === piano(nome)) ?? [],
    );
  }
  fissaConsigliate() {
    const nuove = this.consigliate().map((v) => `voce:${v.id}`);
    return this.scrivi([...new Set([...this.p.dati.master.fissate, ...nuove])]);
  }

  // --- Il gruppo ---
  /** Le colonne della tabella del gruppo, secondo il gioco: CA, percezione passiva. */
  colonne = (): string[] => Object.keys(this.p.config.modulo?.schermo.gruppo ?? {});
  valori(n: Nota): string[] {
    const gioco = this.p.qui.numeri(n);
    return Object.values(this.p.config.modulo?.schermo.gruppo ?? {}).map((t) => rendiCompleto(t, gioco) ?? "");
  }

  /** Le regole fissate e le condizioni, su fogli da mettere dietro lo schermo vero. */
  async stampa() {
    const { app, contenuti, note } = this.p;
    const daVoce = (v: Voce): Scheda => ({ titolo: v.nome, riga: "", testo: contenuti.testo(v) });
    const fissate = this.fissate(),
      condizioni = this.condizioni().filter((v) => !this.ha(`voce:${v.id}`));
    const voci = [...fissate.flatMap((x) => x.voce ?? []), ...condizioni];
    const sezioni = [
      { titolo: "Regole", schede: fissate.flatMap((x) => (x.voce ? [daVoce(x.voce)] : [])) },
      { titolo: CONDIZIONI, schede: condizioni.map(daVoce) },
      {
        titolo: "Note",
        schede: fissate.flatMap(({ nota: n }) =>
          n ? [{ titolo: n.nome, riga: testo(n.fm.ruolo) || testo(n.fm.genere), testo: testo(n.fm.in_breve) }] : [],
        ),
      },
    ];
    if (!sezioni.some((s) => s.schede.length)) return void new Notice("Nessuna regola o nota fissata.");
    await note.cartella(CARTELLA);
    const path = `${CARTELLA}/Schermo del master.html`,
      fonti = [...new Set(voci.flatMap((v) => v.raccolta.attribuzione || []))];
    await app.vault.adapter.write(path, paginaSchermo("Schermo del master", sezioni, fonti));
    new Notice(`Schermo pronto per la stampa: «${path}», nella cartella del vault.`, 7000);
    (app as unknown as { openWithDefaultApp?: (p: string) => void }).openWithDefaultApp?.(path);
  }
}
