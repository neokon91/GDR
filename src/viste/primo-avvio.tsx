/** @file Creazione guidata del mondo. */
import { useState } from "preact/hooks";
import { FinestraGioco } from "../finestre/nuovo-gioco";
import { SOLO_MONDO } from "../cuore/gioco";
import type Nucleo from "../main";

const ALTRO = "+";

/** Quattro modi di cominciare, note già collegate. Tutto si può saltare tranne il nome del mondo. */
export function PrimoAvvio({ p }: { p: Nucleo }) {
  const [mondo, setMondo] = useState(""),
    [premessa, setPremessa] = useState(""),
    [gioco, setGioco] = useState(""),
    [luogo, setLuogo] = useState(""),
    [chi, setChi] = useState(""),
    [guaio, setGuaio] = useState(""),
    [gente, setGente] = useState(""),
    [profondo, setProfondo] = useState(p.dati.pacchetti.includes("profondo")),
    [mappa, setMappa] = useState(false),
    [via, setVia] = useState(false);
  const parti = async (e: Event) => {
    e.preventDefault();
    if (!mondo.trim() || via) return;
    setVia(true);
    try {
      await p.comincia({ mondo, premessa, gioco, luogo, chi, guaio, gente: profondo ? gente : "" });
      activeDocument.querySelector(".gdr-home")?.scrollIntoView();
      if (mappa) p.finestraAzgaar();
    } finally {
      setVia(false);
    }
  };
  const scegliProfondo = async (v: boolean) => {
    setProfondo(v);
    await p.accendi("profondo", v);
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
      {riga("gdr-mondo", "Nome del mondo", "Modificabile in seguito", mondo, setMondo)}
      {riga("gdr-premessa", "Premessa", "L'ambientazione in una riga", premessa, setPremessa)}
      <label htmlFor="gdr-gioco">
        <b>Sistema di gioco</b>
        <select
          id="gdr-gioco"
          class="dropdown"
          value={gioco}
          onChange={(e) => {
            if (e.currentTarget.value !== ALTRO) return setGioco(e.currentTarget.value);
            // Se poi ci ripensa, l'elenco torna su quello di prima.
            e.currentTarget.value = gioco;
            new FinestraGioco(p, setGioco).open();
          }}
        >
          <option value="">Nessuno: sessioni senza regole</option>
          <option value={SOLO_MONDO}>Nessuno: solo worldbuilding</option>
          {p.config.moduli.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nome}
            </option>
          ))}
          <option value={ALTRO}>Un altro…</option>
        </select>
        {gioco === SOLO_MONDO && (
          <small class="gdr-piano">
            La Home mostra solo il mondo. Sessioni e gruppo compaiono quando se ne crea uno.
          </small>
        )}
        {p.contenuti.raccolte.some((r) => r.gioco === gioco) && (
          <small class="gdr-piano">Mostri, incantesimi e oggetti si cercano con «Catalogo», nella Home.</small>
        )}
      </label>
      <label class="gdr-spunta" htmlFor="gdr-profondo">
        <input
          id="gdr-profondo"
          type="checkbox"
          checked={profondo}
          onChange={(e) => void scegliProfondo(e.currentTarget.checked)}
        />
        <span>
          <b>Worldbuilding profondo</b>
          <small class="gdr-piano">
            Popoli, culture, divinità, lingue, epoche, leggende, leggi, risorse e magia. Attivabile in qualsiasi momento
            dalle impostazioni.
          </small>
        </span>
      </label>
      <h2>Primi elementi</h2>
      <p class="gdr-piano">Tutti facoltativi. Le note create sono già collegate tra loro.</p>
      <label class="gdr-spunta" htmlFor="gdr-azgaar">
        <input id="gdr-azgaar" type="checkbox" checked={mappa} onChange={(e) => setMappa(e.currentTarget.checked)} />
        <span>
          <b>Mappa di Azgaar</b>
          <small class="gdr-piano">
            Regni, città, culture e fedi diventano note. Il file sarà richiesto dopo la creazione del mondo.
          </small>
        </span>
      </label>
      {riga("gdr-luogo", "Un luogo", "Es. un villaggio senza acqua", luogo, setLuogo)}
      {riga("gdr-chi", "Un personaggio", "Nome", chi, setChi)}
      {riga("gdr-guaio", "Un conflitto", "Es. la scomparsa del guardiano", guaio, setGuaio)}
      {p.config.tipo("cultura") &&
        riga("gdr-gente", "Un gruppo di abitanti", "Es. la gente dei pozzi", gente, setGente)}
      <p class="gdr-piano">
        Il conflitto diventa un evento con un orologio di 6 passi: a ogni passo la situazione si aggrava.
      </p>
      <button type="submit" class="mod-cta" disabled={!mondo.trim() || via}>
        Crea il mondo
      </button>
    </form>
  );
}
