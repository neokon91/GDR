/** @file Finestra di posizionamento dei luoghi su una mappa. */
import { Modal, type TFile } from "obsidian";
import { render } from "preact";
import { useRef, useState } from "preact/hooks";
import type { Posato } from "../cuore/segnaposti";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Icona } from "../viste/comuni";

type Punto = { x: number; y: number };
export type DaPosare = {
  luogo: Nota;
  /** L'immagine della mappa. */
  sfondo: TFile;
  luoghi: Nota[];
  /** Dove stanno quelli già messi, in pixel della mappa. */
  gia: Map<string, Punto>;
  salva: (posati: Omit<Posato, "icona">[], tolti: string[], larga: number, alta: number) => void;
};

/** La mappa di un posto e i luoghi che ci stanno dentro: se ne sceglie uno, si clicca dove sta. */
export class FinestraSegnaposti extends Modal {
  constructor(
    private p: Nucleo,
    private cosa: DaPosare,
  ) {
    super(p.app);
  }
  onOpen() {
    this.modalEl.addClass("gdr-larga");
    this.setTitle(`I luoghi di ${this.cosa.luogo.nome}`);
    render(<Posa p={this.p} {...this.cosa} chiudi={() => this.close()} />, this.contentEl);
  }
  onClose() {
    render(null, this.contentEl);
  }
}

function Posa({ p, sfondo, luoghi, gia, salva, chiudi }: DaPosare & { p: Nucleo; chiudi: () => void }) {
  const img = useRef<HTMLImageElement>(null),
    [misura, setMisura] = useState<{ l: number; a: number } | null>(null),
    [mossi, setMossi] = useState(new Map<string, Punto | null>()),
    [scelto, setScelto] = useState(luoghi.find((n) => !gia.has(n.file.path))?.file.path ?? "");
  const dove = (path: string): Punto | null => {
    if (mossi.has(path)) return mossi.get(path)!;
    const g = gia.get(path);
    return g && misura ? { x: g.x / misura.l, y: g.y / misura.a } : null;
  };
  const metti = (path: string, d: Punto | null) => {
    const poi = new Map(mossi).set(path, d);
    setMossi(poi);
    if (!d) return setScelto(path);
    // Si passa al prossimo che manca: per metterli tutti basta cliccare.
    const manca = luoghi.find((n) => n.file.path !== path && !gia.has(n.file.path) && !poi.get(n.file.path));
    setScelto(manca?.file.path ?? "");
  };
  const nome = luoghi.find((n) => n.file.path === scelto)?.nome;
  return (
    <div class="gdr gdr-posa">
      <p>
        {nome ? `Indicare sulla mappa la posizione di ${nome}.` : "Selezionare un luogo per spostarlo, oppure salvare."}
      </p>
      <div class="gdr-riga">
        {luoghi.map((n) => {
          const path = n.file.path,
            messo = !!dove(path);
          return (
            <span key={path} class="gdr-pastiglia">
              <button
                class={`gdr-lieve gdr-nome ${scelto === path ? "gdr-scelto" : ""}`}
                aria-pressed={scelto === path}
                onClick={() => setScelto(path)}
              >
                <Icona nome={messo ? "map-pin" : "circle-dashed"} /> {n.nome}
              </button>
              {messo && (
                <button
                  class="gdr-x clickable-icon"
                  aria-label={`Rimuovi ${n.nome} dalla mappa`}
                  onClick={() => metti(path, null)}
                >
                  <Icona nome="x" />
                </button>
              )}
            </span>
          );
        })}
      </div>
      <div
        class={`gdr-pianta ${scelto ? "gdr-mira" : ""}`}
        onClick={(e) => {
          const r = img.current?.getBoundingClientRect();
          if (!scelto || !misura || !r?.width) return;
          metti(scelto, { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height });
        }}
      >
        <img
          ref={img}
          src={p.app.vault.getResourcePath(sfondo)}
          alt="La mappa"
          onLoad={(e) => setMisura({ l: e.currentTarget.naturalWidth, a: e.currentTarget.naturalHeight })}
        />
        {luoghi.map((n) => {
          const d = dove(n.file.path);
          return (
            d && (
              <span
                key={n.file.path}
                class={`gdr-segnaposto ${scelto === n.file.path ? "gdr-scelto" : ""}`}
                style={{ left: `${d.x * 100}%`, top: `${d.y * 100}%` }}
              >
                <Icona nome="map-pin" />
                <small>{n.nome}</small>
              </span>
            )
          );
        })}
      </div>
      <div class="gdr-riga">
        <button
          class="mod-cta"
          disabled={!mossi.size || !misura}
          onClick={() => {
            const posati = [...mossi].flatMap(([path, d]) => (d ? [{ path, ...d }] : [])),
              tolti = [...mossi].flatMap(([path, d]) => (d || !gia.has(path) ? [] : [path]));
            salva(posati, tolti, misura!.l, misura!.a);
            chiudi();
          }}
        >
          Salva sulla mappa
        </button>
        <button onClick={chiudi}>Annulla</button>
      </div>
    </div>
  );
}
