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
      <h1>Cominciamo</h1>
      {riga("gdr-mondo", "Come si chiama il tuo mondo?", "Anche provvisorio: si cambia quando vuoi", mondo, setMondo)}
      {riga(
        "gdr-premessa",
        "In una frase, che mondo è?",
        "Un arcipelago dove i fari si spengono",
        premessa,
        setPremessa,
      )}
      <label htmlFor="gdr-gioco">
        <b>A che gioco giocate?</b>
        <select id="gdr-gioco" class="dropdown" value={gioco} onChange={(e) => setGioco(e.currentTarget.value)}>
          <option value="">Nessuno, o lo decido dopo</option>
          {p.config.moduli.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nome}
            </option>
          ))}
        </select>
      </label>
      <h2>Il primo pezzo di mondo</h2>
      <p class="gdr-piano">Quello che lasci vuoto lo scrivi dopo.</p>
      {riga("gdr-luogo", "Un luogo dove succede qualcosa", "Un porto, una stazione, un bosco", luogo, setLuogo)}
      {riga("gdr-chi", "Qualcuno che vive lì", "Solo il nome", chi, setChi)}
      {riga("gdr-guaio", "Che cosa sta per andare storto?", "In poche parole", guaio, setGuaio)}
      <button type="submit" class="mod-cta" disabled={!mondo.trim() || via}>
        Crea il mondo
      </button>
    </form>
  );
}
