/** @file Inserimento in griglia dei valori di tutto il gruppo. */
import { Modal } from "obsidian";
import { render } from "preact";
import { useState } from "preact/hooks";
import { numero, testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";

/** Inserimento in griglia dei valori di tutto il gruppo. */
export class FinestraNumeri extends Modal {
  constructor(private p: Nucleo) {
    super(p.app);
  }
  onOpen() {
    this.modalEl.addClass("gdr-consulta", "gdr-larga");
    this.setTitle("Numeri del gruppo");
    render(<Numeri p={this.p} chiudi={() => this.close()} />, this.contentEl);
  }
  onClose() {
    render(null, this.contentEl);
  }
}
function Numeri({ p, chiudi }: { p: Nucleo; chiudi: () => void }) {
  const m = p.config.modulo!,
    gruppo = p.indice.gruppo(),
    { giocante } = m.regole,
    campi = giocante.righe
      .flat()
      .filter((k) => k !== "pf" && k !== "background" && k !== "pe")
      .flatMap((k) => m.campi.personaggio?.find((c) => c.chiave === k) ?? []),
    // Abilità mostrate nello schermo del master, di cui è richiesto il bonus.
    abilita = [
      ...new Set(
        Object.values(m.schermo.gruppo).flatMap((t) => [...t.matchAll(/abilita\.([\p{L}_]+)/gu)].map((x) => x[1]!)),
      ),
    ];
  const [scritti, setScritti] = useState<Record<string, Record<string, string>>>({});
  const chiave = (k: string) => `abilita.${k}`;
  const ora = (n: Nota, k: string): string => {
    const suo = scritti[n.file.path]?.[k];
    if (suo !== undefined) return suo;
    const g = p.qui.numeri(n);
    return k.startsWith("abilita.")
      ? testo((g.abilita as Dati | undefined)?.[k.slice("abilita.".length)])
      : testo(g[k]);
  };
  const metti = (n: Nota, k: string, v: string) =>
    setScritti((x) => ({ ...x, [n.file.path]: { ...x[n.file.path], [k]: v } }));
  const salva = async () => {
    await p.annulla.insieme(async () => {
      for (const n of gruppo) {
        const nuovi = scritti[n.file.path];
        if (!nuovi) continue;
        const v: Dati = {},
          sue = { ...(p.qui.numeri(n).abilita as Dati | undefined) };
        for (const [k, t] of Object.entries(nuovi)) {
          const x = t.trim().replace(/^\+/, "").replace("−", "-");
          if (k.startsWith("abilita.")) {
            const a = k.slice("abilita.".length);
            if (numero(x) === undefined) delete sue[a];
            else sue[a] = numero(x);
            v.abilita = Object.keys(sue).length ? sue : null;
          } else {
            const c = campi.find((y) => y.chiave === k);
            v[k] = c?.tipo === "numero" ? (numero(x) ?? null) : x || null;
          }
        }
        // I punti ferita iniziali corrispondono al massimo.
        if (v.pf_max && numero(p.qui.numeri(n).pf) === undefined) v.pf = v.pf_max;
        await p.agganci.tutti(n, v);
      }
    });
    chiudi();
  };
  if (!gruppo.length) return <p class="gdr-piano">Aggiungere prima i personaggi al gruppo, dalla Home.</p>;
  return (
    <div class="gdr gdr-numeri">
      <p class="gdr-piano">
        Una riga per personaggio. Tab passa alla casella successiva. I valori lasciati vuoti restano invariati.
      </p>
      <div class="gdr-scorre">
        <table class="gdr-in-breve">
          <thead>
            <tr>
              <th scope="col">Nome</th>
              {campi.map((c) => (
                <th key={c.chiave} scope="col">
                  {giocante.sigle[c.chiave] ?? c.etichetta}
                </th>
              ))}
              {abilita.map((a) => (
                <th key={a} scope="col" title={`Il bonus di ${a}, se ha competenza`}>
                  {a}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {gruppo.map((n) => (
              <tr key={n.file.path}>
                <th scope="row">{n.nome}</th>
                {[...campi.map((c) => c.chiave), ...abilita.map(chiave)].map((k) => {
                  const c = campi.find((x) => x.chiave === k),
                    num = !c || c.tipo === "numero";
                  return (
                    <td key={k}>
                      <input
                        type="text"
                        inputMode={num ? "numeric" : "text"}
                        class={num ? "gdr-corto" : ""}
                        aria-label={`${c ? c.etichetta : k.slice("abilita.".length)} di ${n.nome}`}
                        value={ora(n, k)}
                        onInput={(e) => metti(n, k, e.currentTarget.value)}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div class="modal-button-container">
        <button class="mod-cta" onClick={() => void salva()}>
          Salva
        </button>
      </div>
    </div>
  );
}
