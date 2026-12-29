// RIMASTO IN SOSPESO: quello che le sessioni precedenti hanno lasciato aperto, da riprendere con un clic o da lasciar perdere.
import { useEffect, useState } from "preact/hooks";
import { aggiungi } from "../cuore/blocchi";
import type { Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Guadagni } from "../servizi/chiusure";
import type { Nota } from "../servizi/indice";
import type { InSospeso as Resto } from "../servizi/sessioni";
import { daAssegnare, Spartisci } from "./bottino";
import { ConLink, Icona, LinkNota, Sezione, useMondo } from "./comuni";

/** Quante se ne vedono senza chiedere le altre. */
const SUBITO = 6;

export function InSospeso({ p, nota, dati }: { p: Nucleo; nota: Nota; dati: Dati }) {
  const giro = useMondo(p),
    [resto, setResto] = useState<{ voci: Resto[]; guadagni: Guadagni | null } | null>(null),
    [tutte, setTutte] = useState(false),
    path = nota.file.path;
  useEffect(() => {
    let vivo = true;
    void p.sessioni.sospesi(nota, dati).then((x) => vivo && setResto(x));
    return () => {
      vivo = false;
    };
  }, [path, dati, giro]);
  if (!resto) return null;
  const relazione = p.config.modello.relazioni.find((r) => r.id === "in_gioco");
  const lascia = (...tt: string[]) =>
    p.note.cambiaBlocco(path, "sessione", (d) => {
      for (const t of tt) aggiungi(d, "lasciati", t);
    });
  const riprendi = async (x: Resto) => {
    if (x.nota) {
      if (relazione) await p.legami.lega(nota, x.nota, { relazione, inversa: false });
    } else
      await p.note.cambiaBlocco(path, "sessione", (d) =>
        x.scena
          ? aggiungi(d, "scene", { testo: x.testo, fatta: false })
          : aggiungi(d, "segreti", { testo: x.testo, svelato: false }),
      );
  };
  const voci = tutte ? resto.voci : resto.voci.slice(0, SUBITO),
    altre = resto.voci.length - voci.length,
    premi = (resto.guadagni?.oggetti ?? []).filter((x) => daAssegnare(p, x.nota, x.scritto) > 0);
  if (!voci.length && !premi.length) return null;
  return (
    <Sezione p={p} titolo="Rimasto in sospeso">
      {voci.map((x) => (
        <div key={x.che + x.testo} class="gdr-proposta">
          <div>
            {x.nota ? (
              <LinkNota p={p} nota={x.nota} da={path} />
            ) : (
              <ConLink p={p} testo={x.testo} da={x.da.file.path} />
            )}{" "}
            <small>
              {x.che}
              {!x.ultima && `, ${x.da.nome}`}
            </small>
          </div>
          <span class="gdr-comandi">
            <button class="gdr-lieve gdr-piccolo" onClick={() => void p.annulla.insieme(() => riprendi(x))}>
              <Icona nome="plus" /> Riprendi
            </button>
            <button
              class="gdr-x clickable-icon"
              aria-label={`Lascia perdere: ${x.testo}`}
              onClick={() => void lascia(x.testo)}
            >
              <Icona nome="x" />
            </button>
          </span>
        </div>
      ))}
      {voci.length > 1 && (
        <div class="gdr-riga">
          {altre > 0 && (
            <button class="gdr-lieve gdr-piccolo" onClick={() => setTutte(true)}>
              <Icona nome="chevron-down" /> {altre === 1 ? "Un'altra voce" : `Altre ${altre} voci`}
            </button>
          )}
          {!altre && (
            <button
              class="gdr-lieve gdr-piccolo"
              onClick={() =>
                void p.annulla.insieme(async () => {
                  for (const x of voci) await riprendi(x);
                })
              }
            >
              <Icona nome="list-plus" /> Riprendi tutto
            </button>
          )}
          <button class="gdr-lieve gdr-piccolo" onClick={() => void lascia(...resto.voci.map((x) => x.testo))}>
            <Icona nome="list-x" /> Lascia perdere tutto
          </button>
        </div>
      )}
      {premi.length > 0 && <p class="gdr-piano">Ricompense non assegnate</p>}
      {premi.map((x) => (
        <Spartisci key={x.nota.file.path} p={p} da={x.nota} scritto={x.scritto} motivo="ricompensa" resta />
      ))}
    </Sezione>
  );
}
