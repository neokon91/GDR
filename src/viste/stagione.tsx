// UNA STAGIONE PASSA: com'è andata nei posti e nelle casate, e chi i giocanti hanno trascurato. Ogni riga si accetta o si lascia.
import { useState } from "preact/hooks";
import { gradino, leggiRighe } from "../cuore/meccaniche";
import { annata, inFamiglia } from "../cuore/stagione";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Icona, LinkNota } from "./comuni";
import { Righe } from "./righe";

const QUANTI = 6;
const d6 = () => 1 + Math.floor(Math.random() * 6);
type Notizia = { nota: Nota; detto: string; verso: -1 | 0 | 1; perche: string };

/** Che cosa pesa su un posto: una calamità in corso, un pericolo attivo, una guerra. */
function guai(p: Nucleo, n: Nota): Nota[] {
  const vicine = [
    ...p.qui.verso(n, "coinvolge", true),
    ...p.qui.verso(n, "si_trova_in", true),
    ...p.qui.verso(n, "colpisce", true),
  ];
  return [...new Set(vicine)].filter(
    (x) =>
      (x.tipo === "evento" && ["calamità", "conflitto"].includes(testo(x.fm.genere)) && x.fm.stato === "in corso") ||
      (x.tipo === "pericolo" && x.fm.stato === "attivo"),
  );
}
export function notizie(p: Nucleo): Notizia[] {
  const vicini = new Set([...p.qui.giro(), ...p.qui.intorno("luogo", "fazione")]);
  const prima = (nn: Nota[]) => [...nn].sort((a, b) => Number(vicini.has(b)) - Number(vicini.has(a))).slice(0, QUANTI);
  const posti = prima(p.indice.diTipo("luogo").filter((n) => n.fm.genere === "insediamento")).map((nota): Notizia => {
    const g = guai(p, nota);
    return { nota, ...annata(d6() + d6() - 2 * g.length), perche: g.map((x) => x.nome).join(", ") };
  });
  const casate = prima(
    p.indice
      .diTipo("fazione")
      .filter((n) => ["famiglia", "regno"].includes(testo(n.fm.genere)) && n.fm.stato !== "sciolta"),
  ).map((nota): Notizia => ({ nota, detto: inFamiglia(d6()), verso: 0, perche: "" }));
  return [...posti, ...casate];
}

/** Le persone care a chi gioca: calano se si trascurano, crescono se si va a trovarle. */
export function Affetti({ p, path }: { p: Nucleo; path: string }) {
  const campo = p.config.tipo("personaggio")?.campi.find((c) => c.chiave === "affetti"),
    chi = p.indice.gruppo().filter((n) => leggiRighe(n.fm.affetti).length);
  if (!campo || !chi.length) return null;
  return (
    <section class="gdr-sezione">
      <h2 class="gdr-titolo">Affetti</h2>
      <p class="gdr-piano">
        Un passo in meno a chi hanno trascurato, uno in più a chi hanno cercato. A zero, il legame si spezza.
      </p>
      {chi.map((n) => (
        <div key={n.file.path} class="gdr-fila">
          <LinkNota p={p} nota={n} da={path} />
          <Righe p={p} nota={n} campo={campo} aggiungi={false} />
        </div>
      ))}
    </section>
  );
}

export function Stagione({ p, chiudi }: { p: Nucleo; chiudi: () => void }) {
  const [tutte] = useState(() => notizie(p)),
    [fatte, setFatte] = useState<number[]>([]);
  const s = p.indice.ultimaSessione();
  const accetta = async (x: Notizia, i: number, evento: boolean) => {
    setFatte((f) => [...f, i]);
    if (x.verso) {
      const c = p.config.tipo("luogo")?.campi.find((c) => c.chiave === "ricchezza");
      if (c)
        await p.note.cambiaFm(x.nota.file, (fm) => {
          fm.ricchezza = gradino(
            c.opzioni.map((o) => o.valore),
            testo(fm.ricchezza),
            x.verso as 1 | -1,
          );
        });
    }
    if (evento) {
      const f = await p.note.crea("evento", `${x.nota.nome}, ${p.dati.oggi || "una stagione dopo"}`, {
        genere: "fatto",
        in_breve: x.detto,
        quando: p.dati.oggi,
        ...(x.nota.tipo === "luogo"
          ? { si_trova_in: [p.note.link(x.nota.file, "")] }
          : { coinvolge: [p.note.link(x.nota.file, "")] }),
      });
      if (f) await p.note.apri(f);
    } else if (s) await p.sessioni.annota(s, `[[${x.nota.nome}]]: ${x.detto}.`);
  };
  return (
    <div class="gdr gdr-tempo">
      <p>
        È il <b>{p.dati.oggi}</b>. Nel frattempo:
      </p>
      {!tutte.length && <p class="gdr-piano">Nessun insediamento e nessuna casata: niente notizie da lontano.</p>}
      {tutte.map((x, i) => (
        <div key={x.nota.file.path} class="gdr-proposta">
          <div>
            <LinkNota p={p} nota={x.nota} /> {x.perche && <small>pesa: {x.perche}</small>}
            <p>
              {x.detto.charAt(0).toUpperCase() + x.detto.slice(1)}.
              {x.verso !== 0 && ` La ricchezza ${x.verso > 0 ? "sale" : "cala"} di un gradino.`}
            </p>
          </div>
          {fatte.includes(i) ? (
            <Icona nome="check" />
          ) : (
            <span class="gdr-riga">
              <button class="gdr-piccolo" onClick={() => void accetta(x, i, false)}>
                È andata così
              </button>
              <button class="gdr-lieve gdr-piccolo" onClick={() => (chiudi(), void accetta(x, i, true))}>
                Fanne un evento
              </button>
            </span>
          )}
        </div>
      ))}
      <Affetti p={p} path="" />
      <button class="mod-cta" onClick={chiudi}>
        Fatto
      </button>
    </div>
  );
}
