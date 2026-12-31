/** @file Finestra di modifica del calendario, salvato in `_gdr/calendario.yaml`. */
import { Modal, Notice } from "obsidian";
import { render } from "preact";
import { useState } from "preact/hooks";
import { daBozza, inBozza, type Bozza } from "../cuore/calendario";
import type Nucleo from "../main";
import { Icona } from "../viste/comuni";

/** Mesi, settimana e feste del mondo, da compilare. Il risultato è `_gdr/calendario.yaml`. */
export class FinestraCalendario extends Modal {
  constructor(private p: Nucleo) {
    super(p.app);
  }
  onOpen() {
    this.setTitle("Calendario del mondo");
    render(<Calendario p={this.p} chiudi={() => this.close()} />, this.contentEl);
  }
  onClose() {
    render(null, this.contentEl);
  }
}

function Calendario({ p, chiudi }: { p: Nucleo; chiudi: () => void }) {
  const [b, setB] = useState<Bozza>(() => inBozza(p.config.calendario));
  const [guai, setGuai] = useState<string[]>([]);
  /** Una copia della lista con la voce `i` cambiata, tolta (null) o spostata. */
  const voce = <K extends "mesi" | "settimana" | "feste">(k: K, i: number, v: Bozza[K][number] | null) =>
    setB({
      ...b,
      [k]: v === null ? b[k].filter((_, j) => j !== i) : (b[k] as unknown[]).map((x, j) => (j === i ? v : x)),
    });
  const su = (i: number) => {
    const mesi = [...b.mesi];
    mesi.splice(i - 1, 0, ...mesi.splice(i, 1));
    setB({ ...b, mesi });
  };
  const togli = (k: "mesi" | "settimana" | "feste", i: number, nome: string) => (
    <button type="button" class="gdr-x clickable-icon" aria-label={`Rimuovi ${nome}`} onClick={() => voce(k, i, null)}>
      <Icona nome="x" />
    </button>
  );
  const salva = async (e: Event) => {
    e.preventDefault();
    const male: string[] = [];
    const yaml = daBozza(b, male);
    setGuai(male);
    if (yaml === null) return;
    chiudi();
    await p.config.scriviCalendario(yaml);
    new Notice("Calendario salvato.");
  };
  const giorni = b.mesi.reduce((n, m) => n + (m.giorni || 0), 0);
  return (
    <form class="gdr gdr-calendario" onSubmit={(e) => void salva(e)}>
      <section class="gdr-sezione">
        <h2 class="gdr-titolo">
          Mesi <small>{giorni} giorni in un anno</small>
        </h2>
        {b.mesi.map((m, i) => (
          <div key={i} class="gdr-riga">
            <input
              type="text"
              placeholder="Nome del mese"
              value={m.nome}
              onInput={(e) => voce("mesi", i, { ...m, nome: e.currentTarget.value })}
            />
            <input
              type="number"
              min={1}
              max={999}
              title="Giorni"
              value={m.giorni}
              onInput={(e) => voce("mesi", i, { ...m, giorni: Math.floor(Number(e.currentTarget.value)) })}
            />
            <button
              type="button"
              class="gdr-x clickable-icon"
              aria-label={`${m.nome}: sposta prima`}
              disabled={i === 0}
              onClick={() => su(i)}
            >
              <Icona nome="arrow-up" />
            </button>
            {togli("mesi", i, m.nome)}
          </div>
        ))}
        <button type="button" onClick={() => setB({ ...b, mesi: [...b.mesi, { nome: "", giorni: 30 }] })}>
          <Icona nome="plus" /> Mese
        </button>
        <label class="gdr-riga">
          Il mese più freddo
          <select
            class="dropdown"
            title="Riferimento per le stagioni e il meteo"
            value={b.freddo}
            onChange={(e) => setB({ ...b, freddo: e.currentTarget.value })}
          >
            {b.mesi.map((m, i) => (
              <option key={i} value={m.nome}>
                {m.nome}
              </option>
            ))}
          </select>
        </label>
      </section>
      <section class="gdr-sezione">
        <h2 class="gdr-titolo">Giorni della settimana</h2>
        <div class="gdr-riga gdr-settimana">
          {b.settimana.map((g, i) => (
            <span key={i} class="gdr-riga">
              <input
                type="text"
                placeholder="Nome del giorno"
                value={g}
                onInput={(e) => voce("settimana", i, e.currentTarget.value)}
              />
              {togli("settimana", i, g)}
            </span>
          ))}
          <button type="button" onClick={() => setB({ ...b, settimana: [...b.settimana, ""] })}>
            <Icona nome="plus" /> Giorno
          </button>
        </div>
      </section>
      <section class="gdr-sezione">
        <h2 class="gdr-titolo">Feste e ricorrenze</h2>
        {b.feste.map((f, i) => (
          <div key={i} class="gdr-riga">
            <input
              type="text"
              placeholder={`Es. 21 ${b.mesi[0]?.nome ?? "gennaio"}`}
              value={f.quando}
              onInput={(e) => voce("feste", i, { ...f, quando: e.currentTarget.value })}
            />
            <input
              type="text"
              placeholder="Nome della festa"
              value={f.nome}
              onInput={(e) => voce("feste", i, { ...f, nome: e.currentTarget.value })}
            />
            {togli("feste", i, f.nome)}
          </div>
        ))}
        <button type="button" onClick={() => setB({ ...b, feste: [...b.feste, { quando: "", nome: "" }] })}>
          <Icona nome="plus" /> Festa
        </button>
      </section>
      <p class="gdr-piano">
        Le date già scritte nelle note restano come sono. Dopo aver rinominato un mese occorre correggere quelle che lo
        usano.
      </p>
      {guai.map((g) => (
        <p key={g} class="gdr-errore">
          {g}
        </p>
      ))}
      <button type="submit" class="mod-cta">
        Salva
      </button>
    </form>
  );
}
