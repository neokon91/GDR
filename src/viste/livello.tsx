import { numero } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";

/** Il livello si scrive una volta per tutti. Se il gioco non ha livelli, non c'è. */
export function Livello({
  p,
  chi,
  solo = false,
}: {
  p: Nucleo;
  chi: Nota[];
  /** Senza dire chi ha che livello. */ solo?: boolean;
}) {
  if (!chi.length || !p.config.modulo?.campi.personaggio?.some((c) => c.chiave === "livello")) return null;
  const livelli = chi.map((n) => numero(p.qui.numeri(n).livello)),
    scritti = livelli.filter((x) => x !== undefined),
    uguali = new Set(scritti).size < 2;
  const scrivi = (dai: (ora: number | undefined) => number | undefined) =>
    void p.annulla.insieme(async () => {
      for (const [i, n] of chi.entries()) {
        const v = dai(livelli[i]);
        if (v !== undefined && v !== livelli[i]) await p.agganci.aMano(n, "livello", v);
      }
    });
  if (uguali)
    return (
      <label class="gdr-riga gdr-livello">
        {solo ? "Il loro livello" : chi.length > 1 ? "Livello di tutti" : "Livello"}
        <input
          type="number"
          min={1}
          max={20}
          // Finché manca a qualcuno il campo resta vuoto: riscriverlo lo dà anche a lui.
          defaultValue={scritti.length === chi.length ? scritti[0] : ""}
          key={livelli.join()}
          onChange={(e) => {
            const v = numero(e.currentTarget.value);
            if (v && v >= 1 && v <= 20) scrivi(() => Math.floor(v));
          }}
        />
      </label>
    );
  return (
    <div class="gdr-riga gdr-livello">
      <span class="gdr-piano">Livelli: {chi.map((n, i) => `${n.nome} ${livelli[i] ?? "senza"}`).join(", ")}</span>
      <button class="gdr-piccolo" onClick={() => scrivi((ora) => ora && Math.min(20, ora + 1))}>
        Tutti salgono di uno
      </button>
    </div>
  );
}
