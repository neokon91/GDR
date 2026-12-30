// IL MENU DEL MONDO, nella barra laterale: le schermate, la ricerca e le note per tipo. Prende il posto dell'elenco dei file.
import { ItemView, Menu, type WorkspaceLeaf } from "obsidian";
import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import type { Tipo } from "../cuore/modello";
import { perNome } from "../cuore/valori";
import { FinestraGenera } from "../finestre/genera";
import { FinestraGiocatori } from "../finestre/giocatori";
import { FinestraTema } from "../finestre/tema";
import type Nucleo from "../main";
import { VISTA_GESTIONE } from "../servizi/gestione";
import type { Nota } from "../servizi/indice";
import { VISTA_NAVIGA } from "../servizi/interfaccia";
import { Icona, useMondo, Vista } from "./comuni";
import { VISTA_HOME } from "./home";
import { Riparo } from "./riparo";

export class VistaNaviga extends ItemView {
  constructor(
    leaf: WorkspaceLeaf,
    private p: Nucleo,
  ) {
    super(leaf);
  }
  getViewType() {
    return VISTA_NAVIGA;
  }
  getDisplayText() {
    return "Menu del mondo";
  }
  getIcon() {
    return "compass";
  }
  async onOpen() {
    this.contentEl.empty();
    render(
      <Vista.Provider value={this.contentEl}>
        <Riparo>
          <Naviga p={this.p} />
        </Riparo>
      </Vista.Provider>,
      this.contentEl,
    );
  }
  async onClose() {
    render(null, this.contentEl);
  }
}

const PRIME = 60,
  TROVATE = 14;

/** Quello che si sta guardando: la vista e, se è una nota, il suo file. */
function useAperta(p: Nucleo) {
  const leggi = () => {
    const { workspace } = p.app;
    return {
      vista: workspace.getMostRecentLeaf(workspace.rootSplit)?.view.getViewType() ?? "",
      file: workspace.getActiveFile()?.path ?? "",
    };
  };
  const [ora, setOra] = useState(leggi);
  useEffect(() => {
    const { workspace } = p.app,
      eventi = [
        workspace.on("active-leaf-change", () => setOra(leggi())),
        workspace.on("file-open", () => setOra(leggi())),
      ];
    return () => eventi.forEach((e) => workspace.offref(e));
  }, []);
  return ora;
}

function Naviga({ p }: { p: Nucleo }) {
  useMondo(p);
  const aperta = useAperta(p),
    [q, setQ] = useState(""),
    [aperti, setAperti] = useState<Set<string>>(new Set());
  const { indice } = p,
    ultima = indice.ultimaSessione(),
    suNota = ![VISTA_HOME, VISTA_GESTIONE].includes(aperta.vista) ? aperta.file : "",
    campagna = p.dati.campagna ? indice.nota(p.dati.campagna) : null;
  const vai = (fai: () => unknown) => () => {
    void fai();
    p.interfaccia.richiudi();
  };
  const schermata = (icona: string, nome: string, fai: () => unknown, qui = false) => (
    <button class="gdr-lieve gdr-voce-menu" aria-current={qui ? "page" : undefined} onClick={vai(fai)}>
      <Icona nome={icona} /> <span>{nome}</span>
    </button>
  );
  const nota = (n: Nota, conIcona = false) => (
    <li key={n.file.path}>
      <button
        class="gdr-lieve gdr-voce-menu"
        aria-current={n.file.path === suNota ? "page" : undefined}
        onClick={vai(() => p.note.apri(n.file))}
        onContextMenu={(e) => {
          e.preventDefault();
          const m = new Menu();
          p.app.workspace.trigger("file-menu", m, n.file, "gdr-naviga");
          m.showAtMouseEvent(e);
        }}
      >
        {conIcona && <Icona nome={p.config.tipo(n.tipo)?.icona ?? "file"} />}
        <span>{n.nome}</span>
      </button>
    </li>
  );
  const trovate = q.trim() ? indice.cerca(q.trim()).slice(0, TROVATE) : [];
  const ramo = (t: Tipo) => {
    const sue = indice
      .diTipo(t.id)
      .filter((n) => !n.altrui)
      .sort(perNome);
    if (!sue.length) return null;
    const si = aperti.has(t.id);
    return (
      <li key={t.id}>
        <div class="gdr-ramo-menu" style={t.scheda.colore && { "--gdr-tinta": `var(--color-${t.scheda.colore})` }}>
          <button
            class="gdr-lieve gdr-voce-menu"
            aria-expanded={si}
            onClick={() => {
              const x = new Set(aperti);
              if (!x.delete(t.id)) x.add(t.id);
              setAperti(x);
            }}
          >
            <Icona nome={t.icona} /> <span>{t.cartella.split("/").pop()}</span> <small>{sue.length}</small>
          </button>
          <button
            class="gdr-x clickable-icon"
            aria-label={`Crea: ${t.nome.toLowerCase()}`}
            onClick={vai(() => (t.id === "sessione" ? p.sessioni.nuova() : p.finestraCrea("", null, t.id)))}
          >
            <Icona nome="plus" />
          </button>
        </div>
        {si && (
          <ul>
            {sue.slice(0, PRIME).map((n) => nota(n))}
            {sue.length > PRIME && (
              <li>
                <button class="gdr-lieve gdr-voce-menu" onClick={vai(() => p.gestione.apri({ che: "tipo", id: t.id }))}>
                  Altre {sue.length - PRIME}, nella gestione
                </button>
              </li>
            )}
          </ul>
        )}
      </li>
    );
  };
  return (
    <div class="gdr gdr-naviga">
      <header>
        <strong>{p.dati.mondo}</strong>
        {campagna && <small>{campagna.nome}</small>}
      </header>
      <input
        type="search"
        aria-label="Cerca o crea una nota"
        placeholder="Cerca o crea…"
        value={q}
        onInput={(e) => setQ(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setQ("");
          if (e.key !== "Enter" || !q.trim()) return;
          const prima = trovate[0];
          vai(() => (prima ? p.note.apri(prima.file) : p.finestraCrea(q.trim())))();
          setQ("");
        }}
      />
      {q.trim() ? (
        <ul>
          {trovate.map((n) => nota(n, true))}
          <li>
            <button class="gdr-lieve gdr-voce-menu" onClick={vai(() => (p.finestraCrea(q.trim()), setQ("")))}>
              <Icona nome="plus" /> <span>Crea «{q.trim()}»</span>
            </button>
          </li>
        </ul>
      ) : (
        <>
          <nav aria-label="Schermate">
            {schermata("house", "Home", () => p.apriHome(), aperta.vista === VISTA_HOME)}
            {schermata("library-big", "Gestione del mondo", () => p.gestione.apri(), aperta.vista === VISTA_GESTIONE)}
            {!p.senzaTavolo &&
              schermata(
                "dices",
                ultima?.nome ?? "Prima sessione",
                () => p.sessioneInCorso(),
                !!ultima && ultima.file.path === suNota,
              )}
            {schermata("sparkles", "Generatori", () => new FinestraGenera(p).open())}
            {p.contenuti.voci().length > 0 && schermata("book-open", "Catalogo", () => p.contenuti.consulta())}
            {!p.senzaTavolo && schermata("users-round", "Per i giocatori", () => new FinestraGiocatori(p).open())}
          </nav>
          <nav class="gdr-note-menu" aria-label="Note">
            {p.config.famiglie().map(({ nome, tipi }) => {
              const rami = tipi.map(ramo).filter(Boolean);
              return (
                rami.length > 0 && (
                  <section key={nome}>
                    <h2>{nome}</h2>
                    <ul>{rami}</ul>
                  </section>
                )
              );
            })}
          </nav>
        </>
      )}
      <footer>
        <button class="gdr-lieve gdr-voce-menu" onClick={() => p.finestraCrea()}>
          <Icona nome="plus" /> <span>Crea</span>
        </button>
        <button class="gdr-x clickable-icon" aria-label="Tema" onClick={() => new FinestraTema(p).open()}>
          <Icona nome="palette" />
        </button>
        <button class="gdr-x clickable-icon" aria-label="Impostazioni" onClick={() => p.interfaccia.impostazioni()}>
          <Icona nome="settings" />
        </button>
        <button
          class="gdr-x clickable-icon"
          aria-label="Mostra l'interfaccia di Obsidian"
          onClick={() => void p.interfaccia.cambia(false)}
        >
          <Icona nome="panels-top-left" />
        </button>
      </footer>
    </div>
  );
}
