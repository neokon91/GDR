/** @file Finestra di creazione di una mappa a esagoni. */
import { Modal } from "obsidian";
import { render } from "preact";
import { useState } from "preact/hooks";
import { MARI, type Mare } from "../cuore/esagoni";
import { numero } from "../cuore/valori";
import type Nucleo from "../main";
import type { Da } from "../servizi/esagoni";
import type { Nota } from "../servizi/indice";
import { Numero } from "../viste/esagoni";

/** Parametri iniziali di una mappa a esagoni. */
export class FinestraEsagoni extends Modal {
  constructor(
    private p: Nucleo,
    private nota: Nota,
  ) {
    super(p.app);
  }
  onOpen() {
    this.setTitle(`Mappa a esagoni di ${this.nota.nome}`);
    render(<Scelte p={this.p} nota={this.nota} chiudi={() => this.close()} />, this.contentEl);
  }
  onClose() {
    render(null, this.contentEl);
  }
}
function Scelte({ p, nota, chiudi }: { p: Nucleo; nota: Nota; chiudi: () => void }) {
  const conAzgaar = p.esagoni.daAzgaar(nota),
    [centro] = useState(() => p.esagoni.centroDi(nota)),
    suMisura = (k: Da) => k === "caso" || k === "vuota",
    [da, setDa] = useState<Da>(centro ? "dintorni" : conAzgaar ? "azgaar" : "caso"),
    [colonne, setColonne] = useState("12"),
    [righe, setRighe] = useState("10"),
    [km, setKm] = useState("10"),
    [mare, setMare] = useState<Mare>("niente"),
    [lavora, setLavora] = useState(false);
  const intero = (v: string, se: number) => Math.max(3, Math.min(40, Math.floor(numero(v) ?? se)));
  const modo = (k: Da, nome: string, sotto: string) => (
    <label class="gdr-modo">
      <input type="radio" name="esagoni" checked={da === k} onChange={() => setDa(k)} />{" "}
      <span>
        <b>{nome}</b>
        <br />
        <small class="gdr-piano">{sotto}</small>
      </span>
    </label>
  );
  return (
    <div class="gdr gdr-nuovi-esagoni">
      {centro &&
        modo(
          "dintorni",
          `I dintorni di ${centro.nome}`,
          "Terreno e luoghi dalla mappa di Azgaar, esagoni di 10 km: per l'esplorazione a piedi",
        )}
      {conAzgaar &&
        modo(
          "azgaar",
          nota.tipo === "mondo" ? "Tutto il mondo" : "Tutta la regione",
          "Terreno e luoghi dalla mappa di Azgaar, esagoni grandi: per la vista d'insieme",
        )}
      {modo("caso", "Terreno a caso", "Foreste, colline e fiumi secondo il clima della nota, modificabili")}
      {modo("vuota", "Vuota", "Terreno da disegnare")}
      {suMisura(da) && (
        <div class="gdr-riga">
          <Numero nome="Colonne" v={colonne} metti={setColonne} />
          <Numero nome="Righe" v={righe} metti={setRighe} />
          <Numero nome="Km per esagono" v={km} metti={setKm} />
          {da === "caso" && (
            <label class="gdr-numero-scelta">
              <small class="gdr-piano">Mare</small>
              <select class="dropdown" value={mare} onChange={(e) => setMare(e.currentTarget.value as Mare)}>
                {MARI.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
      {suMisura(da) && (
        <small class="gdr-piano">
          Dieci chilometri sono circa due ore di marcia: tre o quattro esagoni al giorno, con qualcosa da trovare in
          ognuno.
        </small>
      )}
      <div class="modal-button-container">
        <button
          class="mod-cta"
          disabled={lavora}
          onClick={() => {
            setLavora(true);
            void p.esagoni
              .comincia(nota, da, intero(colonne, 12), intero(righe, 10), Math.max(0.1, numero(km) ?? 10), mare)
              .finally(chiudi);
          }}
        >
          {lavora ? "Preparo la mappa…" : "Crea la mappa"}
        </button>
      </div>
    </div>
  );
}
