// La pianta di una città nella scheda del luogo: un numero, o il suo edificio, dice che cos'è e può diventare una nota.
import { useEffect, useId, useMemo, useRef, useState } from "preact/hooks";
import { ACQUE, disegna, figura, haLato, LATI, leggiCitta, puoAvereMura, RILIEVI, type Place } from "../cuore/citta";
import { testo } from "../cuore/valori";
import { toDom } from "../esterni/mapsmith/render";
import { Conferma } from "../finestre/conferma";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Icona, LinkNota } from "./comuni";

export function PiantaCitta({ p, nota }: { p: Nucleo; nota: Nota }) {
  const c = leggiCitta(nota.fm),
    grande = testo(nota.fm.dimensione),
    [scelto, setScelto] = useState(0),
    [cambia, setCambia] = useState(false);
  const idTitolo = useId();
  const chiave = JSON.stringify([c, grande, nota.nome]);
  const t = useMemo(() => (c ? disegna(c, nota.nome, grande) : null), [chiave]);
  if (nota.tipo !== "luogo" || nota.fm.genere !== "insediamento") return null;
  if (!c || !t)
    return nota.fm.mappa ? null : (
      <button class="gdr-lieve gdr-piccolo gdr-inizio" onClick={() => void p.piante.comincia(nota)}>
        <Icona nome="map" /> Disegna la pianta
      </button>
    );
  const note = p.piante.note(nota),
    posto = t.places[scelto - 1];
  /** Cambiando disegno i numeri vanno ad altri luoghi: se qualcuno ha già una nota, si chiede. */
  const ridisegna = (fai: () => unknown) => {
    if (!note.size) return void fai();
    new Conferma(
      p.app,
      "Ridisegnare la città?",
      ["I luoghi che hanno già una nota restano, ma i loro numeri non corrisponderanno più a quelli della pianta."],
      "Ridisegna",
      () => void fai(),
    ).open();
  };
  const scelta = (nome: string, ora: string, fra: string[], metti: (v: string) => unknown) => (
    <label>
      <small class="gdr-piano">{nome}</small>
      <select
        class="dropdown"
        aria-label={nome}
        value={ora}
        onChange={(e) => {
          const v = e.currentTarget.value;
          e.currentTarget.value = ora;
          ridisegna(() => metti(v));
        }}
      >
        {fra.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  );
  return (
    <div class="gdr-citta">
      <div class="gdr-testa">
        <b id={idTitolo}>Pianta</b>
        <div class="gdr-riga">
          {p.atlas.api && !nota.fm.mappa && (
            <button class="gdr-piccolo" onClick={() => void p.piante.inAtlas(nota)}>
              <Icona nome="map" /> Porta in Atlas
            </button>
          )}
          <button class="gdr-lieve gdr-piccolo" aria-expanded={cambia} onClick={() => setCambia(!cambia)}>
            {cambia ? "Fatto" : "Cambia"}
          </button>
        </div>
      </div>
      {cambia && (
        <div class="gdr-riga gdr-citta-scelte">
          {scelta("Grandezza", grande || "villaggio", ["borgo", "villaggio", "cittadina", "città", "metropoli"], (v) =>
            p.note.cambiaFm(nota.file, (fm) => {
              fm.dimensione = v;
            }),
          )}
          {scelta("Acqua", c.acqua, Object.keys(ACQUE), (acqua) => p.piante.cambia(nota, { acqua }))}
          {haLato(c) && scelta("Dove", c.lato, Object.keys(LATI), (lato) => p.piante.cambia(nota, { lato }))}
          {scelta("Intorno", c.rilievi, Object.keys(RILIEVI), (rilievi) => p.piante.cambia(nota, { rilievi }))}
          {puoAvereMura(grande) &&
            scelta("Mura", c.mura ? "sì" : "no", ["sì", "no"], (v) => p.piante.cambia(nota, { mura: v === "sì" }))}
          <button class="gdr-piccolo" onClick={() => ridisegna(() => p.piante.unAltra(nota))}>
            <Icona nome="dices" /> Un'altra
          </button>
          <button class="gdr-lieve gdr-piccolo" onClick={() => ridisegna(() => p.piante.togli(nota))}>
            Togli
          </button>
        </div>
      )}
      <Disegno etichetta={idTitolo} t={t} scelto={scelto} scegli={(n) => setScelto(n === scelto ? 0 : n)} />
      {posto && <Posto p={p} nota={nota} x={posto} sua={note.get(posto.n)} />}
      <ol class="gdr-citta-luoghi">
        {t.places.map((x) => {
          const sua = note.get(x.n);
          return (
            <li key={x.n}>
              {sua ? (
                <LinkNota p={p} nota={sua} da={nota.file.path} />
              ) : (
                <button
                  class="gdr-lieve"
                  aria-pressed={x.n === scelto}
                  onClick={() => setScelto(x.n === scelto ? 0 : x.n)}
                >
                  {x.name}
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Disegno(props: {
  etichetta: string;
  t: ReturnType<typeof disegna>;
  scelto: number;
  scegli: (n: number) => void;
}) {
  const { etichetta, t, scelto, scegli } = props;
  const el = useRef<HTMLDivElement>(null),
    ultimo = useRef(scegli);
  ultimo.current = scegli;
  const scuro = document.body.classList.contains("theme-dark");
  useEffect(() => {
    el.current!.empty();
    toDom(figura(t, scuro, true), el.current!);
  }, [t, scuro]);
  useEffect(() => {
    el.current!.querySelectorAll("[data-place]").forEach((x) =>
      x.classList.toggle("gdr-scelto", Number(x.getAttribute("data-place")) === scelto - 1),
    );
  });
  return (
    <div
      ref={el}
      class="gdr-citta-disegno"
      role="img"
      aria-labelledby={etichetta}
      onClick={(e) => {
        const n = (e.target as Element).closest("[data-place]")?.getAttribute("data-place");
        if (n != null) ultimo.current(Number(n) + 1);
      }}
    />
  );
}

function Posto({ p, nota, x, sua }: { p: Nucleo; nota: Nota; x: Place; sua: Nota | undefined }) {
  return (
    <section class="gdr-persona">
      <p>
        <b>
          {x.n}. {sua ? <LinkNota p={p} nota={sua} da={nota.file.path} /> : x.name}
        </b>{" "}
        <small class="gdr-piano">{x.label}</small>
      </p>
      {!sua && (
        <>
          <p>{x.detail}</p>
          {x.keeper && <p>{x.keeper}.</p>}
          <p class="gdr-piano">{x.hook}</p>
          <button class="gdr-piccolo" onClick={() => void p.piante.nasce(nota, x)}>
            <Icona nome="file-plus" /> Fanne una nota
          </button>
        </>
      )}
    </section>
  );
}
