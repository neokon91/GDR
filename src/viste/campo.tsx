/**
 * @file Controlli di modifica dei campi: testo, numero, menu, scelta multipla e interruttore. Il salvataggio è
 * automatico.
 */
import { useEffect, useRef, useState } from "preact/hooks";
import { leggibile, type Campo } from "../cuore/modello";
import { lista, numero, testo } from "../cuore/valori";
import type Nucleo from "../main";
import { Scala } from "./assi";
import { useNome } from "./comuni";
import { useLink } from "./link";

const ATTESA = 700;
type Props = { p: Nucleo; campo: Campo; valore: unknown; scrivi: (v: unknown) => unknown };

/** Campo di una nota, con salvataggio automatico dopo una pausa, con Invio o alla perdita del focus. */
export function CampoNota({ p, campo, valore, scrivi }: Props) {
  const [nome, etichetta] = useNome(campo.etichetta);
  if (campo.tipo === "scelte") return <Scelte p={p} campo={campo} valore={valore} scrivi={scrivi} />;
  if (campo.tipo === "scelta" && campo.libera)
    return <SceltaLibera p={p} campo={campo} valore={valore} scrivi={scrivi} />;
  if (campo.tipo === "si_no")
    return (
      <>
        {etichetta}
        <input
          type="checkbox"
          class="gdr-levetta"
          {...nome}
          checked={valore === true}
          onChange={(e) => scrivi(e.currentTarget.checked)}
        />
      </>
    );
  if (campo.poli.length) return <Scala campo={campo} valore={valore} scrivi={scrivi} />;
  if (campo.tipo === "scelta") {
    const ora = testo(valore);
    // Un valore non compreso nelle opzioni resta visibile.
    const nota = !ora || campo.opzioni.some((o) => o.valore === ora);
    const opzioni = nota ? campo.opzioni : [{ valore: ora, nome: ora }, ...campo.opzioni];
    return (
      <>
        {etichetta}
        <select class="dropdown" {...nome} value={ora} onChange={(e) => scrivi(e.currentTarget.value || null)}>
          <option value="">scegli…</option>
          {opzioni.map((o) => (
            <option key={o.valore} value={o.valore}>
              {o.nome}
            </option>
          ))}
        </select>
      </>
    );
  }
  return <CampoScritto p={p} campo={campo} valore={valore} scrivi={scrivi} />;
}

/** Opzioni del modello e valori personalizzati già usati per lo stesso campo. */
export function opzioniDi(p: Nucleo, campo: Campo, ora: string[] = []): { valore: string; nome: string }[] {
  const note = new Map(campo.opzioni.map((o) => [o.valore, o.nome]));
  if (campo.libera)
    for (const n of p.indice.tutte())
      for (const x of lista(n.fm[campo.chiave]).map(testo))
        // I testi lunghi non sono riproposti come opzioni.
        if (x && x.length <= BREVE && !note.has(x)) note.set(x, x);
  for (const x of ora) if (x && !note.has(x)) note.set(x, x);
  return [...note].map(([valore, nome]) => ({ valore, nome }));
}
const BREVE = 28;
const ALTRO = "\u0000altro";

/** Menu a tendina, con «Altro…» per un valore personalizzato. */
function SceltaLibera({ p, campo, valore, scrivi }: Props) {
  const [nome, etichetta] = useNome(campo.etichetta),
    [altro, setAltro] = useState(false);
  const ora = testo(valore);
  return (
    <div class="gdr-scelta-libera">
      {etichetta}
      <select
        class="dropdown"
        {...nome}
        value={altro ? ALTRO : ora}
        onChange={(e) => {
          const v = e.currentTarget.value;
          setAltro(v === ALTRO);
          if (v !== ALTRO) scrivi(v || null);
        }}
      >
        <option value="">scegli…</option>
        {opzioniDi(p, campo, [ora]).map((o) => (
          <option key={o.valore} value={o.valore}>
            {o.nome}
          </option>
        ))}
        <option value={ALTRO}>Altro…</option>
      </select>
      {altro && (
        <Altro
          etichetta={campo.etichetta}
          aiuto={campo.aiuto}
          fatto={(t) => {
            setAltro(false);
            scrivi(t);
          }}
        />
      )}
    </div>
  );
}
/** Selezione multipla. */
function Scelte({ p, campo, valore, scrivi }: Props) {
  const ora = lista(valore).map(testo).filter(Boolean),
    // Aggiornamento immediato, prima della rilettura della nota.
    [accese, setAccese] = useState(ora);
  const scritte = ora.join("\n");
  useEffect(() => setAccese(ora), [scritte]);
  const metti = (x: string[]) => {
    setAccese(x);
    scrivi(x);
  };
  return (
    <div class="gdr-scelte" role="group" aria-label={campo.etichetta}>
      {opzioniDi(p, campo, accese).map((o) => {
        const si = accese.includes(o.valore);
        return (
          <button
            key={o.valore}
            type="button"
            role="checkbox"
            aria-checked={si}
            onClick={() => metti(si ? accese.filter((x) => x !== o.valore) : [...accese, o.valore])}
          >
            {o.nome}
          </button>
        );
      })}
      {campo.libera && (
        <Altro
          etichetta={campo.etichetta}
          aiuto="Altro…"
          resta
          fatto={(t) => !accese.includes(t) && metti([...accese, t])}
        />
      )}
    </div>
  );
}
function Altro(props: { etichetta: string; aiuto: string; resta?: boolean; fatto: (t: string) => void }) {
  const [t, setT] = useState(""),
    r = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!props.resta) r.current?.focus();
  }, []);
  const manda = () => {
    const x = t.trim();
    if (!x) return;
    setT("");
    props.fatto(x);
  };
  return (
    <input
      ref={r}
      type="text"
      class="gdr-altro"
      aria-label={`${props.etichetta}: altro`}
      placeholder={props.aiuto}
      value={t}
      onInput={(e) => setT(e.currentTarget.value)}
      onBlur={manda}
      onKeyDown={(e) => {
        if (e.key !== "Enter" || e.isComposing) return;
        e.preventDefault();
        manda();
      }}
    />
  );
}

function CampoScritto({ p, campo, valore, scrivi }: Props) {
  const scritto = leggibile(campo, valore);
  const [nome, etichetta] = useNome(campo.etichetta);
  const casella = useRef<HTMLTextAreaElement>(null);
  const suggerisce = useLink(p, casella);
  const [bozza, setBozza] = useState<string | null>(null);
  const attesa = useRef(0);
  const daSalvare = useRef<string | null>(null);
  const attivo = useRef(false);
  const salva = () => {
    window.clearTimeout(attesa.current);
    const t = daSalvare.current;
    daSalvare.current = null;
    if (t === null || t === scritto) return;
    if (campo.tipo === "numero") scrivi(numero(t) ?? null);
    else if (campo.tipo === "lista")
      scrivi(
        t
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean),
      );
    else scrivi(t);
  };
  // Salva il testo in sospeso alla rimozione del componente.
  const salvaOra = useRef(salva);
  salvaOra.current = salva;
  useEffect(() => () => salvaOra.current(), []);
  // Recepisce le modifiche esterne, tranne durante la digitazione.
  useEffect(() => {
    if (!attivo.current) setBozza(null);
  }, [scritto]);

  const mostrato = bozza ?? scritto;
  const comune = {
    ...nome,
    value: mostrato,
    onFocus: () => void (attivo.current = true),
    onBlur: () => {
      attivo.current = false;
      salva();
    },
    onInput: (e: { currentTarget: { value: string } }) => {
      daSalvare.current = e.currentTarget.value;
      setBozza(e.currentTarget.value);
      window.clearTimeout(attesa.current);
      attesa.current = window.setTimeout(() => salvaOra.current(), ATTESA);
    },
  };
  if (campo.tipo === "numero")
    return (
      <>
        {etichetta}
        <input type="number" step="any" placeholder="—" {...comune} />
      </>
    );
  return (
    <div class="gdr-cresce" data-testo={mostrato || campo.aiuto}>
      {etichetta}
      <textarea
        ref={casella}
        rows={1}
        placeholder={campo.aiuto || "scrivi…"}
        {...comune}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || e.shiftKey || e.isComposing || suggerisce()) return;
          e.preventDefault();
          e.currentTarget.blur();
        }}
      />
    </div>
  );
}
