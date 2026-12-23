import { Modal } from "obsidian";
import { render } from "preact";
import { useState } from "preact/hooks";
import { cerca, conDadi, type Voce } from "../cuore/catalogo";
import type Nucleo from "../main";
import { Icona, Md } from "../viste/comuni";

/** «Consulta»: il catalogo del gioco, da cercare e da leggere senza uscire dalla nota. */
export class Consulta extends Modal {
  constructor(
    private p: Nucleo,
    private voce: Voce | null = null,
  ) {
    super(p.app);
  }
  onOpen() {
    this.modalEl.addClass("gdr-consulta");
    this.setTitle("Consulta");
    render(<Catalogo p={this.p} prima={this.voce} chiudi={() => this.close()} />, this.contentEl);
  }
  onClose() {
    render(null, this.contentEl);
  }
}
function Catalogo({ p, prima, chiudi }: { p: Nucleo; prima: Voce | null; chiudi: () => void }) {
  const [q, setQ] = useState(""),
    [genere, setGenere] = useState(""),
    [v, setV] = useState<Voce | null>(prima),
    voci = p.contenuti.voci();
  if (v)
    return (
      <div class="gdr">
        <div class="gdr-testa">
          <div>
            <h2>{v.nome}</h2>
            <p class="gdr-piano">{v.riga || v.genere}</p>
          </div>
          <div class="gdr-riga">
            {p.config.tipo(v.tipo) && (
              <button
                onClick={() => {
                  chiudi();
                  void p.contenuti.portaNelMondo(v);
                }}
              >
                <Icona nome="copy-plus" /> Porta nel mondo
              </button>
            )}
            <button onClick={() => setV(null)}>
              <Icona nome="search" /> Cerca
            </button>
          </div>
        </div>
        <Md p={p} testo={conDadi(p.contenuti.testo(v), p.config.modulo?.dado)} path="" classe="gdr-voce-testo" />
        <p class="gdr-piano">
          {v.raccolta.nome}
          {v.raccolta.licenza && `, ${v.raccolta.licenza}`}
        </p>
      </div>
    );
  if (!voci.length)
    return (
      <p class="gdr-piano">
        Nessun contenuto per questo gioco. Si aggiungono dalle impostazioni di GDR Nucleo, «Contenuti».
      </p>
    );
  const trovate = q || genere ? cerca(voci, q, genere) : [];
  return (
    <div class="gdr">
      <input
        type="search"
        aria-label="Cerca nel catalogo"
        placeholder="Un mostro, un incantesimo, una condizione"
        value={q}
        autoFocus
        onInput={(e) => setQ(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && trovate[0]) setV(trovate[0]);
        }}
      />
      <div class="gdr-riga">
        {[...new Set(voci.map((x) => x.genere))].map((g) => (
          <button
            key={g}
            class="gdr-piccolo"
            aria-pressed={genere === g}
            onClick={() => setGenere(genere === g ? "" : g)}
          >
            {g}
          </button>
        ))}
      </div>
      <div class="gdr-risultati">
        {trovate.map((x) => (
          <button key={x.id} onClick={() => setV(x)}>
            <b>{x.nome}</b> <small>{x.riga || x.genere}</small>
          </button>
        ))}
      </div>
      {(q || genere) && !trovate.length && <p class="gdr-piano">Niente con questo nome.</p>}
    </div>
  );
}
