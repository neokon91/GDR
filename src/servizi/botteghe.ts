// BOTTEGHE: comprare e vendere. La merce sta nella nota del posto, i soldi nella cassa, le cose addosso a chi le prende.
import {
  botteghe,
  cheBottega,
  costo,
  dalBanco,
  leggiMerce,
  ritocca,
  rifornisci,
  scriviMerce,
  siConsuma,
  type Bottega,
  type Merce,
} from "../cuore/bottega";
import type { Somma } from "../cuore/cassa";
import { quantiNe } from "../cuore/bottino";
import { piano } from "../cuore/catalogo";
import { lista, numero, oggetto, testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "./indice";

export type InVendita = { riga: string; merce: Merce; consuma: boolean };
export class Botteghe {
  constructor(private p: Nucleo) {}

  private get regole() {
    return this.p.config.modulo?.regole ?? {};
  }
  tutte(): Bottega[] {
    return botteghe(this.regole);
  }
  /** Che bottega sembra questo posto. */
  diSolito(n: Nota): Bottega | undefined {
    return cheBottega(this.tutte(), n.nome, testo(n.fm.uso), testo(n.fm.in_breve));
  }
  merce(n: Nota): InVendita[] {
    return lista(n.fm.merce).flatMap((x) => {
      const merce = leggiMerce(x);
      if (!merce) return [];
      const { voce } = this.p.contenuti.oggetto(merce.nome);
      return [{ riga: testo(x), merce, consuma: siConsuma(this.regole, voce) }];
    });
  }
  /** Scaffali nuovi. Quello che qualcuno ha scritto a mano, e che nel catalogo non c'è, resta. */
  async rifornisci(n: Nota, b: Bottega) {
    const sue = lista(n.fm.merce).filter((x) => {
      const m = leggiMerce(x);
      return !m || !this.p.contenuti.oggetto(m.nome).voce;
    });
    const nuove = rifornisci(b, this.p.contenuti.voci(), this.regole).map(scriviMerce);
    await this.p.note.cambiaFm(n.file, (fm) => void (fm.merce = [...sue, ...nuove]));
  }
  async aggiungi(n: Nota, scritto: string) {
    const m = dalBanco(scritto);
    if (!m) return;
    const { voce, nome } = this.p.contenuti.oggetto(m.nome, m.quanti);
    const suo = m.prezzo ?? (voce && costo(this.regole, voce)) ?? undefined;
    const riga = scriviMerce({ ...m, nome, ...(suo && { prezzo: suo }) });
    await this.p.note.cambiaFm(n.file, (fm) => void (fm.merce = [...lista(fm.merce), riga]));
  }
  togli(n: Nota, riga: string) {
    return this.cambia(n, riga, () => null);
  }
  private cambia(n: Nota, riga: string, fn: (m: Merce) => Merce | null) {
    return this.p.note.cambiaFm(n.file, (fm) => {
      const righe = lista(fm.merce),
        i = righe.map(testo).indexOf(riga),
        ora = i < 0 ? null : leggiMerce(righe[i]);
      if (!ora) return;
      const dopo = fn(ora);
      righe.splice(i, 1, ...(dopo ? [scriviMerce(dopo)] : []));
      if (righe.length) fm.merce = righe;
      else delete fm.merce;
    });
  }
  /** Uno di questi passa a `chi`; se non è di nessuno, si è mangiato, bevuto o dormito. */
  async compra(n: Nota, x: InVendita, chi: Nota | null, prezzo: Somma | null) {
    await this.p.annulla.insieme(async () => {
      if (chi) {
        const file = await this.p.contenuti.notaOggetto(this.p.contenuti.oggetto(x.merce.nome));
        if (!file) return;
        await this.p.legami.possiede(chi, file, 1);
      }
      if (prezzo)
        await this.p.cassa.segna({ ...prezzo, quante: -prezzo.quante, per: this.p.cassa.motivo(x.merce.nome, n) });
      if (x.merce.quanti !== undefined)
        await this.cambia(n, x.riga, (m) => ({ ...m, quanti: Math.max(0, (m.quanti ?? 1) - 1) }));
    });
  }

  /** Quello che il gruppo potrebbe rivendere, e a quanto: solo le cose di cui si sa il prezzo. */
  daRivendere(): { oggetto: Nota; chi: Nota; quanti: number; prezzo: Somma }[] {
    const parte = numero(this.regole.rivendita),
      valori = oggetto(this.regole.monete);
    if (!parte) return [];
    return this.p.indice.gruppo().flatMap((chi) =>
      this.p.indice.legami(chi).flatMap((l) => {
        if (l.relazione.id !== "possiede" || l.inversa || l.finito || !l.altra) return [];
        const { voce } = this.p.contenuti.oggetto(l.altra.nome);
        const suo = costo(this.regole, { riga: "", ...voce, gioco: this.p.qui.numeri(l.altra) } as Parameters<
          typeof costo
        >[1]);
        return suo
          ? [{ oggetto: l.altra, chi, quanti: quantiNe(l.motivo) ?? 1, prezzo: ritocca(suo, parte, valori) }]
          : [];
      }),
    );
  }
  async vendi(n: Nota, x: { oggetto: Nota; chi: Nota }, prezzo: Somma) {
    await this.p.annulla.insieme(async () => {
      await this.p.legami.possiede(x.chi, x.oggetto.file, -1);
      await this.p.cassa.segna({ ...prezzo, per: this.p.cassa.motivo(`venduto ${x.oggetto.nome}`, n) });
      // Chi vende roba usata la rimette sul banco.
      const gia = lista(n.fm.merce).find((r) => piano(leggiMerce(r)?.nome ?? "") === piano(x.oggetto.nome));
      if (gia) await this.cambia(n, testo(gia), (m) => (m.quanti === undefined ? m : { ...m, quanti: m.quanti + 1 }));
    });
  }
}
