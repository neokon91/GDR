/** @file Finestra dell'accampamento: turni di guardia, evento notturno, domande e riposo. */
import { Modal } from "obsidian";
import { render } from "preact";
import { useState } from "preact/hooks";
import { TURNI, turnoDopo, type Rischio } from "../cuore/accampamento";
import { NOMI } from "../cuore/viaggio";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import type { Fuoco, Notte } from "../servizi/accampamento";
import { riposoLungo } from "../servizi/riposo";
import { ConLink, Icona, LinkNota } from "../viste/comuni";

/** Dati non ancora confermati, conservati alla chiusura della finestra. */
type Stato = { notte: Notte | null; fuochi: Record<string, Fuoco>; svegli: string[] };
let stato: Stato | null = null;

export class FinestraAccampamento extends Modal {
  constructor(private p: Nucleo) {
    super(p.app);
  }
  onOpen() {
    this.setTitle("Accampamento");
    render(<Accampamento p={this.p} chiudi={() => this.close()} />, this.contentEl);
  }
  onClose() {
    render(null, this.contentEl);
  }
}

type DiGuardia = (turno: number) => Nota[];
/** Turni di guardia; un clic su un nome lo sposta al turno successivo. */
function Turni({ diGuardia, sposta }: { diGuardia: DiGuardia; sposta: (path: string) => void }) {
  return (
    <section>
      <h3>Turni di guardia</h3>
      <dl class="gdr-turni-guardia">
        {[...Array.from({ length: TURNI }, (_, i) => i + 1), 0].map((t) => (
          <div key={t}>
            <dt>{t ? `Turno ${t}` : "Riposo completo"}</dt>
            <dd class="gdr-riga">
              {diGuardia(t).map((n) => (
                <button
                  key={n.file.path}
                  class="gdr-piccolo"
                  title="Sposta al turno successivo"
                  onClick={() => sposta(n.file.path)}
                >
                  {n.nome}
                </button>
              ))}
              {!diGuardia(t).length && <small class="gdr-piano">{t ? "nessuno di guardia" : "nessuno"}</small>}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

type PropsNotte = { p: Nucleo; notte: Stato["notte"]; diGuardia: DiGuardia; tira: (rischio: Rischio) => void };
/** Rischio ed evento notturno. */
function LaNotte({ p, notte, diGuardia, tira }: PropsNotte) {
  const [rischio, setRischio] = useState<Rischio>(() => p.accampamento.rischio());
  return (
    <section>
      <h3>Notte</h3>
      <div class="gdr-riga">
        <label>
          Rischio{" "}
          <select class="dropdown" value={rischio} onChange={(e) => setRischio(e.currentTarget.value as Rischio)}>
            <option value="basso">basso, 1 su 6</option>
            <option value="medio">medio, 2 su 6</option>
            <option value="alto">alto, 3 su 6</option>
          </select>
        </label>
        <button onClick={() => tira(rischio)}>
          <Icona nome="dices" /> {notte ? "Ritira" : "Tira per la notte"}
        </button>
      </div>
      {notte && (
        <div class="gdr-generato">
          <p>
            {notte.che ? (
              <>
                <b>
                  {NOMI[notte.che]}, turno {notte.turno}.
                </b>{" "}
                <small class="gdr-piano">
                  Di guardia:{" "}
                  {diGuardia(notte.turno)
                    .map((n) => n.nome)
                    .join(", ") || "nessuno"}
                </small>
                <br />
                {notte.nota && <LinkNota p={p} nota={notte.nota} />}{" "}
              </>
            ) : (
              <b>Notte tranquilla. </b>
            )}
            <ConLink p={p} testo={notte.testo} da={notte.nota?.file.path ?? ""} />
          </p>
        </div>
      )}
    </section>
  );
}

type PropsFuoco = { p: Nucleo; n: Nota; f: Fuoco | undefined; metti: (f: Fuoco) => void };
/** Domanda per un personaggio, con la risposta da annotare. */
function DomandaAlFuoco({ p, n, f, metti }: PropsFuoco) {
  return (
    <div class="gdr-al-fuoco">
      <div class="gdr-testa">
        <b>{n.nome}</b>
        <button
          class="gdr-lieve gdr-piccolo"
          aria-label={f ? `Altra domanda per ${n.nome}` : `Domanda per ${n.nome}`}
          onClick={() => {
            const d = p.accampamento.domanda(n, f?.chiedi);
            if (d) metti({ ...d, risposta: f?.risposta ?? "" });
          }}
        >
          <Icona nome={f ? "refresh-cw" : "message-circle-question"} /> {f ? "Un'altra" : "Domanda"}
        </button>
      </div>
      {f && (
        <>
          <p>{f.chiedi}</p>
          {f.contesto && <small class="gdr-piano">{f.contesto}</small>}
          <input
            type="text"
            aria-label={`Risposta di ${n.nome}`}
            placeholder="Risposta da annotare, facoltativa"
            value={f.risposta}
            onInput={(e) => metti({ ...f, risposta: e.currentTarget.value })}
          />
        </>
      )}
    </div>
  );
}

function Accampamento({ p, chiudi }: { p: Nucleo; chiudi: () => void }) {
  const chi = p.compagni.brigata(),
    [s, setS] = useState<Stato>(() => stato ?? { notte: null, fuochi: {}, svegli: [] }),
    [guardia, setGuardia] = useState(() => p.accampamento.guardia());
  const cambia = (x: Partial<Stato>) => setS((prima) => (stato = { ...prima, ...x }));
  const luogo = p.qui.luogo();
  if (!chi.length) return <p>Il gruppo non ha ancora personaggi.</p>;
  const sposta = (path: string) => {
    const dopo = { ...guardia, [path]: turnoDopo(guardia[path] ?? 0) };
    p.schermo.guardia = dopo;
    setGuardia(dopo);
  };
  const diGuardia = (t: number) => chi.filter((n) => guardia[n.file.path] === t);
  const recuperi = chi.flatMap((n) => {
    const r = riposoLungo(p, p.qui.numeri(n));
    return r ? [{ n, detto: r.detto }] : [];
  });
  return (
    <div class="gdr gdr-accampamento">
      {luogo && (
        <p>
          Il gruppo è a <LinkNota p={p} nota={luogo} />
        </p>
      )}
      <Turni diGuardia={diGuardia} sposta={sposta} />
      <LaNotte
        p={p}
        notte={s.notte}
        diGuardia={diGuardia}
        tira={(rischio) => cambia({ notte: p.accampamento.notte(rischio) })}
      />
      <section>
        <h3>Intorno al fuoco</h3>
        {chi.map((n) => (
          <DomandaAlFuoco
            key={n.file.path}
            p={p}
            n={n}
            f={s.fuochi[n.file.path]}
            metti={(f) => cambia({ fuochi: { ...s.fuochi, [n.file.path]: f } })}
          />
        ))}
      </section>
      {recuperi.length > 0 && (
        <section>
          <h3>Riposo lungo</h3>
          {recuperi.map(({ n, detto }) => (
            <label key={n.file.path} class="gdr-riga">
              <input
                type="checkbox"
                checked={!s.svegli.includes(n.file.path)}
                onChange={(e) =>
                  cambia({
                    svegli: e.currentTarget.checked
                      ? s.svegli.filter((x) => x !== n.file.path)
                      : [...s.svegli, n.file.path],
                  })
                }
              />
              <span>
                {n.nome}: <small>{detto}</small>
              </span>
            </label>
          ))}
        </section>
      )}
      <button
        class="mod-cta"
        onClick={() => {
          chiudi();
          stato = null;
          void p.accampamento.concludi({
            guardia,
            notte: s.notte,
            fuochi: chi.flatMap((n) => {
              const f = s.fuochi[n.file.path];
              return f ? [{ nota: n, f }] : [];
            }),
            riposano: recuperi.filter(({ n }) => !s.svegli.includes(n.file.path)).map(({ n }) => n),
          });
        }}
      >
        Concludi la notte
      </button>
    </div>
  );
}
