import type { JSX } from "preact";
import { CAMPI, dettagli, diScena, orfani, type CampoScena, type Dettaglio } from "../cuore/scene";
import { leggiRighe } from "../cuore/meccaniche";
import { destinazione, senzaLink } from "../cuore/modello";
import { senzaIndizi, senzaNota } from "../cuore/trama";
import type { Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Spartisci } from "./bottino";
import { BloccoRotto, ConLink, Icona, LinkNota, Md, useMondo } from "./comuni";
import { useBlocco } from "./sessione";
import { Riga } from "./stanze";

const COME: Record<CampoScena, [detto: string, nome: string, aiuto: string]> = {
  leggi: ["Da leggere", "testo da leggere", "Testo da leggere ai giocatori"],
  master: [
    "Per il master",
    "note per il master",
    "Note per il master: chi c'è, che cosa vuole, che cosa può succedere",
  ],
  avversari: ["Avversari", "avversari", "Avversari, es. goblin x3, capo dei banditi"],
  bottino: ["Tesoro", "tesoro", "Tesoro, es. 40 mo, una pozione"],
};
const nomeDi = (scena: string) => senzaLink(senzaNota(senzaIndizi(scena)));
const vuoto = (scena: string): Dettaglio => ({
  ...{ i: -1, scena, leggi: "", master: "", avversari: "", bottino: "", scontro: "" },
});

/** Lo scontro di una scena: si prepara dagli avversari scritti, poi resta il link. */
function SuoScontro({ p, nota, d, sessione }: { p: Nucleo; nota: Nota; d: Dettaglio; sessione: Nota | null }) {
  const f = d.scontro ? p.note.risolvi(d.scontro, nota.file.path) : null,
    suo = f && p.indice.nota(f.path);
  if (suo) return <LinkNota p={p} nota={suo} da={nota.file.path} />;
  return d.avversari ? (
    <button class="gdr-piccolo" onClick={() => void p.scene.scontro(nota.file, d, sessione)}>
      <Icona nome="swords" /> Prepara lo scontro
    </button>
  ) : null;
}

/** I quattro campi di una scena, da scrivere. */
export function DettagliScena({ p, nota, scena, dati }: { p: Nucleo; nota: Nota; scena: string; dati: Dati }) {
  const d = diScena(dettagli(dati), scena) ?? vuoto(scena),
    nome = nomeDi(scena);
  return (
    <div class="gdr-dettagli-scena">
      {CAMPI.flatMap((k): JSX.Element[] => [
        <small key={`${k}-i`}>{COME[k][0]}</small>,
        <Riga
          key={k}
          p={p}
          id={`${nota.file.path}|${nome}|${k}`}
          nome={`${nome}: ${COME[k][1]}`}
          aiuto={COME[k][2]}
          valore={d[k]}
          scrivi={(t) => void p.scene.scrivi(nota.file, scena, k, t)}
        />,
      ])}
      {(d.avversari || d.scontro) && (
        <>
          <span />
          <div>
            <SuoScontro p={p} nota={nota} d={d} sessione={null} />
          </div>
        </>
      )}
    </div>
  );
}

/** Il blocco nella nota dell'avventura: le scene in ordine, con quello che se ne è scritto. */
export function BloccoScene({ p, path, dati, errore }: { p: Nucleo; path: string; dati: Dati; errore: string }) {
  useMondo(p);
  const nota = p.indice.nota(path);
  if (errore) return <BloccoRotto errore={errore} />;
  if (!nota) return null;
  const righe = leggiRighe(nota.fm.scene),
    tutti = dettagli(dati),
    persi = orfani(
      tutti,
      righe.map((r) => r.testo),
    ),
    senza = righe.filter((r) => !diScena(tutti, r.testo));
  return (
    <div class="gdr gdr-scene">
      <h2 class="gdr-titolo">Scene</h2>
      {righe.map((r, i) => (
        <details
          key={i}
          class={`gdr-scena-scritta ${r.fatta ? "gdr-fatta" : ""}`}
          open={!r.fatta && !!diScena(tutti, r.testo)}
        >
          <summary>
            <ConLink p={p} testo={senzaNota(senzaIndizi(r.testo))} da={path} />
            {!diScena(tutti, r.testo) && <small class="gdr-piano"> da scrivere</small>}
          </summary>
          <DettagliScena p={p} nota={nota} scena={r.testo} dati={dati} />
        </details>
      ))}
      {persi.map((d) => (
        <div key={d.i} class="gdr-riga">
          <span>I dettagli di «{nomeDi(d.scena)}» non hanno più una scena.</span>
          {senza.length > 0 && (
            <select
              class="dropdown"
              aria-label={`Scena a cui dare i dettagli di «${nomeDi(d.scena)}»`}
              value=""
              onChange={(e) => {
                const r = senza[Number(e.currentTarget.value)];
                if (r) void p.scene.rinomina(nota.file, d.scena, r.testo);
              }}
            >
              <option value="">dalli a…</option>
              {senza.map((r, i) => (
                <option key={i} value={i}>
                  {nomeDi(r.testo)}
                </option>
              ))}
            </select>
          )}
          <button class="gdr-lieve gdr-piccolo" onClick={() => void p.scene.rinomina(nota.file, d.scena, "")}>
            <Icona nome="trash" /> Elimina
          </button>
        </div>
      ))}
      {!righe.length && !persi.length && (
        <p class="gdr-piano">Le scene si aggiungono dalla linguetta «Schema», qui sotto.</p>
      )}
    </div>
  );
}

/** Mentre si gioca: il testo da leggere in evidenza, poi quello che serve al master. */
export function ScenaInGioco({
  p,
  sessione,
  scaletta,
  fatta,
}: {
  p: Nucleo;
  sessione: Nota;
  scaletta: string;
  fatta: boolean;
}) {
  const o = p.scene.origine(scaletta);
  return o && <Lettura key={o.nota.file.path + o.scena} p={p} sessione={sessione} {...o} fatta={fatta} />;
}
type PropsLettura = { p: Nucleo; sessione: Nota; nota: Nota; scena: string; fatta: boolean };
function Lettura({ p, sessione, nota, scena, fatta }: PropsLettura) {
  const dati = useBlocco(p, nota.file.path, "scene"),
    d = dati && diScena(dettagli(dati), scena),
    da = nota.file.path;
  if (!d) return null;
  // Una scena giocata lascia solo il suo tesoro, da dare a chi lo ha preso.
  if (fatta)
    return d.bottino ? (
      <div class="gdr-scena-in-gioco">
        {/* Senza personaggi giocanti non c'è a chi darlo: si legge e basta. */}
        {!p.indice.gruppo().length && (
          <p>
            <Icona nome="gem" /> <ConLink p={p} testo={d.bottino} da={da} />
          </p>
        )}
        <Spartisci p={p} da={nota} scritto={d.bottino} motivo={`${nomeDi(scena)}, tesoro`} dove={nomeDi(scena)} />
      </div>
    ) : null;
  return (
    <details class="gdr-scena-in-gioco" open>
      <summary>Dettagli</summary>
      {d.leggi && (
        <blockquote>
          <Md p={p} testo={d.leggi} path={da} />
        </blockquote>
      )}
      {d.master && <Md p={p} testo={d.master} path={da} />}
      {(d.avversari || destinazione(d.scontro)) && (
        <p class="gdr-riga">
          <Icona nome="swords" /> {d.avversari && <ConLink p={p} testo={d.avversari} da={da} />}{" "}
          <SuoScontro p={p} nota={nota} d={d} sessione={sessione} />
        </p>
      )}
      {d.bottino && (
        <p>
          <Icona nome="gem" /> <ConLink p={p} testo={d.bottino} da={da} />
        </p>
      )}
    </details>
  );
}
