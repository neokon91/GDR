import type { IdTipo } from "../cuore/entita";
import { Modal, type TFile } from "obsidian";
import { render } from "preact";
import { useRef, useState } from "preact/hooks";
import { nomeFile } from "../cuore/modello";
import type Nucleo from "../main";
import { FinestraCampagna } from "./campagna";
import { Icona } from "../viste/comuni";

/** Chi ha chiesto una volta l'elenco completo lo ritrova. */
const TUTTI = "Tutti i tipi di nota";
/** «Crea»: un nome, una frase se c'è, e che cos'è. I tipi stanno divisi per famiglia. */
export class FinestraCrea extends Modal {
  constructor(
    private p: Nucleo,
    private nome = "",
    private file: TFile | null = null,
  ) {
    super(p.app);
  }
  onOpen() {
    this.setTitle(this.file ? "Tipo di nota" : "Crea una nota");
    render(<Crea p={this.p} nome={this.nome} file={this.file} chiudi={() => this.close()} />, this.contentEl);
  }
  onClose() {
    render(null, this.contentEl);
  }
}
function Crea({ p, nome, file, chiudi }: { p: Nucleo; nome: string; file: TFile | null; chiudi: () => void }) {
  const [n, setN] = useState(nome),
    [frase, setFrase] = useState(""),
    [scelto, setScelto] = useState<IdTipo | "">(""),
    campoNome = useRef<HTMLInputElement>(null),
    valido = nomeFile(n) !== "",
    gia = valido && !file ? p.indice.cerca(n).slice(0, 4) : [];
  // I tipi degli approfondimenti compaiono quando il mondo ne ha già uno; gli altri si chiedono.
  const [tutti, setTutti] = useState(p.dati.ripiegate[TUTTI] === false),
    inVista = (id: IdTipo) => !p.config.approfondito(id) || p.indice.diTipo(id).length > 0,
    altri = p.config.modello.tipi.filter((t) => !t.uno && t.id !== "sessione" && !inVista(t.id));
  const crea = (tipo: IdTipo) => {
    // Si può partire dal tipo: resta scelto, e manca solo il nome.
    if (!valido) {
      setScelto(tipo);
      campoNome.current?.focus();
      return;
    }
    chiudi();
    if (tipo === "campagna" && !file) return new FinestraCampagna(p, n, frase.trim()).open();
    void (file ? p.note.daiTipo(file, tipo, n) : p.note.creaEApri(tipo, n, frase.trim()));
  };
  return (
    <form
      class="gdr gdr-crea"
      onSubmit={(e) => {
        e.preventDefault();
        if (scelto) crea(scelto);
      }}
    >
      <input
        ref={campoNome}
        type="text"
        aria-label="Nome"
        placeholder="Nome della nota"
        value={n}
        autoFocus
        onInput={(e) => setN(e.currentTarget.value)}
      />
      {!file && (
        <input
          type="text"
          placeholder="Frase di presentazione, facoltativa"
          value={frase}
          onInput={(e) => setFrase(e.currentTarget.value)}
        />
      )}
      {scelto && (
        <p class="gdr-riga">
          <button type="submit" class="mod-cta" disabled={!valido}>
            Crea
          </button>
          <span class="gdr-piano">
            {p.config.tipo(scelto)?.nome}
            {!valido && ": manca solo il nome"}
          </span>
        </p>
      )}
      {gia.length > 0 && (
        <p class="gdr-riga">
          <span class="gdr-piano">C'è già:</span>
          {gia.map((x) => (
            <button
              key={x.file.path}
              type="button"
              class="gdr-lieve gdr-piccolo"
              onClick={() => {
                chiudi();
                void p.note.apri(x.file);
              }}
            >
              {x.nome}
            </button>
          ))}
        </p>
      )}
      {file && (
        <p class="gdr-piano">Il testo esistente resta invariato. Chiudere la finestra per non assegnare un tipo.</p>
      )}
      {p.config.famiglie().map(({ nome: famiglia, tipi }) => {
        const suoi = tipi.filter((t) => t.id !== "sessione" && (tutti || inVista(t.id)));
        return suoi.length ? (
          <section key={famiglia}>
            <h3>{famiglia}</h3>
            <div class="gdr-griglia">
              {suoi.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  class={scelto === t.id ? "gdr-tipo mod-cta" : "gdr-tipo"}
                  aria-pressed={scelto === t.id}
                  onClick={() => crea(t.id)}
                >
                  <Icona nome={t.icona} /> {t.nome}
                </button>
              ))}
            </div>
          </section>
        ) : null;
      })}
      {altri.length > 0 && !tutti && (
        <button
          type="button"
          class="gdr-lieve gdr-piccolo gdr-inizio"
          title={altri.map((t) => t.nome).join(", ")}
          onClick={() => {
            setTutti(true);
            p.dati.ripiegate = { ...p.dati.ripiegate, [TUTTI]: false };
            void p.salva();
          }}
        >
          <Icona nome="chevron-down" /> Altri {altri.length} tipi:{" "}
          {altri
            .slice(0, 3)
            .map((t) => t.nome.toLowerCase())
            .join(", ")}
          …
        </button>
      )}
    </form>
  );
}
