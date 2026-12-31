/** @file Scelta dell'aumento di caratteristica o del talento. */
import { intuito } from "../cuore/catalogo";
import type { Creazione } from "../cuore/creazione";
import { type Aumento } from "../cuore/progressione";
import type Nucleo from "../main";

const maiuscola = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
type Props = { p: Nucleo; c: Creazione; livello: number; dono: boolean; valore: Aumento; cambia: (a: Aumento) => void };
type Modo = "due" | "uno" | "talento";

/** Quello che si sceglie a certi livelli: +2 a una caratteristica, +1 a due, oppure un talento. */
export function SceltaAumento({ p, c, livello, dono, valore, cambia }: Props) {
  // Un posto vuoto dice quante se ne scelgono, anche prima di averle scelte.
  const modo: Modo = dono || valore.talento ? "talento" : valore.dove.length === 2 ? "uno" : "due",
    dove = modo === "uno" ? valore.dove : [valore.dove[0] ?? ""],
    id = `gdr-talenti-${livello}`;
  const talenti = p.contenuti
    .voci()
    .filter((v) => v.genere === "Talenti" && (!dono || /epico/i.test(v.riga)))
    .map((v) => v.nome);
  const metti = (i: number, k: string) =>
    cambia({ talento: "", dove: dove.map((x, j) => (j === i ? k : x === k ? "" : x)) });
  return (
    <div class="gdr-riga gdr-aumento" role="group" aria-label={`Scelta del ${livello}º livello`}>
      <b>{livello}º livello</b>
      {!dono && (
        <select
          class="dropdown"
          aria-label={`${livello}º livello: che cosa aumenta`}
          value={modo}
          onChange={(e) => {
            const m = e.currentTarget.value as Modo;
            cambia(m === "talento" ? { dove: [], talento: " " } : { dove: m === "uno" ? ["", ""] : [], talento: "" });
          }}
        >
          <option value="due">+2 a una caratteristica</option>
          <option value="uno">+1 a due caratteristiche</option>
          <option value="talento">un talento</option>
        </select>
      )}
      {modo === "talento" ? (
        <>
          <input
            type="text"
            list={id}
            aria-label={`${livello}º livello: ${dono ? "dono epico" : "talento"}`}
            placeholder={dono ? "Dono epico o talento" : "Nome del talento"}
            value={valore.talento.trimStart()}
            onInput={(e) => cambia({ dove: [], talento: e.currentTarget.value || " " })}
            onChange={(e) => {
              const intero = intuito(talenti, e.currentTarget.value);
              if (intero !== valore.talento) cambia({ dove: [], talento: intero || " " });
            }}
          />
          <datalist id={id}>
            {talenti.map((x) => (
              <option key={x} value={x} />
            ))}
          </datalist>
        </>
      ) : (
        dove.map((k, i) => (
          <select
            key={i}
            class="dropdown"
            aria-label={`${livello}º livello: caratteristica${modo === "uno" ? ` ${i + 1}` : ""}`}
            value={k}
            onChange={(e) => metti(i, e.currentTarget.value)}
          >
            <option value="">scegli…</option>
            {c.caratteristiche.map((x) => (
              <option key={x} value={x}>
                {maiuscola(x)}
              </option>
            ))}
          </select>
        ))
      )}
    </div>
  );
}
/** Senza i posti lasciati vuoti. */
export const pulito = (a: Aumento): Aumento => ({ talento: a.talento.trim(), dove: a.dove.filter(Boolean) });
/** Se la scelta è intera: due caratteristiche quando se ne chiedono due. */
export const intero = (a: Aumento | undefined): boolean =>
  !!a && (!!a.talento.trim() || (a.dove.length > 0 && a.dove.every(Boolean)));
