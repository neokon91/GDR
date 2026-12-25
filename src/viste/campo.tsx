import { useEffect, useRef, useState } from "preact/hooks";
import { leggibile, type Campo } from "../cuore/modello";
import { numero, testo } from "../cuore/valori";
import type Nucleo from "../main";
import { Scala } from "./assi";
import { useNome } from "./comuni";
import { useLink } from "./link";

const ATTESA = 700;
type Props = { p: Nucleo; campo: Campo; valore: unknown; scrivi: (v: unknown) => void };

/** Un campo di una nota. Salva da sé: dopo una pausa, con Invio, o quando si passa oltre. */
export function CampoNota({ p, campo, valore, scrivi }: Props) {
  const [nome, etichetta] = useNome(campo.etichetta);
  if (campo.tipo === "si_no")
    return (
      <>
        {etichetta}
        <input type="checkbox" {...nome} checked={valore === true} onChange={(e) => scrivi(e.currentTarget.checked)} />
      </>
    );
  if (campo.poli.length) return <Scala campo={campo} valore={valore} scrivi={scrivi} />;
  if (campo.tipo === "scelta") {
    const ora = testo(valore);
    // Un valore scritto a mano fuori dall'elenco resta visibile: non si perde aprendo la nota.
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
  // Chi smonta il blocco (cambiare nota, chiudere la scheda) non deve far perdere l'ultima parola.
  const salvaOra = useRef(salva);
  salvaOra.current = salva;
  useEffect(() => () => salvaOra.current(), []);
  // La nota è cambiata altrove: si mostra quello che c'è scritto, ma non sotto le dita di chi scrive.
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
