/** @file Controlli di pubblicazione di una nota. */
import type Nucleo from "../main";

/** La nota è dei giocatori solo se lo dici tu; anche allora esce solo la parte scritta per loro. */
export function Svela({ p, path, senzaTesto }: { p: Nucleo; path: string; senzaTesto?: boolean }) {
  const nota = p.indice.nota(path);
  if (!nota) return null;
  const piu = p.campagne.tutte().length > 1 ? p.campagne.attiva() : null;
  const svelata = nota.fm.svelata === true;
  return (
    <div class="gdr-riga gdr-svela">
      <label>
        <input
          type="checkbox"
          class="gdr-levetta"
          checked={svelata}
          onChange={(e) => {
            void p.campagne.segna(nota, "svelata", e.currentTarget.checked);
          }}
        />{" "}
        {p.senzaTavolo ? "Pubblica nel sito" : "Pubblica nel sito dei giocatori"}
        {piu && ` di «${piu.nome}»`}
      </label>
      {svelata && (p.platea.mappa(nota) || p.esagoni.ha(nota)) && (
        <label title="La mappa è visibile per intero, compresi i nomi riportati. Per le mappe a esagoni sono visibili solo quelli esplorati.">
          <input
            type="checkbox"
            class="gdr-levetta"
            checked={nota.fm.mappa_svelata === true}
            onChange={(e) => void p.campagne.segna(nota, "mappa_svelata", e.currentTarget.checked)}
          />{" "}
          Anche la mappa
        </label>
      )}
      {svelata && !senzaTesto && !p.sito.haSezione(nota.file) && (
        <button class="gdr-piccolo" onClick={() => void p.sito.scriviSezione(nota.file)}>
          Aggiungi il testo per i giocatori
        </button>
      )}
      {svelata && !senzaTesto && (
        <small class="gdr-piano">
          I giocatori vedono la scheda senza i campi riservati
          {p.sito.haSezione(nota.file)
            ? " e il paragrafo «Per i giocatori»."
            : ". Il testo della nota resta riservato."}
        </small>
      )}
    </div>
  );
}
