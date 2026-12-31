/** @file Finestra di consultazione del catalogo, anche per la selezione di una voce. */
import { AlleCarte } from "../viste/carta";
import { Modal } from "obsidian";
import { render } from "preact";
import { useState } from "preact/hooks";
import { cerca, conDadi, type Voce, simili } from "../cuore/catalogo";
import type Nucleo from "../main";
import { Icona, Md, useMondo } from "../viste/comuni";
import { daVoce } from "../cuore/propri";
import { FinestraProprio } from "./proprio";
import { eVoce, ScegliNota } from "./scegli";

/** Il catalogo aperto per scegliere: che cosa si cerca, e che cosa se ne fa. */
export type Scelta = { titolo: string; si: string; buona: (v: Voce) => boolean; fatto: (v: Voce) => void };

/** «Consulta»: il catalogo del gioco, da cercare e da leggere senza uscire dalla nota. */
export class Consulta extends Modal {
  constructor(
    private p: Nucleo,
    private voce: Voce | null = null,
    private per: Scelta | null = null,
  ) {
    super(p.app);
  }
  onOpen() {
    this.modalEl.addClass("gdr-consulta");
    this.setTitle(this.per?.titolo ?? "Catalogo");
    render(<Catalogo p={this.p} prima={this.voce} per={this.per} chiudi={() => this.close()} />, this.contentEl);
  }
  onClose() {
    render(null, this.contentEl);
  }
}
const POCHE = 60;
type Props = { p: Nucleo; prima: Voce | null; per: Scelta | null; chiudi: () => void };
function Catalogo({ p, prima, per, chiudi }: Props) {
  useMondo(p);
  const prendono = (v: Voce) => p.config.modello.tipi.map((t) => t.id).filter((t) => p.contenuti.scambiaNumeri(v, t));
  const scegliChi = (v: Voce) =>
    new ScegliNota(p, new Set(prendono(v)), "", (n) => {
      if (typeof n === "string") void p.note.crea(v.tipo, n).then((f) => f && dai(v, f.path));
      else if (!eVoce(n)) void p.agganci.collega(n, v);
    }).open();
  const dai = (v: Voce, path: string) => {
    const f = p.note.file(path);
    if (f) void p.agganci.collega({ file: f, nome: f.basename, tipo: v.tipo, fm: {} }, v);
  };
  const [q, setQ] = useState(""),
    [genere, setGenere] = useState(""),
    [v, setV] = useState<Voce | null>(prima),
    voci = p.contenuti.voci().filter((x) => !per || per.buona(x));
  if (v)
    return (
      <div class="gdr">
        <div class="gdr-testa">
          <div>
            <h2>{v.nome}</h2>
            <p class="gdr-piano">{v.riga || v.genere}</p>
          </div>
          <div class="gdr-riga">
            {per && (
              <button
                class="mod-cta"
                onClick={() => {
                  chiudi();
                  per.fatto(v);
                }}
              >
                {per.si}
              </button>
            )}
            {!per && prendono(v).length > 0 && (
              <button
                onClick={() => {
                  chiudi();
                  scegliChi(v);
                }}
              >
                <Icona nome="copy" /> Applica queste statistiche a una nota
              </button>
            )}
            {!per && p.config.tipo(v.tipo) && (
              <button
                onClick={() => {
                  chiudi();
                  void p.contenuti.portaNelMondo(v);
                }}
              >
                <Icona nome="copy-plus" /> Aggiungi al mondo
              </button>
            )}
            {!per && (
              <button aria-pressed={p.master.ha(`voce:${v.id}`)} onClick={() => void p.master.fissa(`voce:${v.id}`)}>
                <Icona nome="pin" /> {p.master.ha(`voce:${v.id}`) ? "Fissata in «Gioca»" : "Fissa in «Gioca»"}
              </button>
            )}
            {!per && p.contenuti.proprio(v) && (
              <button
                onClick={() => {
                  const x = p.contenuti.proprio(v)!;
                  chiudi();
                  new FinestraProprio(p, x.di, x.file).open();
                }}
              >
                <Icona nome="pencil" /> Modifica
              </button>
            )}
            {!per && !p.contenuti.proprio(v) && daVoce(v) && (
              <button
                title="Crea una copia modificabile. L'originale resta invariato"
                onClick={() => {
                  chiudi();
                  new FinestraProprio(p, daVoce(v)).open();
                }}
              >
                <Icona nome="copy" /> Crea una variante
              </button>
            )}
            {!per && <AlleCarte p={p} id={`voce:${v.id}`} />}
            <button onClick={() => setV(null)}>
              <Icona nome="arrow-left" /> Torna alla ricerca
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
  const aggiungi = !per && (
    <button
      class="gdr-piccolo"
      title="Classe, specie, incantesimo o altro, originale o da un manuale posseduto"
      onClick={() => {
        chiudi();
        new FinestraProprio(p).open();
      }}
    >
      <Icona nome="plus" /> Aggiungi un contenuto
    </button>
  );
  if (!voci.length)
    return (
      <div class="gdr">
        <p class="gdr-piano">
          Nessun contenuto per questo gioco. È possibile crearne di propri o aggiungere un file dalle impostazioni di
          GDR Nucleo, alla voce «Contenuti».
        </p>
        {aggiungi}
      </div>
    );
  // Quando si sceglie fra poche voci si vedono tutte: chi non sa i nomi non deve indovinarli.
  const poche = !!per && voci.length <= POCHE;
  const trovate = q || genere || poche ? cerca(voci, q, genere, POCHE) : [];
  const vicine =
    q && !trovate.length
      ? simili(
          voci.map((x) => x.nome),
          q,
        ).slice(0, 5)
      : [];
  return (
    <div class="gdr">
      <input
        type="search"
        aria-label="Cerca nel catalogo"
        placeholder={per ? "Cerca" : "Un mostro, un incantesimo, una condizione"}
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
        {aggiungi}
      </div>
      <div class="gdr-risultati">
        {trovate.map((x) => (
          <button key={x.id} onClick={() => setV(x)}>
            <b>{x.nome}</b> <small>{x.riga || x.genere}</small>
          </button>
        ))}
      </div>
      {(q || genere) && !trovate.length && <p class="gdr-piano">Nessun risultato.</p>}
      {vicine.length > 0 && (
        <div class="gdr-riga">
          <span class="gdr-piano">Nomi simili:</span>
          {vicine.map((x) => (
            <button key={x} class="gdr-piccolo" onClick={() => setV(voci.find((v) => v.nome === x) ?? null)}>
              {x}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
