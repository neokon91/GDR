/** @file Editor dei file di configurazione in `_gdr/`, con validazione durante la scrittura. */
import { Modal, Notice } from "obsidian";
import { render } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type Nucleo from "../main";
import { Conferma } from "./conferma";

/** Un file di `_gdr` da cambiare senza uscire da Obsidian, che non li mostra. Mentre si scrive dice che cosa non va. */
export class FinestraFile extends Modal {
  private cambiato = false;
  constructor(
    private p: Nucleo,
    private path: string,
    private scritto: string,
    private fatto: () => void,
  ) {
    super(p.app);
  }
  onOpen() {
    this.modalEl.addClass("gdr-larga");
    this.setTitle(this.path.split("/").pop()!);
    render(
      <Scrivi
        p={this.p}
        path={this.path}
        scritto={this.scritto}
        cambia={(si) => (this.cambiato = si)}
        chiudi={() => this.close()}
        fatto={this.fatto}
      />,
      this.contentEl,
    );
  }
  /** Esc, o un clic fuori, non butta via quello che si è scritto. */
  close() {
    if (!this.cambiato) return super.close();
    new Conferma(this.app, "Chiudere senza salvare?", ["Le modifiche a questo file andranno perse."], "Chiudi", () => {
      this.cambiato = false;
      super.close();
    }).open();
  }
  onClose() {
    render(null, this.contentEl);
  }
}

type Props = {
  p: Nucleo;
  path: string;
  scritto: string;
  cambia: (si: boolean) => void;
  chiudi: () => void;
  fatto: () => void;
};
function Scrivi({ p, path, scritto, cambia, chiudi, fatto }: Props) {
  const [testo, setTesto] = useState(scritto),
    [guai, setGuai] = useState(() => p.config.prova(path, scritto)),
    area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const t = window.setTimeout(() => setGuai(p.config.prova(path, testo)), 300);
    return () => window.clearTimeout(t);
  }, [testo]);
  const scrivi = (t: string) => {
    setTesto(t);
    cambia(t !== scritto);
  };
  /** Porta il cursore sulla riga sbagliata. */
  const vai = (n: number) => {
    const el = area.current!,
      righe = testo.split("\n"),
      da = righe.slice(0, n - 1).join("\n").length + (n > 1 ? 1 : 0);
    el.focus();
    el.setSelectionRange(da, da + (righe[n - 1]?.length ?? 0));
    el.scrollTop = ((n - 3) * el.scrollHeight) / righe.length;
  };
  // Il nome del file è già nel titolo.
  const nome = path.split("/").pop()!,
    senzaNome = (g: string) => (g.startsWith(nome) ? g.slice(nome.length).replace(/^[:,]\s*/, "") : g);
  const salva = async () => {
    await p.config.scrivi(path, testo);
    cambia(false);
    chiudi();
    new Notice("Salvato.");
    fatto();
  };
  return (
    <div class="gdr gdr-file">
      <textarea
        ref={area}
        aria-label={path}
        spellcheck={false}
        autocapitalize="off"
        autocorrect="off"
        wrap="off"
        value={testo}
        onInput={(e) => scrivi(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === "s" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            void salva();
          }
        }}
      />
      <div role="status">
        {guai.length ? (
          <ul>
            {guai.map((g) => {
              const riga = Number(/riga (\d+)/.exec(g)?.[1]);
              return (
                <li key={g}>
                  {senzaNome(g)}{" "}
                  {riga > 0 && (
                    <button class="gdr-lieve gdr-piccolo" onClick={() => vai(riga)}>
                      Vai alla riga
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p class="gdr-piano">Tutto a posto.</p>
        )}
      </div>
      <div class="gdr-riga">
        <button class="mod-cta" disabled={testo === scritto} onClick={() => void salva()}>
          Salva
        </button>
        <button onClick={chiudi}>Chiudi</button>
      </div>
    </div>
  );
}
