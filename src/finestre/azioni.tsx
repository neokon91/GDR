/** @file Finestra delle azioni di un avversario, con i relativi tiri, per gli scontri senza Atlas. */
import { Modal } from "obsidian";
import { render } from "preact";
import { useState } from "preact/hooks";
import { azioniDi, critico, perColpire, type Azione, type Come } from "../cuore/azioni";
import { conSegno } from "../cuore/giocante";
import { testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import { Icona, Md } from "../viste/comuni";

/** Un avversario da giocare senza Atlas: che cosa può fare, coi tiri a portata di dito. */
export class FinestraAzioni extends Modal {
  constructor(
    private p: Nucleo,
    private nome: string,
    private dati: Dati,
    private path: string,
  ) {
    super(p.app);
  }
  onOpen() {
    this.modalEl.addClass("gdr-consulta");
    this.setTitle(this.nome);
    render(<Azioni p={this.p} nome={this.nome} dati={this.dati} path={this.path} />, this.contentEl);
  }
  onClose() {
    render(null, this.contentEl);
  }
}
const COME: Come[] = ["normale", "vantaggio", "svantaggio"];
function Azioni({ p, nome, dati, path }: { p: Nucleo; nome: string; dati: Dati; path: string }) {
  const [come, setCome] = useState<Come>("normale"),
    [crit, setCrit] = useState(false);
  const capo = [
    ["CA", dati.ca],
    ["PF", dati.pf_max ?? dati.pf],
    ["Velocità", dati.velocita],
  ].filter(([, v]) => testo(v));
  const una = (a: Azione) => {
    const chi = `${nome}: ${a.nome.replace(/\s*\(.*\)$/, "")}`;
    return (
      <div key={a.nome} class="gdr-fila">
        <b>{a.nome}</b>
        <div class="gdr-riga">
          {a.colpire !== null && (
            <button
              onClick={() => {
                // Vantaggio e svantaggio valgono per un tiro solo.
                p.dadi.tira(perColpire(a.colpire!, come), `${chi}, attacco`);
                setCome("normale");
              }}
            >
              <Icona nome="dices" /> Attacco {conSegno(a.colpire)}
            </button>
          )}
          {a.salvezza && (
            <b>
              Tiro salvezza su {a.salvezza.su}, CD {a.salvezza.cd}
            </b>
          )}
          {a.danni.map(([f, tipo]) => {
            // Un tiro salvezza non fa critico.
            const x = crit && a.colpire !== null ? critico(f) : f;
            return (
              <button key={f + tipo} onClick={() => p.dadi.tira(x, `${chi}, danni (${tipo})`)}>
                <Icona nome="dices" /> {x} {tipo}
              </button>
            );
          })}
          {a.salvezza && a.meta && <small class="gdr-piano">metà danni se riuscito</small>}
          {a.ricarica && (
            <button
              class="gdr-lieve"
              onClick={() =>
                p.dadi.giudica("1d6", `${chi}, ricarica`, (n) =>
                  n >= a.ricarica! ? "di nuovo disponibile" : "non ancora disponibile",
                )
              }
            >
              <Icona nome="rotate-cw" /> Ricarica
            </button>
          )}
        </div>
        <Md p={p} testo={a.testo} path={path} classe="gdr-piano" />
      </div>
    );
  };
  const gruppi = azioniDi(dati);
  return (
    <div class="gdr gdr-azioni">
      <p>
        {capo.map(([k, v], i) => (
          <span key={String(k)}>
            {i > 0 && " · "}
            <b>{String(k)}</b> {testo(v)}
          </span>
        ))}
      </p>
      {gruppi.some((g) => g.azioni.some((a) => a.colpire !== null)) && (
        <div class="gdr-riga" role="group" aria-label="Prossimo attacco">
          {COME.map((x) => (
            <button key={x} class="gdr-piccolo" aria-pressed={come === x} onClick={() => setCome(x)}>
              {x[0]!.toUpperCase() + x.slice(1)}
            </button>
          ))}
          <label>
            <input type="checkbox" checked={crit} onChange={(e) => setCrit(e.currentTarget.checked)} /> Danni critici
          </label>
        </div>
      )}
      {gruppi.map((g) => (
        <section key={g.titolo}>
          <h3>{g.titolo}</h3>
          {g.azioni.map(una)}
        </section>
      ))}
    </div>
  );
}
