// RIMASTO IN SOSPESO: quello che la sessione di prima ha lasciato aperto, da riprendere con un clic o da lasciar perdere.
import { useEffect, useState } from "preact/hooks";
import { aggiungi } from "../cuore/blocchi";
import { inSospeso } from "../cuore/sessione";
import type { Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Guadagni } from "../servizi/chiusure";
import type { Nota } from "../servizi/indice";
import { daAssegnare, Spartisci } from "./bottino";
import { ConLink, Icona, LinkNota, Sezione } from "./comuni";
import { useBlocco } from "./sessione";

export function InSospeso({ p, nota, dati }: { p: Nucleo; nota: Nota; dati: Dati }) {
  const prima = p.sessioni.precedente(nota);
  return prima && <Elenco key={prima.file.path} p={p} nota={nota} dati={dati} prima={prima} />;
}
function Elenco({ p, nota, dati, prima }: { p: Nucleo; nota: Nota; dati: Dati; prima: Nota }) {
  const suoi = useBlocco(p, prima.file.path, "sessione"),
    [guadagni, setGuadagni] = useState<Guadagni | null>(null),
    path = nota.file.path,
    da = prima.file.path;
  useEffect(() => {
    let vivo = true;
    if (suoi) void p.chiusure.guadagni(prima, suoi).then((g) => vivo && setGuadagni(g));
    return () => {
      vivo = false;
    };
  }, [suoi]);
  if (!suoi) return null;
  const relazione = p.config.modello.relazioni.find((r) => r.id === "in_gioco"),
    qui = p.qui.verso(nota, "in_gioco"),
    resta = inSospeso(suoi, dati);
  const scrivi = (chiave: "scene" | "segreti" | "lasciati", t: string) =>
    p.note.cambiaBlocco(path, "sessione", (d) =>
      aggiungi(
        d,
        chiave,
        chiave === "scene" ? { testo: t, fatta: false } : chiave === "segreti" ? { testo: t, svelato: false } : t,
      ),
    );
  const voci = [
    ...resta.scene.map((t) => ({ t, che: "scena non giocata", prendi: () => scrivi("scene", t), nota: null })),
    ...resta.segreti.map((t) => ({ t, che: "non scoperto", prendi: () => scrivi("segreti", t), nota: null })),
    ...p.qui
      .verso(prima, "in_gioco")
      .filter((n) => ["indizio", "segreto"].includes(n.tipo) && n.fm.svelato !== true && !qui.includes(n))
      .filter((n) => !resta.lasciati.includes(n.nome))
      .map((n) => ({
        t: n.nome,
        che: n.tipo === "indizio" ? "indizio non trovato" : "segreto non scoperto",
        prendi: async () => relazione && p.legami.lega(nota, n, { relazione, inversa: false }),
        nota: n,
      })),
  ];
  const premi = (guadagni?.oggetti ?? []).filter((x) => daAssegnare(p, x.nota, x.scritto) > 0);
  if (!voci.length && !premi.length) return null;
  return (
    <Sezione p={p} titolo="Rimasto in sospeso">
      {voci.map((x) => (
        <div key={x.che + x.t} class="gdr-proposta">
          <div>
            {x.nota ? <LinkNota p={p} nota={x.nota} da={path} /> : <ConLink p={p} testo={x.t} da={da} />}{" "}
            <small>{x.che}</small>
          </div>
          <span class="gdr-comandi">
            <button
              class="gdr-lieve gdr-piccolo"
              onClick={() => void p.annulla.insieme(async () => void (await x.prendi()))}
            >
              <Icona nome="plus" /> Riprendi
            </button>
            <button
              class="gdr-x clickable-icon"
              aria-label={`Lascia perdere: ${x.t}`}
              onClick={() => void scrivi("lasciati", x.t)}
            >
              <Icona nome="x" />
            </button>
          </span>
        </div>
      ))}
      {voci.length > 1 && (
        <button
          class="gdr-lieve gdr-piccolo gdr-inizio"
          onClick={() =>
            void p.annulla.insieme(async () => {
              for (const x of voci) await x.prendi();
            })
          }
        >
          <Icona nome="list-plus" /> Riprendi tutto
        </button>
      )}
      {premi.length > 0 && <p class="gdr-piano">Ricompense non assegnate</p>}
      {premi.map((x) => (
        <Spartisci key={x.nota.file.path} p={p} da={x.nota} scritto={x.scritto} motivo="ricompensa" resta />
      ))}
    </Sezione>
  );
}
