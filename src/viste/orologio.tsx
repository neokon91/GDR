/** @file Orologi a segmenti. */
import { useState } from "preact/hooks";
import { compiuto, inCorso, MASSIMO, prossimo, type Orologio } from "../cuore/tempo";
import { campoLibero } from "../cuore/modello";
import { numero, testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { CampoNota } from "./campo";
import { Icona, LinkNota } from "./comuni";

/** L'orologio a spicchi. */
export function Spicchi({ o }: { o: Orologio }) {
  const p = (i: number) => {
    const a = (i / o.totali) * 2 * Math.PI - Math.PI / 2;
    return `${50 + 46 * Math.cos(a)} ${50 + 46 * Math.sin(a)}`;
  };
  return (
    <svg class={`gdr-orologio ${o.fermato ? "gdr-fermo" : ""}`} viewBox="0 0 100 100" role="img">
      <title>{`${o.passi} passi su ${o.totali}${o.fermato ? ", fermato" : ""}`}</title>
      {o.totali === 1 ? (
        <circle cx="50" cy="50" r="46" class={o.passi ? "pieno" : ""} />
      ) : (
        Array.from({ length: o.totali }, (_, i) => (
          <path key={i} class={i < o.passi ? "pieno" : ""} d={`M50 50 L${p(i)} A46 46 0 0 1 ${p(i + 1)} Z`} />
        ))
      )}
    </svg>
  );
}

type Props = { p: Nucleo; nota: Nota; o: Orologio };
function Bottoni({ p, nota, o }: Props) {
  return (
    <div class="gdr-riga">
      {!o.fermato && (
        <>
          <button disabled={!inCorso(o)} onClick={() => void p.tempo.muovi(nota, 1)}>
            Avanza
          </button>
          <button disabled={!o.passi} onClick={() => void p.tempo.muovi(nota, -1)}>
            Un passo indietro
          </button>
        </>
      )}
      {compiuto(o) ? (
        <button onClick={() => p.tempo.chiediConseguenza(nota)}>
          <Icona nome="git-branch" /> Crea l'evento che ne segue
        </button>
      ) : (
        <button class="gdr-lieve" onClick={() => void p.tempo.ferma(nota, !o.fermato)}>
          {o.fermato ? "Riprendi" : "Ferma"}
        </button>
      )}
    </div>
  );
}

/** Un orologio fuori dalla sua nota: di chi è, che cosa sta per succedere, e i comandi. */
export function Minaccia({ p, nota, o }: Props) {
  const cosa = compiuto(o) ? testo(nota.fm.conseguenza) : prossimo(o, nota.fm);
  return (
    <div class="gdr-minaccia">
      <Spicchi o={o} />
      <div>
        <LinkNota p={p} nota={nota} />
        {cosa && (
          <p>
            <b>{compiuto(o) ? "Al completamento:" : "Prossimo passo:"}</b> {cosa}
          </p>
        )}
        <Bottoni p={p} nota={nota} o={o} />
      </div>
    </div>
  );
}

/** L'orologio quando si legge: a che punto è, e che cosa si è già visto. I passi si scrivono con la matita. */
export function LeggiOrologio(props: Props) {
  const { o } = props;
  const [scrivi, setScrivi] = useState(false);
  if (scrivi) return <SchedaOrologio {...props} />;
  return (
    <div class="gdr-parte">
      <div class="gdr-minaccia">
        <Spicchi o={o} />
        <div>
          <b>{o.fermato ? "Fermato" : compiuto(o) ? "Completato" : `${o.passi} di ${o.totali}`}</b>
          <ol class="gdr-passi">
            {o.presagi.map(
              (t, i) =>
                t && (
                  <li key={i} value={i + 1} class={i < o.passi ? "gdr-fatto" : i === o.passi ? "gdr-ora" : ""}>
                    {t}
                  </li>
                ),
            )}
          </ol>
          <div class="gdr-riga">
            <Bottoni {...props} />
            <button class="gdr-lieve" onClick={() => setScrivi(true)}>
              Modifica i passi
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const PRESAGIO = campoLibero("presagi", "", "Effetto visibile di questo passo");
/** L'orologio nella sua nota: qui si scrive che cosa si vede a ogni passo. */
export function SchedaOrologio({ p, nota, o }: Props) {
  return (
    <div class="gdr-parte">
      <div class="gdr-minaccia">
        <Spicchi o={o} />
        <div>
          <b>{o.fermato ? "Fermato" : compiuto(o) ? "Completato" : `${o.passi} di ${o.totali}`}</b>
          <Bottoni p={p} nota={nota} o={o} />
        </div>
      </div>
      <p class="gdr-piano">Per ogni passo indicare gli effetti visibili nel mondo. All'ultimo l'evento si compie.</p>
      <ol class="gdr-presagi">
        {o.presagi.map((t, i) => (
          <li key={i} class={i < o.passi ? "gdr-fatta" : ""}>
            <span aria-hidden="true">{i + 1}</span>
            <CampoNota
              p={p}
              campo={{ ...PRESAGIO, etichetta: `Descrizione del passo ${i + 1}` }}
              valore={t}
              scrivi={(v) => void p.tempo.presagio(nota, i, testo(v))}
            />
          </li>
        ))}
      </ol>
      <div class="gdr-riga gdr-piano">
        <label>
          Passi{" "}
          <input
            type="number"
            min={0}
            max={MASSIMO}
            value={o.totali}
            onChange={(e) => void p.tempo.passi(nota, numero(e.currentTarget.value) ?? o.totali)}
          />
        </label>
        <label>
          Avanzamento automatico ogni{" "}
          <input
            type="number"
            min={0}
            placeholder="—"
            value={o.ogni || ""}
            onChange={(e) => void p.tempo.ogni(nota, numero(e.currentTarget.value) ?? 0)}
          />{" "}
          giorni
        </label>
      </div>
    </div>
  );
}
