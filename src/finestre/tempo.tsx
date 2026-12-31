/** @file Finestra di avanzamento del tempo, con anteprima degli effetti. */
import { Modal } from "obsidian";
import { render } from "preact";
import { useState } from "preact/hooks";
import { scriviData } from "../cuore/calendario";
import { leggiRighe } from "../cuore/meccaniche";
import { compiuto, leggiOrologio, racconta } from "../cuore/tempo";
import { numero } from "../cuore/valori";
import type Nucleo from "../main";
import { Icona, Md } from "../viste/comuni";
import { Oggi } from "../viste/oggi";
import { Stagione } from "../viste/stagione";

/** «Avanza il tempo»: prima si vede che cosa succederebbe, poi si decide. */
export class FinestraTempo extends Modal {
  constructor(
    private p: Nucleo,
    private giorni = 1,
    private perche = "",
  ) {
    super(p.app);
  }
  onOpen() {
    this.setTitle("Avanza il tempo");
    render(<Passa p={this.p} inizio={this.giorni} perche={this.perche} chiudi={() => this.close()} />, this.contentEl);
    // I giorni sono già quelli giusti: resta solo da dire di sì.
    if (this.perche) window.setTimeout(() => this.contentEl.querySelector<HTMLElement>(".mod-cta")?.focus());
  }
  onClose() {
    render(null, this.contentEl);
  }
}

function Passa(props: { p: Nucleo; inizio: number; perche: string; chiudi: () => void }) {
  const { p, inizio, perche, chiudi } = props;
  const { settimana, mesi, anno } = p.config.calendario;
  const [giorni, setGiorni] = useState(inizio);
  const [, ridisegna] = useState(0);
  const [dopo, setDopo] = useState(false);
  const oggi = p.tempo.oggi();
  if (oggi === null)
    return (
      <div class="gdr gdr-tempo">
        <p>Imposta prima la data attuale.</p>
        <Oggi p={p} fatto={() => ridisegna((n) => n + 1)} />
      </div>
    );
  if (dopo) return <Stagione p={p} chiudi={chiudi} />;
  const passaggio = p.tempo.prova(giorni)!;
  const gia = p.campagne.oltre(oggi)[0];
  const righe = racconta(p.config.calendario, passaggio);
  const compiute = passaggio.mosse.filter((m) => m.compiuta).length;
  const fermi = p.indice
    .orologi()
    .filter(({ nota, orologio }) => !orologio.ogni && !orologio.fermato && !compiuto(leggiOrologio(nota.fm)!));
  const aTurni = p.indice
    .diTipo("fazione")
    .filter(
      (n) => n.fm.stato !== "sciolta" && !numero(n.fm.turno_ogni) && leggiRighe(n.fm.progetti, 6).some((r) => !r.fatta),
    );
  const mese = mesi[0]?.giorni ?? 30,
    stagione = Math.max(mese + 1, Math.floor(anno / 4));
  const vai = async (annota: boolean) => {
    if (giorni < stagione) chiudi();
    const fatte = await p.tempo.passa(giorni);
    if (annota) await p.tempo.annota(fatte, giorni);
    // Dopo mesi il mondo ha notizie sue: si guardano prima di chiudere.
    if (giorni >= stagione) setDopo(true);
  };
  const scelte: [string, number][] = [
    ["Un giorno", 1],
    ["Una settimana", settimana.length || 7],
    ["Un mese", mese],
    ["Una stagione", stagione],
  ];
  return (
    <div class="gdr gdr-tempo">
      {perche && <p>{perche}</p>}
      <div class="gdr-riga">
        {scelte.map(([nome, n]) => (
          <button key={nome} aria-pressed={giorni === n} onClick={() => setGiorni(n)}>
            {nome}
          </button>
        ))}
        <label>
          <input
            type="number"
            min={1}
            max={99999}
            value={giorni}
            aria-label="Quanti giorni"
            onInput={(e) => setGiorni(Math.min(99999, Math.max(1, Math.floor(Number(e.currentTarget.value)) || 1)))}
          />{" "}
          giorni
        </label>
      </div>
      <p>
        Dal {scriviData(p.config.calendario, oggi)} al <b>{scriviData(p.config.calendario, oggi + giorni)}</b>
      </p>
      {gia && (
        <p class="gdr-piano">
          In «{gia.nota.nome}» è già il {gia.data}: fino a quella data gli eventi del mondo sono già avvenuti. Orologi e
          fazioni non avanzano una seconda volta.
        </p>
      )}
      {giorni <= 7 && p.meteo.di() && (
        <p>
          <Icona nome="cloud-sun" />{" "}
          {Array.from({ length: giorni }, (_, i) => (i ? p.meteo.detto(i + 1).toLowerCase() : p.meteo.detto(1))).join(
            "; poi ",
          )}
          .
        </p>
      )}
      <section class="gdr-sezione" aria-live="polite">
        <h2 class="gdr-titolo">{compiute ? "Avvenimenti ed eventi compiuti" : "Avvenimenti"}</h2>
        {righe.length ? (
          <ul>
            {righe.map((r) => (
              <li key={r}>
                <Md p={p} testo={r} path="" />
              </li>
            ))}
          </ul>
        ) : (
          <p class="gdr-piano">
            Nessun avvenimento previsto. Un orologio avanza automaticamente se è indicato un intervallo in giorni.
          </p>
        )}
        {fermi.length > 0 && (
          <p class="gdr-piano">Da aggiornare manualmente: {fermi.map(({ nota }) => nota.nome).join(", ")}.</p>
        )}
        {aTurni.length > 0 && (
          <p class="gdr-piano">
            Avanzano con il turno delle fazioni, alla chiusura della sessione: {aTurni.map((n) => n.nome).join(", ")}.
            L'avanzamento in base ai giorni si imposta sotto i loro obiettivi.
          </p>
        )}
      </section>
      <div class="gdr-riga">
        <button class="mod-cta" onClick={() => void vai(false)}>
          <Icona nome="hourglass" /> Avanza il tempo
        </button>
        {righe.length > 0 && p.indice.ultimaSessione() && (
          <button onClick={() => void vai(true)}>Avanza e annota nella sessione</button>
        )}
      </div>
    </div>
  );
}
