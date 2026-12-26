// Quello che si conta mentre si gioca: le prove lunghe e il tempo vero.
import { useEffect, useState } from "preact/hooks";
import { aggiungi } from "../cuore/blocchi";
import { leggiRovescia, quantoResta, scriviResta } from "../cuore/conto-alla-rovescia";
import { comeFinisce, nuovaProva, proveLunghe, raccontaProva, type ProvaLunga } from "../cuore/prove";
import type { Dati } from "../cuore/valori";
import type Nucleo from "../main";
import { Aggiungi, Icona, Sezione } from "./comuni";

export function ProveLunghe({ p, path, dati }: { p: Nucleo; path: string; dati: Dati }) {
  const tutte = proveLunghe(dati.prove),
    [apri, setApri] = useState(false);
  if (!tutte.length && !apri)
    return (
      <button class="gdr-lieve gdr-piccolo gdr-inizio" onClick={() => setApri(true)}>
        <Icona nome="footprints" /> Prova lunga: inseguimento, rituale, fuga
      </button>
    );
  return (
    <Sezione titolo="Prove lunghe">
      {tutte.map((x) => (
        <UnaProva key={x.i} p={p} path={path} x={x} />
      ))}
      <Aggiungi
        p={p}
        id={path + "prove"}
        etichetta="Es. Fuga sui tetti 4/2"
        fatto={(t) => void p.note.cambiaBlocco(path, "sessione", (d) => aggiungi(d, "prove", nuovaProva(t)))}
      />
      {!tutte.length && (
        <small class="gdr-piano">
          4/2 vuol dire quattro successi prima di due fallimenti. Senza numeri sono tre e tre.
        </small>
      )}
    </Sezione>
  );
}
function UnaProva({ p, path, x }: { p: Nucleo; path: string; x: ProvaLunga }) {
  const fine = comeFinisce(x);
  const metti = (k: "si" | "no", n: number) =>
    void p.note.cambiaBlocco(path, "sessione", (d) => d.setIn(["prove", x.i, k], n));
  const togli = (racconta: boolean) =>
    void p.note.cambiaBlocco(path, "sessione", (d) => {
      d.deleteIn(["prove", x.i]);
      if (racconta) aggiungi(d, "scene", { testo: raccontaProva(x), fatta: true });
    });
  const fila = (k: "si" | "no", nome: string, quanti: number, su: number) => (
    <div class="gdr-riga">
      <span class="gdr-traccia-nome">
        {nome} <small class="gdr-piano">{`${quanti}/${su}`}</small>
      </span>
      <button
        class="gdr-x clickable-icon"
        aria-label={`${x.nome}, ${nome.toLowerCase()}: meno`}
        disabled={!quanti}
        onClick={() => metti(k, quanti - 1)}
      >
        <Icona nome="minus" />
      </button>
      <span class={`gdr-tacche gdr-${k}`} role="img" aria-label={`${quanti} su ${su}`}>
        {Array.from({ length: su }, (_, i) => (
          <i key={i} class={i < quanti ? "gdr-piena" : ""} />
        ))}
      </span>
      <button
        class="gdr-x clickable-icon"
        aria-label={`${x.nome}, ${nome.toLowerCase()}: più`}
        disabled={quanti >= su || fine !== null}
        onClick={() => metti(k, quanti + 1)}
      >
        <Icona nome="plus" />
      </button>
    </div>
  );
  return (
    <div class="gdr-traccia gdr-prova">
      <div class="gdr-testa">
        <b>{x.nome}</b>
        <button class="gdr-x clickable-icon" aria-label={`Togli ${x.nome}`} onClick={() => togli(false)}>
          <Icona nome="x" />
        </button>
      </div>
      {fila("si", "Successi", x.si, x.servono)}
      {fila("no", "Fallimenti", x.no, x.concessi)}
      {fine !== null && (
        <div class="gdr-riga">
          <b>{fine ? "Riuscita." : "Fallita."}</b>
          <button class="gdr-piccolo" onClick={() => togli(true)}>
            Metti nel riassunto
          </button>
        </div>
      )}
    </div>
  );
}

/** Torce, rituali, porte che si chiudono: minuti veri, non di gioco. */
export function TempoVero({ p }: { p: Nucleo }) {
  const tutti = p.tempoReale.tutti(),
    vanno = tutti.some((r) => r.fino !== null),
    [apri, setApri] = useState(false),
    [sbagliato, setSbagliato] = useState(false),
    [ora, setOra] = useState(Date.now());
  useEffect(() => {
    if (!vanno) return;
    setOra(Date.now());
    const t = window.setInterval(() => setOra(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [vanno]);
  if (!tutti.length && !apri)
    return (
      <button class="gdr-lieve gdr-piccolo gdr-inizio" onClick={() => setApri(true)}>
        <Icona nome="timer" /> Tempo vero: torcia, conto alla rovescia
      </button>
    );
  return (
    <Sezione titolo="Tempo vero">
      {tutti.map((r) => {
        const resta = quantoResta(r, r.fino === null ? 0 : Math.min(ora, r.fino)),
          ferma = r.fino === null;
        return (
          <div key={r.id} class="gdr-riga gdr-rovescia">
            <span class="gdr-traccia-nome">{r.nome}</span>
            <b class={resta ? "" : "gdr-errore"}>{resta ? scriviResta(resta) : "Finito"}</b>
            {resta > 0 && (
              <button class="gdr-piccolo" onClick={() => void p.tempoReale.pausa(r.id)}>
                {ferma ? "Riprendi" : "Pausa"}
              </button>
            )}
            <button class="gdr-lieve gdr-piccolo" onClick={() => void p.tempoReale.daCapo(r.id)}>
              Da capo
            </button>
            <button
              class="gdr-x clickable-icon"
              aria-label={`Togli ${r.nome}`}
              onClick={() => void p.tempoReale.togli(r.id)}
            >
              <Icona nome="x" />
            </button>
          </div>
        );
      })}
      <Aggiungi
        p={p}
        id="tempo-vero"
        etichetta="Es. Torcia 60"
        fatto={(t) => {
          const r = leggiRovescia(t);
          setSbagliato(!r);
          if (r) void p.tempoReale.comincia(r.nome, r.minuti);
        }}
      />
      {sbagliato && <small class="gdr-errore">Mancano i minuti: «Torcia 60».</small>}
    </Sezione>
  );
}
