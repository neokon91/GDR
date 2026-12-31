/** @file Finestra di definizione di un nuovo gioco. */
import { Modal, Notice } from "obsidian";
import { render } from "preact";
import { useState } from "preact/hooks";
import { tira } from "../cuore/dadi";
import { BOZZA, DADO, GRADI, type BozzaGioco, type Modo } from "../cuore/nuovo-gioco";
import type Nucleo from "../main";

const MODI: [Modo, string][] = [
  ["somma", "Dado più valore: Forza 3 → 1d20+3"],
  ["modificatore", "Dado più modificatore: Forza 16 → 1d20+3"],
  ["sotto", "Riesce se il dado non supera il valore: Forza 55 → 1d100"],
  ["fasce", "Dado più valore, a fasce: 10 o più, da 7 a 9, meno"],
  ["mucchio", "Tanti dadi quanto il valore, contando quelli alti"],
  ["nessuno", "Nessun tiro, solo i numeri"],
];

/** Un gioco che non c'è: come si tira e quali valori ha. Il resto lo scrive `cuore/nuovo-gioco.ts`. */
export class FinestraGioco extends Modal {
  constructor(
    private p: Nucleo,
    private fatto: (id: string) => void,
  ) {
    super(p.app);
  }
  onOpen() {
    this.setTitle("Un altro gioco");
    render(
      <NuovoGioco
        p={this.p}
        fatto={(id) => {
          this.close();
          this.fatto(id);
        }}
      />,
      this.contentEl,
    );
  }
  onClose() {
    render(null, this.contentEl);
  }
}

function NuovoGioco({ p, fatto }: { p: Nucleo; fatto: (id: string) => void }) {
  const [b, setB] = useState<BozzaGioco>(BOZZA),
    [via, setVia] = useState(false);
  const riga = (
    k: "nome" | "dado" | "da" | "valori" | "punti" | "altro",
    etichetta: string,
    aiuto: string,
    sotto = "",
  ) => (
    <label htmlFor={`gdr-gioco-${k}`}>
      <b>{etichetta}</b>
      <input
        id={`gdr-gioco-${k}`}
        type="text"
        placeholder={aiuto}
        value={b[k]}
        onInput={(e) => setB({ ...b, [k]: e.currentTarget.value })}
      />
      {sotto && <small class="gdr-piano">{sotto}</small>}
    </label>
  );
  const crea = async (e: Event) => {
    e.preventDefault();
    if (!b.nome.trim() || via) return;
    if (b.dado.trim() && !tira(b.dado)) {
      new Notice(`«${b.dado}» non è un dado valido. Esempi: 1d20, 2d6, 1d100.`);
      return;
    }
    setVia(true);
    try {
      fatto(await p.config.nuovoGioco(b));
    } finally {
      setVia(false);
    }
  };
  return (
    <form class="gdr gdr-avvio" onSubmit={(e) => void crea(e)}>
      {riga("nome", "Nome del gioco", "Es. Pathfinder")}
      <label htmlFor="gdr-gioco-modo">
        <b>Metodo di tiro</b>
        <select
          id="gdr-gioco-modo"
          class="dropdown"
          value={b.modo}
          onChange={(e) => setB({ ...b, modo: e.currentTarget.value as Modo })}
        >
          {MODI.map(([id, nome]) => (
            <option key={id} value={id}>
              {nome}
            </option>
          ))}
        </select>
      </label>
      {b.modo !== "nessuno" && riga("dado", "Dado", DADO[b.modo])}
      {b.modo === "mucchio" && riga("da", "Soglia di successo", "6")}
      {GRADI[b.modo] && (
        <label class="gdr-spunta" htmlFor="gdr-gioco-gradi">
          <input
            id="gdr-gioco-gradi"
            type="checkbox"
            checked={b.gradi}
            onChange={(e) => setB({ ...b, gradi: e.currentTarget.checked })}
          />
          <span>{GRADI[b.modo]}</span>
        </label>
      )}
      {riga(
        "valori",
        "Caratteristiche e abilità",
        "Es. Forza, Mente, Furtività",
        "Separate da virgole. Ciascuna ha un proprio tiro.",
      )}
      {riga("punti", "Punti che calano", "Es. PF, Sanità", "Ciascuno prevede anche un massimo.")}
      {riga("altro", "Altro da segnare", "Es. Classe, Difesa")}
      <p class="gdr-piano">
        Si applica a personaggi e creature. Modificabile dalle impostazioni, in «Giochi e regole».
      </p>
      <button type="submit" class="mod-cta" disabled={!b.nome.trim() || via}>
        Crea il gioco
      </button>
    </form>
  );
}
