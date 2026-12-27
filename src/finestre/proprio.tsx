import { Modal, Notice, type TFile } from "obsidian";
import { render } from "preact";
import { useState } from "preact/hooks";
import { nomeFile } from "../cuore/modello";
import { dalTesto, genereDi, GENERI, inVoce, type Proprio } from "../cuore/propri";
import type Nucleo from "../main";
import { Icona } from "../viste/comuni";

/** Un contenuto proprio: nuovo, da una voce del catalogo (`da`), o da correggere (`file`). */
export class FinestraProprio extends Modal {
  constructor(
    private p: Nucleo,
    private da: Proprio | null = null,
    private file: TFile | null = null,
    private fatto: () => void = () => {},
  ) {
    super(p.app);
  }
  onOpen() {
    this.modalEl.addClass("gdr-consulta");
    this.setTitle(this.file ? `Modifica «${this.da?.nome}»` : "Aggiungi al catalogo");
    render(
      <Scrivi
        p={this.p}
        da={this.da}
        file={this.file}
        chiudi={(salvato) => {
          this.close();
          if (salvato) this.fatto();
        }}
      />,
      this.contentEl,
    );
  }
  onClose() {
    render(null, this.contentEl);
  }
}

const SEMPRE = ["incantesimo", "oggetto", "equipaggiamento", "condizione", "regola"];
const VUOTO: Proprio = { genere: "", nome: "", valori: {}, testo: "", manuale: "", basato: "", gioco: "" };
/** Quello che si controlla prima di salvare un mostro. */
const DEL_BLOCCO = [
  ["ca", "CA"],
  ["pf_max", "PF"],
  ["gs", "GS"],
  ["forza", "caratteristiche"],
  ["tratti", "tratti"],
  ["azioni", "azioni"],
  ["azioni_bonus", "azioni bonus"],
  ["reazioni", "reazioni"],
  ["azioni_leggendarie", "azioni leggendarie"],
] as const;
/** L'introduzione delle azioni leggendarie non è un'azione. */
const VALE = (k: string, v: unknown) =>
  Array.isArray(v)
    ? `(${v.filter((x) => (x as { nome?: string }).nome !== "Come si usano").length})`
    : k === "forza"
      ? ""
      : String(v);
type Props = { p: Nucleo; da: Proprio | null; file: TFile | null; chiudi: (salvato: boolean) => void };
function Scrivi({ p, da, file, chiudi }: Props) {
  const [genere, setGenere] = useState(
      da?.genere ?? (Object.keys(p.config.modulo?.regole.giocante.dado_vita ?? {}).length ? "mostro" : "regola"),
    ),
    [nome, setNome] = useState(da ? (file ? da.nome : `${da.nome} (modificato)`) : ""),
    [valori, setValori] = useState<Record<string, string>>(da?.valori ?? {}),
    [testo, setTesto] = useState(da?.testo ?? ""),
    [daManuale, setDaManuale] = useState(!!da?.manuale),
    [manuale, setManuale] = useState(da?.manuale ?? ""),
    [trovati, setTrovati] = useState<string[]>([]),
    [lavora, setLavora] = useState(false);
  const g = genereDi(genere)!,
    // Classi e origini hanno senso solo nei giochi che le usano.
    conClassi = Object.keys(p.config.modulo?.regole.giocante.dado_vita ?? {}).length > 0,
    generi = GENERI.filter((x) => conClassi || SEMPRE.includes(x.id) || x.id === genere),
    mostro = genere === "mostro" ? inVoce({ ...VUOTO, genere, testo }, "").gioco : null,
    letti = mostro
      ? DEL_BLOCCO.filter(([k]) => k in mostro).map(([k, nome]) => `${nome} ${VALE(k, mostro[k])}`.trim())
      : [];
  /** I dati riconosciuti vanno nelle loro caselle; quelle già scritte non si toccano. */
  const riconosci = () => {
    const x = dalTesto(genere, testo),
      nuovi = Object.keys(x.valori).filter((k) => !valori[k]?.trim());
    setValori({ ...valori, ...Object.fromEntries(nuovi.map((k) => [k, x.valori[k]!])) });
    setTesto(x.testo);
    setTrovati(g.campi.filter((c) => nuovi.includes(c.chiave)).map((c) => c.nome.toLowerCase()));
    if (!nuovi.length) new Notice("Non ho riconosciuto altri dati: scrivili nelle caselle.");
  };
  const salva = async () => {
    setLavora(true);
    try {
      const suoi = Object.fromEntries(
        g.campi.flatMap((c) => (valori[c.chiave] ? [[c.chiave, valori[c.chiave]!]] : [])),
      );
      const f = await p.contenuti.scriviProprio(
        {
          genere,
          nome,
          valori: suoi,
          testo,
          manuale: daManuale ? manuale.trim() || "Un manuale" : "",
          basato: da?.basato ?? "",
          gioco: da?.gioco || p.dati.gioco,
        },
        file,
      );
      if (!f) return;
      new Notice(`«${nomeFile(nome)}» è nel catalogo.`);
      chiudi(true);
    } finally {
      setLavora(false);
    }
  };
  return (
    <div class="gdr gdr-creazione">
      <div class="gdr-modulo">
        <label>
          <span>Che cos'è</span>
          <select
            class="dropdown"
            value={genere}
            disabled={!!file || !!da}
            onChange={(e) => {
              setGenere(e.currentTarget.value);
              setTrovati([]);
            }}
          >
            {generi.map((x) => (
              <option key={x.id} value={x.id}>
                {x.nome}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Nome</span>
          <input type="text" value={nome} onInput={(e) => setNome(e.currentTarget.value)} />
        </label>
      </div>
      <label class="gdr-testo-proprio">
        <span>Testo</span>
        <textarea rows={8} value={testo} placeholder={g.aiuto} onInput={(e) => setTesto(e.currentTarget.value)} />
      </label>
      {mostro && testo.trim() && (
        <small class="gdr-piano" aria-live="polite">
          {letti.length ? `Letti: ${letti.join(", ")}.` : "Non trovo ancora statistiche in questo testo."}
          {letti.length > 0 && !mostro.azioni && " Mancano le azioni: vanno sotto una riga con scritto «Azioni»."}
        </small>
      )}
      {g.campi.length > 0 && (
        <div class="gdr-riga">
          <button class="gdr-piccolo" disabled={!testo.trim()} onClick={riconosci}>
            <Icona nome="scan-text" /> Riconosci i dati nel testo
          </button>
          <small class="gdr-piano" aria-live="polite">
            {trovati.length
              ? `Trovati: ${trovati.join(", ")}.`
              : "Se incolli la voce intera, righe come «Gittata: 18 m» vanno nelle caselle qui sotto."}
          </small>
        </div>
      )}
      {g.campi.length > 0 && (
        <div class="gdr-modulo">
          {g.campi.map((c) => (
            <label key={c.chiave}>
              <span>{c.nome}</span>
              {c.opzioni ? (
                <select
                  class="dropdown"
                  value={valori[c.chiave] ?? ""}
                  onChange={(e) => setValori({ ...valori, [c.chiave]: e.currentTarget.value })}
                >
                  <option value="">scegli…</option>
                  {c.opzioni.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={valori[c.chiave] ?? ""}
                  placeholder={c.aiuto}
                  onInput={(e) => setValori({ ...valori, [c.chiave]: e.currentTarget.value })}
                />
              )}
            </label>
          ))}
        </div>
      )}
      <fieldset class="gdr-origine">
        <legend>Da dove viene</legend>
        <label>
          <input type="radio" name="origine" checked={!daManuale} onChange={() => setDaManuale(false)} /> Contenuto mio
        </label>
        <label>
          <input type="radio" name="origine" checked={daManuale} onChange={() => setDaManuale(true)} /> Da un manuale
          che possiedo
        </label>
        {daManuale && (
          <>
            <input
              type="text"
              aria-label="Titolo e pagina del manuale"
              placeholder="Titolo e pagina"
              value={manuale}
              onInput={(e) => setManuale(e.currentTarget.value)}
            />
            <small class="gdr-piano">
              Resta nel tuo vault, per il tuo tavolo: quando condividi i tuoi contenuti con altri, viene lasciato fuori.
            </small>
          </>
        )}
      </fieldset>
      {da?.basato && <small class="gdr-piano">{da.basato}</small>}
      <div class="modal-button-container">
        <button class="mod-cta" disabled={lavora || !nomeFile(nome)} onClick={() => void salva()}>
          {file ? "Salva" : "Aggiungi al catalogo"}
        </button>
      </div>
    </div>
  );
}
