import { ItemView, type WorkspaceLeaf } from "obsidian";
import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import type Nucleo from "../main";
import { leggiBlocco } from "../cuore/blocchi";
import { nomeFile, senzaLink } from "../cuore/modello";
import { voci } from "../cuore/sessione";
import { Icona, LinkNota, Sezione, useMondo } from "./comuni";
import { Dadi } from "./dadi";
import { Minaccia } from "./minaccia";
import { PrimoAvvio } from "./primo-avvio";
import { TabelleRapide } from "./tabelle-rapide";

export const VISTA_HOME = "gdr-home";
export class VistaHome extends ItemView {
  constructor(
    leaf: WorkspaceLeaf,
    private p: Nucleo,
  ) {
    super(leaf);
  }
  getViewType() {
    return VISTA_HOME;
  }
  getDisplayText() {
    return this.p.dati.mondo || "Il tuo mondo";
  }
  getIcon() {
    return "globe";
  }
  async onOpen() {
    this.contentEl.empty();
    render(<Home p={this.p} />, this.contentEl);
  }
  async onClose() {
    render(null, this.contentEl);
  }
}

function Home({ p }: { p: Nucleo }) {
  const n = useMondo(p),
    [cerca, setCerca] = useState(""),
    [aperto, setAperto] = useState<string[]>([]);
  const ultima = p.dati.mondo ? p.indice.ultimaSessione() : null;
  // I fili lasciati aperti dall'ultima sessione stanno nel suo blocco: si leggono dal file.
  useEffect(() => {
    let vivo = true;
    void (async () => {
      let out: string[] = [];
      if (ultima)
        try {
          const d = leggiBlocco(await p.app.vault.cachedRead(ultima.file), "sessione") ?? {};
          out = [...voci(d.scene, "fatta"), ...voci(d.segreti, "svelato")]
            .filter((v) => !v.si)
            .map((v) => senzaLink(v.testo));
        } catch {
          /* il blocco lo dice da sé, nella sua nota */
        }
      if (vivo) setAperto(out);
    })();
    return () => {
      vivo = false;
    };
  }, [ultima?.file.path, n]);
  if (!p.dati.mondo) return <PrimoAvvio p={p} />;
  const svelate = p.sito.svelate().length;
  const q = cerca.trim().toLowerCase(),
    trovate = q
      ? p.indice
          .tutte()
          .filter((x) => x.nome.toLowerCase().includes(q))
          .slice(0, 12)
      : [];
  const minacce = p.indice.minacce().filter((m) => m.passi < m.totali),
    daScrivere = p.indice.daScrivere().slice(0, 8),
    recenti = p.indice.recenti(8);
  return (
    <div class="gdr gdr-home">
      <header>
        <h1>{p.dati.mondo}</h1>
        <div class="gdr-riga">
          <button class="mod-cta" onClick={() => void (ultima ? p.note.apri(ultima.file) : p.sessioni.nuova())}>
            <Icona nome="dices" /> {ultima ? ultima.nome : "Prepara la prima sessione"}
          </button>
          <button onClick={() => p.finestraCrea()}>
            <Icona nome="plus" /> Crea
          </button>
          {p.contenuti.voci().length > 0 && (
            <button onClick={() => p.contenuti.consulta()}>
              <Icona nome="book-open" /> Consulta
            </button>
          )}
          {svelate > 0 && (
            <button onClick={() => void p.sito.genera()}>
              <Icona nome="share-2" /> Sito dei giocatori <small>{svelate}</small>
            </button>
          )}
        </div>
      </header>
      <input
        type="search"
        aria-label="Cerca nel mondo"
        placeholder="Cerca un nome, o scrivine uno nuovo"
        value={cerca}
        onInput={(e) => setCerca(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || !q) return;
          const prima = trovate[0];
          if (prima) void p.note.apri(prima.file);
          else p.finestraCrea(cerca);
          setCerca("");
        }}
      />
      {q ? (
        <div class="gdr-elenco">
          {trovate.map((x) => (
            <LinkNota key={x.file.path} p={p} nota={x} />
          ))}
          {nomeFile(cerca) && (
            <button
              class="gdr-lieve"
              onClick={() => {
                p.finestraCrea(cerca);
                setCerca("");
              }}
            >
              <Icona nome="plus" /> Crea «{cerca.trim()}»
            </button>
          )}
        </div>
      ) : (
        <div class="gdr-colonne">
          <Sezione titolo="Ultime note">
            {recenti.length ? (
              <div class="gdr-elenco">
                {recenti.map((x) => (
                  <LinkNota key={x.file.path} p={p} nota={x} />
                ))}
              </div>
            ) : (
              <p class="gdr-piano">Il mondo è vuoto. Comincia da un luogo.</p>
            )}
          </Sezione>
          <Sezione titolo="In sospeso">
            {minacce.map((m) => (
              <Minaccia key={m.file.path} p={p} m={m} />
            ))}
            {aperto.length > 0 && (
              <ul>
                {aperto.slice(0, 6).map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            )}
            {!minacce.length && !aperto.length && (
              <p class="gdr-piano">
                Qui compaiono le minacce che avanzano e i fili lasciati aperti dall'ultima sessione.
              </p>
            )}
          </Sezione>
          {daScrivere.length > 0 && (
            <Sezione titolo="Nominati, ma non ancora scritti">
              <div class="gdr-riga">
                {daScrivere.map((d) => (
                  <button key={d.nome} onClick={() => p.finestraCrea(d.nome)}>
                    {d.nome}
                  </button>
                ))}
              </div>
            </Sezione>
          )}
          <Dadi p={p} />
          <TabelleRapide p={p} />
        </div>
      )}
    </div>
  );
}
