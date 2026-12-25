import { conSegno, modificatore, ricava, righeGiocante } from "../cuore/giocante";
import type { Campo, Modulo } from "../cuore/modello";
import { numero, testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { CampoNota } from "./campo";
import { Icona } from "./comuni";

type Props = {
  p: Nucleo;
  nota: Nota;
  m: Modulo;
  campi: Campo[];
  dati: Dati;
  scrivi: (chiave: string, v: unknown) => void;
};

/** La scheda di chi gioca, in tre righe: chi è, le caratteristiche, come sta. Il resto è nello statblock. */
export function Giocante({ p, m, campi, dati, scrivi }: Props) {
  const righe = righeGiocante(m.regole).map((r) =>
    r.flatMap((x) => {
      const c = campi.find((c) => c.chiave === x.chiave);
      return c ? [{ ...x, c }] : [];
    }),
  );
  if (!righe.length) return null;
  const mancano = ricava(m.regole, dati),
    detti = Object.entries(mancano).flatMap(([k, v]) => {
      const c = campi.find((c) => c.chiave === k);
      // Sono gli stessi dei massimi: a dirli due volte si allunga il pulsante.
      if (!c || (k === "pf" && "pf_max" in mancano)) return [];
      const quanto = k === "iniziativa" || k === "bc" ? conSegno(v as number) : testo(v);
      return [`${/^\p{Lu}{2}/u.test(c.etichetta) ? c.etichetta : c.etichetta.toLowerCase()} ${quanto}`];
    });
  const pf = numero(dati.pf),
    max = numero(dati.pf_max);
  return (
    <div class="gdr-giocante">
      {righe.map((riga, i) => (
        <dl key={i} class={riga.some((x) => x.mod) ? "gdr-caratteristiche" : ""}>
          {riga.map(({ chiave, sigla, mod, c }) => {
            const n = mod ? modificatore(dati[chiave]) : undefined;
            return (
              <div key={chiave}>
                <dt>{sigla || c.etichetta}</dt>
                <dd>
                  <CampoNota p={p} campo={c} valore={dati[chiave]} scrivi={(v) => scrivi(chiave, v)} />
                  {mod && <small>{n === undefined ? "—" : conSegno(n)}</small>}
                </dd>
              </div>
            );
          })}
        </dl>
      ))}
      <div class="gdr-riga">
        {detti.length > 0 && (
          <button
            class="gdr-piccolo"
            title="Scrive solo quello che manca. Poi si cambia a mano."
            onClick={() =>
              void p.annulla.insieme(async () => {
                for (const [k, v] of Object.entries(mancano)) await scrivi(k, v);
              })
            }
          >
            <Icona nome="wand-sparkles" /> Calcola {detti.join(", ")}
          </button>
        )}
        {pf !== undefined && max !== undefined && pf < max && (
          <button class="gdr-piccolo" onClick={() => scrivi("pf", max)}>
            <Icona nome="bed" /> Riposo: PF a {max}
          </button>
        )}
      </div>
    </div>
  );
}
