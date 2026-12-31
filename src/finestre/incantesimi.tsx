/** @file Finestra di selezione degli incantesimi preparati. */
import { Modal } from "obsidian";
import { render } from "preact";
import { useState } from "preact/hooks";
import { piano } from "../cuore/catalogo";
import { finoA, livelloDi, suo } from "../cuore/progressione";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Icona } from "../viste/comuni";
import { comeSiDice, magiaDi } from "../servizi/magia";

/** Gli incantesimi che un personaggio ha pronti, scelti dal catalogo. */
export class FinestraIncantesimi extends Modal {
  constructor(
    private p: Nucleo,
    private nota: Nota,
  ) {
    super(p.app);
  }
  onOpen() {
    this.modalEl.addClass("gdr-consulta");
    this.setTitle(`Incantesimi di ${this.nota.nome}`);
    render(<Scelta p={this.p} nota={this.nota} chiudi={() => this.close()} />, this.contentEl);
  }
  onClose() {
    render(null, this.contentEl);
  }
}
function Scelta({ p, nota, chiudi }: { p: Nucleo; nota: Nota; chiudi: () => void }) {
  const dati = p.qui.numeri(nota),
    m = magiaDi(p, dati),
    classe = testo(dati.classe),
    [scelti, setScelti] = useState(() => new Map((m?.suoi ?? []).map((x) => [piano(x.nome), x.nome]))),
    [q, setQ] = useState(""),
    [tutti, setTutti] = useState(!m?.l),
    // Uno slot corretto a mano può andare oltre la tabella della classe.
    massimo = Math.max(m?.l ? finoA(m.l) : 0, ...(m?.slot ?? []).map(([k]) => k)) || 9;
  const sempre = new Set((m?.suoi ?? []).filter((x) => x.sempre).map((x) => piano(x.nome))),
    voci = p.contenuti
      .voci()
      .flatMap((v) => {
        const livello = livelloDi(v);
        return livello === null ? [] : [{ v, livello, k: piano(v.nome) }];
      })
      .filter(({ v, livello, k }) => scelti.has(k) || ((tutti || suo(v, classe)) && livello <= massimo)),
    viste = voci.filter(({ k }) => k.includes(piano(q))),
    livelli = [...new Set(viste.map((x) => x.livello))].sort((a, b) => a - b),
    contano = voci.filter(({ k }) => scelti.has(k) && !sempre.has(k)),
    trucchetti = contano.filter((x) => x.livello === 0).length,
    pronti = contano.length - trucchetti;
  const segna = (k: string, nome: string) => {
    const n = new Map(scelti);
    if (!n.delete(k)) n.set(k, nome);
    setScelti(n);
  };
  const conto = (che: string, ora: number, di: number) => (
    <span class={ora > di ? "gdr-errore" : ""}>
      {che} <b>{ora}</b> di {di}
    </span>
  );
  return (
    <div class="gdr gdr-creazione gdr-scegli-incantesimi">
      <input
        type="search"
        aria-label="Cerca un incantesimo"
        placeholder="Cerca un incantesimo"
        value={q}
        onInput={(e) => setQ(e.currentTarget.value)}
      />
      <div class="gdr-riga">
        {m?.l && (
          <>
            {m.l.trucchetti > 0 && conto("Trucchetti", trucchetti, m.l.trucchetti)}
            {conto("Preparati", pronti, m.l.preparati)}
          </>
        )}
        {classe && (
          <label>
            <input type="checkbox" checked={tutti} onChange={(e) => setTutti(e.currentTarget.checked)} /> Anche di altre
            classi
          </label>
        )}
      </div>
      <div class="gdr-elenco-lungo">
        {livelli.map((l) => (
          <fieldset key={l} class="gdr-abilita">
            <legend>{comeSiDice(l)}</legend>
            {viste
              .filter((x) => x.livello === l)
              .map(({ v, k }) => (
                <span key={v.id} class="gdr-incantesimo">
                  <label
                    title={sempre.has(k) ? "Sempre preparato: concesso dalla sottoclasse, escluso dal totale" : ""}
                  >
                    <input type="checkbox" checked={scelti.has(k)} onChange={() => segna(k, v.nome)} /> {v.nome}
                    {sempre.has(k) && <small class="gdr-piano"> sempre pronto</small>}
                  </label>
                  <button
                    class="gdr-x clickable-icon"
                    aria-label={`Leggi ${v.nome}`}
                    onClick={() => p.contenuti.consulta(v)}
                  >
                    <Icona nome="book-open" />
                  </button>
                </span>
              ))}
          </fieldset>
        ))}
        {!viste.length && <p class="gdr-piano">Nessun incantesimo con questo nome.</p>}
      </div>
      <div class="modal-button-container">
        <button
          class="mod-cta"
          onClick={() => {
            // L'ordine è quello del livello; i nomi che il catalogo non conosce restano in fondo.
            const noti = voci.filter(({ k }) => scelti.has(k)).sort((a, b) => a.livello - b.livello),
              suoi = new Set(noti.map((x) => x.k)),
              altri = [...scelti].filter(([k]) => !suoi.has(k)).map(([, nome]) => nome),
              nomi = [...noti.map((x) => x.v.nome), ...altri];
            void p.annulla.insieme(async () => {
              await p.agganci.aMano(nota, "preparati", nomi.length ? nomi : null);
            });
            chiudi();
          }}
        >
          Salva
        </button>
      </div>
    </div>
  );
}
