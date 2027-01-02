/** @file Tratti di personalità di un personaggio, scritti o generati. */
import { Modal } from "obsidian";
import { render } from "preact";
import { useState } from "preact/hooks";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Icona } from "../viste/comuni";

type PropsTratti = {
  p: Nucleo;
  genere: string;
  tratti: Record<string, string>;
  cambia: (t: Record<string, string>) => void;
};
/** Tratti di personalità, scritti o generati. «Riempi i vuoti» conserva quelli compilati. */
export function Tratti({ p, genere, tratti, cambia }: PropsTratti) {
  const campi = p.carattere.campi(genere),
    vuoti = campi.filter((k) => !tratti[k.chiave]?.trim());
  const tira = async (quali: string[]) => {
    const nuovi = { ...tratti };
    for (const k of quali) nuovi[k] = await p.carattere.tira(k, tratti[k]);
    cambia(nuovi);
  };
  return (
    <>
      <div class="gdr-riga">
        <button onClick={() => void tira((vuoti.length ? vuoti : campi).map((k) => k.chiave))}>
          <Icona nome="dices" />{" "}
          {!vuoti.length ? "Tira di nuovo tutto" : vuoti.length === campi.length ? "Tira tutto" : "Riempi i vuoti"}
        </button>
        <small class="gdr-piano">
          Conservare i tratti utili ed eliminare gli altri. Le righe vuote non vengono salvate.
        </small>
      </div>
      <div class="gdr-modulo gdr-tratti-a-caso">
        {campi.map((k) => {
          const sua = p.carattere.tabella(k.chiave);
          return (
            <label key={k.chiave}>
              <span>
                {k.etichetta}
                {sua && <small class="gdr-piano"> dalla tua tabella</small>}
              </span>
              <span class="gdr-riga">
                <textarea
                  rows={1}
                  value={tratti[k.chiave]}
                  placeholder={k.aiuto}
                  onInput={(e) => cambia({ ...tratti, [k.chiave]: e.currentTarget.value })}
                />
                <button
                  class="gdr-x clickable-icon"
                  aria-label={`${k.etichetta}: genera`}
                  onClick={() => void tira([k.chiave])}
                >
                  <Icona nome="dices" />
                </button>
              </span>
            </label>
          );
        })}
      </div>
    </>
  );
}

/** Generazione del solo carattere, disponibile per qualsiasi personaggio. */
export class FinestraCarattere extends Modal {
  constructor(
    private p: Nucleo,
    private nota: Nota,
  ) {
    super(p.app);
  }
  onOpen() {
    this.modalEl.addClass("gdr-consulta");
    this.setTitle(`Carattere di ${this.nota.nome}`);
    render(<SoloCarattere p={this.p} nota={this.nota} chiudi={() => this.close()} />, this.contentEl);
  }
  onClose() {
    render(null, this.contentEl);
  }
}
function SoloCarattere({ p, nota, chiudi }: { p: Nucleo; nota: Nota; chiudi: () => void }) {
  const genere = testo(nota.fm.genere),
    campi = p.carattere.campi(genere),
    [tratti, setTratti] = useState<Record<string, string>>(() =>
      Object.fromEntries(campi.map((k) => [k.chiave, testo(nota.fm[k.chiave])])),
    );
  const salva = () =>
    void p.note
      .cambiaFm(nota.file, (fm) => {
        for (const [k, v] of Object.entries(tratti))
          if (v.trim()) fm[k] = v.trim();
          else if (testo(fm[k])) delete fm[k];
      })
      .then(chiudi);
  return (
    <div class="gdr gdr-creazione">
      <Tratti p={p} genere={genere} tratti={tratti} cambia={setTratti} />
      <div class="modal-button-container">
        <button class="mod-cta" onClick={salva}>
          Salva nella scheda
        </button>
      </div>
    </div>
  );
}
