import { useState } from "preact/hooks";
import type Nucleo from "../main";

/** Tre domande, tre note già collegate. Tutto si può saltare tranne il nome del mondo. */
export function PrimoAvvio({ p }: { p: Nucleo }) {
  const [mondo, setMondo] = useState(""),
    [premessa, setPremessa] = useState(""),
    [gioco, setGioco] = useState(""),
    [luogo, setLuogo] = useState(""),
    [chi, setChi] = useState(""),
    [guaio, setGuaio] = useState(""),
    [via, setVia] = useState(false);
  const parti = async (e: Event) => {
    e.preventDefault();
    if (!mondo.trim() || via) return;
    setVia(true);
    try {
      await p.comincia({ mondo, premessa, gioco, luogo, chi, guaio });
      document.querySelector(".gdr-home")?.scrollIntoView();
    } finally {
      setVia(false);
    }
  };
  const riga = (id: string, etichetta: string, aiuto: string, v: string, set: (t: string) => void) => (
    <label htmlFor={id}>
      <b>{etichetta}</b>
      <input id={id} type="text" placeholder={aiuto} value={v} onInput={(e) => set(e.currentTarget.value)} />
    </label>
  );
  return (
    <form class="gdr gdr-home gdr-avvio" onSubmit={(e) => void parti(e)}>
      <h1>Nuovo mondo</h1>
      {riga("gdr-mondo", "Nome del mondo", "Puoi cambiarlo in seguito", mondo, setMondo)}
      {riga("gdr-premessa", "Premessa", "L'ambientazione in una riga", premessa, setPremessa)}
      <label htmlFor="gdr-gioco">
        <b>Sistema di gioco</b>
        <select id="gdr-gioco" class="dropdown" value={gioco} onChange={(e) => setGioco(e.currentTarget.value)}>
          <option value="">Nessuno</option>
          {p.config.moduli.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nome}
            </option>
          ))}
        </select>
        {p.contenuti.raccolte.some((r) => r.gioco === gioco) && (
          <small class="gdr-piano">Mostri, incantesimi e oggetti si cercano con «Consulta», nella Home.</small>
        )}
      </label>
      <h2>Prime note</h2>
      <p class="gdr-piano">Campi facoltativi: puoi completarli in seguito.</p>
      {riga("gdr-luogo", "Luogo di partenza", "Es. una città portuale", luogo, setLuogo)}
      {riga("gdr-chi", "Un personaggio", "Nome", chi, setChi)}
      {riga("gdr-guaio", "Evento iniziale", "Es. la scomparsa del guardiano", guaio, setGuaio)}
      <p class="gdr-piano">
        L'evento nasce con un orologio di 6 passi: a ogni passo la situazione peggiora, finché si compie.
      </p>
      <button type="submit" class="mod-cta" disabled={!mondo.trim() || via}>
        Crea il mondo
      </button>
    </form>
  );
}
