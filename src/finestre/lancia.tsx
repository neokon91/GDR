/** @file Finestra di lancio di un incantesimo: slot, tiri e testo. */
import { Modal, Notice } from "obsidian";
import { render } from "preact";
import { useState } from "preact/hooks";
import { attacchiDi, dadiDi, lancioDi } from "../cuore/attivita";
import type { Voce } from "../cuore/catalogo";
import { conSegno, modificatore } from "../cuore/giocante";
import { livelloDi } from "../cuore/progressione";
import { numero, oggetto } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Icona, Md } from "../viste/comuni";
import { cdDi, magiaDi } from "../servizi/magia";

/** Un incantesimo da lanciare: con quale slot, che cosa si tira, e il suo testo. */
export class FinestraLancia extends Modal {
  constructor(
    private p: Nucleo,
    private nota: Nota,
    private voce: Voce,
  ) {
    super(p.app);
  }
  onOpen() {
    this.modalEl.addClass("gdr-consulta");
    this.setTitle(this.voce.nome);
    render(<Lancia p={this.p} nota={this.nota} v={this.voce} chiudi={() => this.close()} />, this.contentEl);
  }
  onClose() {
    render(null, this.contentEl);
  }
}
function Lancia({ p, nota, v, chiudi }: { p: Nucleo; nota: Nota; v: Voce; chiudi: () => void }) {
  const dati = p.qui.numeri(nota),
    m = magiaDi(p, dati),
    l = lancioDi(v),
    livello = livelloDi(v) ?? 0,
    // Con lo slot giusto, o con uno più alto che resta.
    liberi = (m?.slot ?? []).filter(([k, n, usati]) => k >= livello && usati < n),
    [slot, setSlot] = useState(liberi[0]?.[0] ?? livello),
    cd = cdDi(dati, m?.l ?? null),
    mod = (m?.l && modificatore(dati[m.l.caratteristica])) || 0,
    dadi = dadiDi(l, livello, slot, numero(dati.livello) ?? 1, mod),
    volte = attacchiDi(l, livello, slot, numero(dati.livello) ?? 1),
    chi = `${nota.nome}: ${v.nome}`;
  const spendi = async () => {
    const usati = oggetto(dati.slot_usati);
    await p.agganci.aMano(nota, "slot_usati", { ...usati, [slot]: (numero(usati[slot]) ?? 0) + 1 });
    new Notice(`${nota.nome} lancia ${v.nome} con uno slot di ${slot}º livello.`);
    chiudi();
  };
  return (
    <div class="gdr gdr-creazione">
      <p class="gdr-piano">{v.riga}</p>
      <div class="gdr-riga">
        {l.come === "attacco" && cd && (
          <button
            onClick={() => p.dadi.tira(`1d20${cd.colpire < 0 ? cd.colpire : `+${cd.colpire}`}`, `${chi}, attacco`)}
          >
            <Icona nome="dices" /> Attacco {conSegno(cd.colpire)}
          </button>
        )}
        {l.contro && cd && (
          <b>
            Tiro salvezza su {l.contro}, CD {cd.cd}
          </b>
        )}
        {dadi.map(([f, tipo], i) => (
          <button key={i} onClick={() => p.dadi.tira(f, `${chi}, ${tipo ? `danni (${tipo})` : "cura"}`)}>
            <Icona nome="dices" /> {f} {tipo || "di cura"}
          </button>
        ))}
        {volte > 1 && <small class="gdr-piano">{volte} attacchi, danni da tirare per ciascuno</small>}
        {l.meta && <small class="gdr-piano">metà danni se riuscito</small>}
      </div>
      {livello > 0 && (
        <div class="gdr-riga">
          {liberi.length ? (
            <>
              <label>
                Slot{" "}
                <select class="dropdown" value={slot} onChange={(e) => setSlot(Number(e.currentTarget.value))}>
                  {liberi.map(([k, n, usati]) => (
                    <option key={k} value={k}>
                      {k}º livello, {n - usati} su {n}
                    </option>
                  ))}
                </select>
              </label>
              <button class="mod-cta" onClick={() => void p.annulla.insieme(spendi)}>
                Usa lo slot
              </button>
              {slot > livello && !l.piu && !l.raggi && (
                <small class="gdr-piano">L'effetto di uno slot superiore è descritto nel testo.</small>
              )}
            </>
          ) : (
            <span class="gdr-piano">Non restano slot per questo incantesimo.</span>
          )}
        </div>
      )}
      <Md p={p} testo={v.testo} path={nota.file.path} />
    </div>
  );
}
