// IL PERCORSO: la storia di un giocante, sessione per sessione. Si scrive da sé; chi conduce può aggiungere un ricordo.
import { useEffect, useState } from "preact/hooks";
import { capisci, crescita } from "../cuore/percorso";
import type { Tipo } from "../cuore/modello";
import { lista, testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import type { Percorso as Dati, Tappa } from "../servizi/percorsi";
import { Aggiungi, ConLink, Icona, LinkNota, useMondo } from "./comuni";
import { Righe } from "./righe";

const PRIME = 3;
const ICONE = { livello: "chevrons-up", stato: "heart-pulse", oggetto: "gem", legame: "link" } as const;

function Cambio({ p, testo: t, da }: { p: Nucleo; testo: string; da: string }) {
  const c = capisci(t);
  return (
    <li>
      <Icona nome={c ? ICONE[c.che] : "bookmark"} />{" "}
      <ConLink p={p} testo={t.charAt(0).toUpperCase() + t.slice(1)} da={da} />
    </li>
  );
}
function Una({ p, nota, t }: { p: Nucleo; nota: Nota; t: Tappa }) {
  const { sessione, presente, cambi, righe } = t;
  return (
    <li>
      <div class="gdr-riga">
        {sessione ? <LinkNota p={p} nota={sessione} da={nota.file.path} /> : <b>Prima delle sessioni</b>}
        {sessione && testo(sessione.fm.oggi) && <small>{testo(sessione.fm.oggi)}</small>}
        {presente === false && <small>assente</small>}
      </div>
      {cambi.length > 0 && (
        <ul class="gdr-cambi">
          {cambi.map((x) => (
            <Cambio key={x} p={p} testo={x} da={nota.file.path} />
          ))}
        </ul>
      )}
      {righe.length > 0 && (
        <ul>
          {righe.map((x) => (
            <li key={x}>
              <ConLink p={p} testo={x} da={sessione!.file.path} />
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

export function Percorso({ p, nota, tipo }: { p: Nucleo; nota: Nota; tipo: Tipo }) {
  const giro = useMondo(p),
    [x, setX] = useState<Dati | null>(null),
    [tutte, setTutte] = useState(false);
  useEffect(() => {
    let vivo = true;
    void p.percorsi.di(nota).then((d) => vivo && setX(d));
    return () => {
      vivo = false;
    };
  }, [nota.file.path, giro]);
  // Finché non si gioca non c'è una storia da raccontare.
  if (nota.fm.genere !== "giocante" || !x || !p.indice.ultimaSessione()) return null;
  const righe = lista(nota.fm.storico).map(testo),
    cresce = crescita(righe),
    campo = tipo.campi.find((c) => c.chiave === "storico"),
    detti = [
      x.segnate > 0 && `Presente a ${x.presenze} ${x.segnate === 1 ? "sessione" : "sessioni"} su ${x.segnate}`,
      cresce && `${x.segnate > 0 ? "dal" : "Dal"} ${cresce.da}º al ${cresce.a}º livello`,
    ].filter(Boolean);
  const viste = tutte ? x.tappe : x.tappe.slice(0, PRIME);
  return (
    <section class="gdr-ricordi gdr-percorso">
      <h3>Percorso</h3>
      {detti.length > 0 && <p class="gdr-piano">{detti.join(", ")}</p>}
      {viste.length > 0 && (
        <ol>
          {viste.map((t) => (
            <Una key={t.sessione?.file.path ?? ""} p={p} nota={nota} t={t} />
          ))}
        </ol>
      )}
      {x.tappe.length > PRIME && (
        <button class="gdr-lieve gdr-piccolo gdr-inizio" onClick={() => setTutte(!tutte)}>
          {tutte ? "Mostra le più recenti" : `Mostra tutte (${x.tappe.length})`}
        </button>
      )}
      <Aggiungi
        p={p}
        id={`${nota.file.path}percorso`}
        etichetta="Un momento da ricordare"
        fatto={(t) => void p.percorsi.annota(nota, t)}
      />
      {campo && righe.length > 0 && (
        <details>
          <summary>Correggi il percorso</summary>
          <Righe p={p} nota={nota} campo={campo} aggiungi={false} />
        </details>
      )}
    </section>
  );
}
