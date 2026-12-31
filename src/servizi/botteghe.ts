/** @file Compravendita: merce nella nota del luogo, pagamenti dalla cassa, oggetti assegnati ai personaggi. */
import {
  cheBottega,
  costo,
  dalBanco,
  leggiMerce,
  leggiPrezzo,
  ritocca,
  rifornisci,
  rischioFurto,
  scriviMerce,
  siConsuma,
  type Merce,
} from "../cuore/bottega";
import type { Somma } from "../cuore/cassa";
import { quantiNe } from "../cuore/bottino";
import { piano } from "../cuore/catalogo";
import { SENZA_REGOLE, type Bottega } from "../cuore/regole";
import { lista, numero, testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "./indice";

/** `rischio`: probabilità su 6 che la merce rubata sia riconosciuta. */
export type Rivendibile = {
  oggetto: Nota;
  chi: Nota;
  quanti: number;
  prezzo: Somma;
  rubato: boolean;
  rischio: number;
};
export type InVendita = { riga: string; merce: Merce; consuma: boolean };
export class Botteghe {
  constructor(private p: Nucleo) {}

  private get regole() {
    return this.p.config.modulo?.regole ?? SENZA_REGOLE;
  }
  tutte(): Bottega[] {
    return this.regole.botteghe;
  }
  /** Tipo di bottega ricavato dalla nota. */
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
  /** Rinnova l'assortimento. Gli articoli aggiunti manualmente e assenti dal catalogo sono conservati. */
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
  /** Assegna un'unità a `chi`, o la considera consumata sul posto. */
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

  /** Oggetti del gruppo rivendibili, con il relativo prezzo. La merce rubata segue le quote dei ricettatori. */
  daRivendere(n: Nota): Rivendibile[] {
    const { rivendita, ricettazione, monete } = this.regole,
      ricettatore = n.fm.ricettatore === true;
    if (!rivendita) return [];
    return this.p.indice.gruppo().flatMap((chi) =>
      this.p.indice.legami(chi).flatMap((l) => {
        if (l.relazione.id !== "possiede" || l.inversa || l.finito || !l.altra) return [];
        const { fm } = l.altra,
          { voce } = this.p.contenuti.oggetto(l.altra.nome),
          listino = costo(this.regole, { riga: voce?.riga ?? "", gioco: this.p.qui.numeri(l.altra) }),
          suo = listino ?? leggiPrezzo(fm.valore, monete),
          rubato = fm.rubato === true;
        // Gioielli e opere d'arte mantengono il valore indicato nella nota.
        const parte = rubato && ricettatore ? ricettazione : !listino && fm.genere === "tesoro" ? 1 : rivendita;
        return suo
          ? [
              {
                oggetto: l.altra,
                chi,
                quanti: quantiNe(l.motivo) ?? 1,
                prezzo: ritocca(suo, parte, monete),
                rischio: rubato ? rischioFurto(numero(fm.notorieta), ricettatore) : 0,
                rubato,
              },
            ]
          : [];
      }),
    );
  }
  /** Oggetto rubato riconosciuto: la vendita non avviene e il fatto è annotato nella sessione. */
  async riconosciuto(n: Nota, x: { oggetto: Nota; chi: Nota }) {
    const s = this.p.indice.ultimaSessione();
    if (s)
      await this.p.sessioni.annota(
        s,
        `[[${n.nome}]]: riconosciuto [[${x.oggetto.nome}]], rubato, offerto da [[${x.chi.nome}]].`,
      );
  }
  async vendi(n: Nota, x: { oggetto: Nota; chi: Nota }, prezzo: Somma) {
    await this.p.annulla.insieme(async () => {
      await this.p.legami.possiede(x.chi, x.oggetto.file, -1);
      await this.p.cassa.segna({ ...prezzo, per: this.p.cassa.motivo(`venduto ${x.oggetto.nome}`, n) });
      // L'oggetto venduto è aggiunto alla merce.
      const gia = lista(n.fm.merce).find((r) => piano(leggiMerce(r)?.nome ?? "") === piano(x.oggetto.nome));
      if (gia) await this.cambia(n, testo(gia), (m) => (m.quanti === undefined ? m : { ...m, quanti: m.quanti + 1 }));
    });
  }
}
