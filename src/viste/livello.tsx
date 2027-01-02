/** @file Segnalazione dei passaggi di livello disponibili. */
import { puoSalire } from "../cuore/livelli";
import { numero } from "../cuore/valori";
import { salgono as sali } from "../finestre/livello";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Icona } from "./comuni";

/** Personaggi con esperienza sufficiente per il livello successivo. */
export function PossonoSalire({ p, chi }: { p: Nucleo; chi: Nota[] }) {
  const regole = p.config.modulo?.regole;
  const salgono = chi.flatMap((n) => {
    const a = regole ? puoSalire(regole, p.qui.numeri(n)) : 0;
    return a ? [{ n, a }] : [];
  });
  if (!salgono.length) return null;
  const per = new Map<number, string[]>();
  for (const { n, a } of salgono) per.set(a, [...(per.get(a) ?? []), n.nome]);
  return (
    <div class="gdr-riga gdr-livello">
      <span>
        <Icona nome="chevrons-up" />{" "}
        {[...per].map(([a, nomi]) => `Livello ${a} disponibile per ${nomi.join(", ")}`).join(". ")}.
      </span>
      <button class="gdr-piccolo" onClick={() => void sali(p, salgono)}>
        {salgono.length > 1 ? "Salgono" : "Sale"}
      </button>
    </div>
  );
}
/** Livello del gruppo; omesso se il gioco non prevede livelli. */
export function Livello({
  p,
  chi,
  solo = false,
}: {
  p: Nucleo;
  chi: Nota[];
  /** Omette i dettagli dei singoli personaggi. */ solo?: boolean;
}) {
  if (!chi.length || !p.config.modulo?.campi.personaggio?.some((c) => c.chiave === "livello")) return null;
  const livelli = chi.map((n) => numero(p.qui.numeri(n).livello)),
    scritti = livelli.filter((x) => x !== undefined),
    uguali = new Set(scritti).size < 2;
  const scrivi = (dai: (ora: number | undefined) => number | undefined) => {
    const cambiano = chi.flatMap((n, i) => {
        const a = dai(livelli[i]);
        return a !== undefined && a !== livelli[i] ? [{ n, a, sale: a > (livelli[i] ?? 99) }] : [];
      }),
      altri = cambiano.filter((x) => !x.sale);
    // L'aumento avvia la procedura guidata; negli altri casi viene aggiornato solo il numero.
    void p.annulla
      .insieme(async () => {
        for (const { n, a } of altri) await p.agganci.aMano(n, "livello", a);
      })
      .then(() =>
        sali(
          p,
          cambiano.filter((x) => x.sale),
        ),
      );
  };
  const sale = !solo && <PossonoSalire p={p} chi={chi} />;
  if (uguali)
    return (
      <>
        <label class="gdr-riga gdr-livello">
          {solo ? "Il loro livello" : chi.length > 1 ? "Livello di tutti" : "Livello"}
          <input
            type="number"
            min={1}
            max={20}
            // Il campo resta vuoto finché il livello non è indicato per tutti; reinserendolo è applicato anche ai
            // mancanti.
            defaultValue={scritti.length === chi.length ? scritti[0] : ""}
            key={livelli.join()}
            onChange={(e) => {
              const v = numero(e.currentTarget.value);
              if (v && v >= 1 && v <= 20) scrivi(() => Math.floor(v));
            }}
          />
        </label>
        {sale}
      </>
    );
  return (
    <>
      <div class="gdr-riga gdr-livello">
        <span class="gdr-piano">Livelli: {chi.map((n, i) => `${n.nome} ${livelli[i] ?? "senza"}`).join(", ")}</span>
        <button class="gdr-piccolo" onClick={() => scrivi((ora) => ora && Math.min(20, ora + 1))}>
          Tutti +1 livello
        </button>
      </div>
      {sale}
    </>
  );
}
