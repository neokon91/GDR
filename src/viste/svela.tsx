import type Nucleo from "../main";

/** La nota è dei giocatori solo se lo dici tu; anche allora esce solo la parte scritta per loro. */
export function Svela({ p, path, senzaTesto }: { p: Nucleo; path: string; senzaTesto?: boolean }) {
  const nota = p.indice.nota(path);
  if (!nota) return null;
  const svelata = nota.fm.svelata === true;
  return (
    <div class="gdr-riga gdr-svela">
      <label>
        <input
          type="checkbox"
          checked={svelata}
          onChange={(e) => {
            const si = e.currentTarget.checked;
            void p.note.cambiaFm(nota.file, (fm) => {
              if (si) fm.svelata = true;
              else delete fm.svelata;
            });
          }}
        />{" "}
        Pubblica nel sito dei giocatori
      </label>
      {svelata && !senzaTesto && !p.sito.haSezione(nota.file) && (
        <button class="gdr-piccolo" onClick={() => void p.sito.scriviSezione(nota.file)}>
          Aggiungi il testo per i giocatori
        </button>
      )}
      {svelata && !senzaTesto && (
        <small class="gdr-piano">
          I giocatori vedono la scheda senza i campi riservati
          {p.sito.haSezione(nota.file) ? " e il paragrafo «Per i giocatori»." : ". Il testo della nota resta tuo."}
        </small>
      )}
    </div>
  );
}
