import { useState } from "preact/hooks";
import { nomeGiorno, festa } from "../cuore/calendario";
import type Nucleo from "../main";
import { Icona } from "./comuni";

/** Che giorno è nel mondo. Si scrive a parole, col calendario del mondo. */
export function Oggi({ p, fatto }: { p: Nucleo; fatto?: () => void }) {
  const oggi = p.tempo.oggi();
  const [cambia, setCambia] = useState(false);
  const [t, setT] = useState(p.dati.oggi);
  const [male, setMale] = useState(false);
  const c = p.config.calendario;
  const esempio = `12 ${c.mesi[Math.min(2, c.mesi.length - 1)]!.nome} 1021`;
  if (oggi !== null && !cambia)
    return (
      <div class="gdr-riga gdr-oggi">
        <button class="gdr-lieve" title="Cambia la data di oggi" onClick={() => (setT(p.dati.oggi), setCambia(true))}>
          <Icona nome="calendar" /> {[nomeGiorno(c, oggi), p.dati.oggi].filter(Boolean).join(" ")}
          {festa(c, oggi) && ` · ${festa(c, oggi)}`}
        </button>
        <button class="gdr-piccolo" onClick={() => p.tempo.chiedi()}>
          <Icona nome="hourglass" /> Fai passare il tempo
        </button>
      </div>
    );
  const salva = async (e: Event) => {
    e.preventDefault();
    const ok = await p.tempo.decidi(t);
    setMale(!ok);
    if (!ok) return;
    setCambia(false);
    fatto?.();
  };
  return (
    <form class="gdr-riga gdr-oggi" onSubmit={(e) => void salva(e)}>
      <label htmlFor="gdr-oggi">Che giorno è nel mondo?</label>
      <input
        id="gdr-oggi"
        type="text"
        placeholder={esempio}
        value={t}
        aria-invalid={male}
        onInput={(e) => setT(e.currentTarget.value)}
      />
      <button type="submit">Fatto</button>
      {male && <p class="gdr-errore">Non è un giorno di questo calendario. Per esempio: {esempio}.</p>}
    </form>
  );
}
