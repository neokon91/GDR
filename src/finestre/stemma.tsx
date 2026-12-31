/** @file Editor degli stemmi. */
import { Modal } from "obsidian";
import { render } from "preact";
import { useState } from "preact/hooks";
import {
  blasona,
  CAMPI,
  COLORI,
  disegnaStemma,
  FIGURE,
  leggiStemma,
  PEZZE,
  pocoVisibile,
  proponiStemma,
  SCUDI,
  type Stemma,
} from "../cuore/stemma";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Icona } from "../viste/comuni";

/** Lo stemma di una casata o di una gilda: si parte da uno proposto e si cambia quello che non va. */
export class FinestraStemma extends Modal {
  constructor(
    private p: Nucleo,
    private nota: Nota,
  ) {
    super(p.app);
  }
  onOpen() {
    this.setTitle(`Lo stemma di ${this.nota.nome}`);
    render(
      <Componi
        nota={this.nota}
        salva={async (s) => {
          await this.p.stemmi.salva(this.nota, s);
          this.close();
        }}
        immagine={() => {
          this.close();
          this.p.note.scegliImmagine(this.nota.file);
        }}
      />,
      this.contentEl,
    );
  }
  onClose() {
    render(null, this.contentEl);
  }
}

type Props = { nota: Nota; salva: (s: Stemma) => Promise<void>; immagine: () => void };
function Componi({ nota, salva, immagine }: Props) {
  const [s, setS] = useState(() => leggiStemma(nota.fm) ?? proponiStemma(nota.fm, nota.nome)),
    [via, setVia] = useState(false);
  const cambia = (x: Partial<Stemma>) => setS({ ...s, ...x });
  const scelta = (nome: string, ora: string, fra: string[], fai: (v: string) => void, senza = "") => (
    <label>
      <small>{nome}</small>
      <select class="dropdown" value={ora} onChange={(e) => fai(e.currentTarget.value)}>
        {senza && <option value="">{senza}</option>}
        {fra.map((v) => (
          <option key={v} value={v}>
            {v}
          </option>
        ))}
      </select>
    </label>
  );
  const colore = (nome: string, ora: string, fai: (c: string) => void) => (
    <div class="gdr-tinte" role="group" aria-label={nome}>
      <small>{nome}</small>
      <span class="gdr-riga">
        {Object.entries(COLORI).map(([c, { tinta }]) => (
          <button
            key={c}
            type="button"
            aria-label={c}
            aria-pressed={c === ora}
            style={{ backgroundColor: tinta }}
            onClick={() => fai(c)}
          />
        ))}
      </span>
    </div>
  );
  const avviso = pocoVisibile(s);
  return (
    <form
      class="gdr gdr-componi-stemma"
      onSubmit={(e) => {
        e.preventDefault();
        if (via) return;
        setVia(true);
        void salva(s).finally(() => setVia(false));
      }}
    >
      <figure>
        <img src={`data:image/svg+xml,${encodeURIComponent(disegnaStemma(s))}`} alt={blasona(s)} />
        <figcaption aria-live="polite">{blasona(s)}</figcaption>
        <button type="button" class="gdr-piccolo" onClick={() => setS(proponiStemma(nota.fm, nota.nome))}>
          <Icona nome="dices" /> Genera un altro
        </button>
      </figure>
      <div class="gdr-stemma-scelte">
        <div class="gdr-riga">
          {scelta(
            "Figura",
            s.figura,
            Object.keys(FIGURE).sort((a, b) => a.localeCompare(b, "it")),
            (figura) => cambia({ figura }),
            "nessuna",
          )}
          {s.figura && scelta("Quante", String(s.quante), ["1", "2", "3"], (n) => cambia({ quante: Number(n) }))}
        </div>
        {s.figura && colore("Colore della figura", s.colore_figura, (colore_figura) => cambia({ colore_figura }))}
        <div class="gdr-riga">
          {scelta("Campo", s.campo, Object.keys(CAMPI), (campo) => cambia({ campo }))}
          {scelta("Scudo", s.scudo, Object.keys(SCUDI), (scudo) => cambia({ scudo }))}
        </div>
        {colore(s.campo === "pieno" ? "Colore del campo" : "Primo colore del campo", s.colori[0], (c) =>
          cambia({ colori: [c, s.colori[1]] }),
        )}
        {s.campo !== "pieno" &&
          colore("Secondo colore del campo", s.colori[1], (c) => cambia({ colori: [s.colori[0], c] }))}
        <div class="gdr-riga">
          {scelta("Striscia o croce", s.pezza, Object.keys(PEZZE), (pezza) => cambia({ pezza }), "nessuna")}
        </div>
        {s.pezza && colore("Il suo colore", s.colore_pezza, (colore_pezza) => cambia({ colore_pezza }))}
        {avviso && <p class="gdr-piano">{avviso}</p>}
        <div class="gdr-riga">
          <button type="submit" class="mod-cta" disabled={via}>
            Usa questo stemma
          </button>
          <button type="button" class="gdr-lieve" onClick={immagine}>
            Usa un'immagine esistente
          </button>
        </div>
      </div>
    </form>
  );
}
