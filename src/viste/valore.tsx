/** @file Valore di un campo, in lettura e in modifica sul posto. */
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef } from "preact/hooks";
import type { Campo } from "../cuore/modello";
import type Nucleo from "../main";
import { CampoNota } from "./campo";
import { Icona } from "./comuni";

/** Valore in lettura, modificabile con un clic o, da tastiera, con il relativo pulsante. */
export function Valore(props: {
  etichetta: string;
  classe: string;
  modifica: () => void;
  children: ComponentChildren;
}) {
  return (
    <div
      class={`gdr-valore ${props.classe}`}
      onClick={(e) => {
        // Esclude i clic sui collegamenti e la selezione di testo.
        if ((e.target as HTMLElement).closest("a, button") || activeWindow.getSelection()?.toString()) return;
        props.modifica();
      }}
    >
      <span>{props.children}</span>
      <button class="gdr-x clickable-icon" aria-label={`Modifica ${props.etichetta}`} onClick={props.modifica}>
        <Icona nome="pencil" />
      </button>
    </div>
  );
}

/** Valore in modifica, con il cursore attivo; alla perdita del focus torna in lettura. */
export function Scrive(props: {
  p: Nucleo;
  campo: Campo;
  valore: unknown;
  salva: (v: unknown) => void;
  fine: () => void;
  passa: (verso: 1 | -1) => void;
}) {
  const r = useRef<HTMLDivElement>(null);
  // Esecuzione sincrona, precedente a qualsiasi input da tastiera.
  useLayoutEffect(() => {
    const el = r.current?.querySelector<HTMLTextAreaElement>(
      // Per le scelte il campo di testo non riceve il focus, che aprirebbe la tastiera sui dispositivi mobili.
      props.campo.tipo === "scelte" ? "button" : "textarea, input, select, [tabindex='0']",
    );
    el?.focus();
    if (el?.tagName === "TEXTAREA") el.setSelectionRange(el.value.length, el.value.length);
  }, []);
  // La chiusura durante la pressione sposterebbe gli elementi sottostanti, con perdita del clic.
  const giu = useRef(false),
    piu = props.campo.tipo === "scelte";
  // Usa l'evento `click`, per non chiudere le opzioni durante lo scorrimento.
  useEffect(() => {
    if (!piu) return;
    const doc = r.current?.doc ?? activeDocument;
    const fuori = (e: MouseEvent) => {
      if (!r.current?.contains(e.target as Node)) window.setTimeout(props.fine);
    };
    doc.addEventListener("click", fuori, true);
    return () => doc.removeEventListener("click", fuori, true);
  }, []);
  useEffect(() => {
    const doc = r.current?.doc ?? activeDocument;
    const segna = () => void (giu.current = true);
    const alza = () => void (giu.current = false);
    doc.addEventListener("pointerdown", segna, true);
    doc.addEventListener("pointerup", alza);
    return () => {
      doc.removeEventListener("pointerdown", segna, true);
      doc.removeEventListener("pointerup", alza);
    };
  }, []);
  const esci = () => {
    if (!giu.current) return props.fine();
    const doc = r.current?.doc ?? activeDocument;
    const dopo = () => {
      doc.removeEventListener("pointerup", dopo, true);
      doc.removeEventListener("pointercancel", dopo, true);
      window.setTimeout(props.fine);
    };
    doc.addEventListener("pointerup", dopo, true);
    doc.addEventListener("pointercancel", dopo, true);
  };
  return (
    <div
      ref={r}
      class="gdr-scrive"
      onFocusOut={(e) => {
        // Il passaggio al campo «Altro» mantiene la modifica aperta; una scelta multipla si chiude con un clic esterno.
        if (piu || r.current?.contains(e.relatedTarget as Node | null)) return;
        esci();
      }}
      onKeyDown={(e) => {
        if (piu && e.key === "Escape") return props.fine();
        if (e.key !== "Tab" || e.ctrlKey || e.altKey) return;
        e.preventDefault();
        // Il campo corrente è salvato prima di aprire il successivo.
        (e.target as HTMLElement).blur();
        props.passa(e.shiftKey ? -1 : 1);
      }}
    >
      <CampoNota p={props.p} campo={props.campo} valore={props.valore} scrivi={props.salva} />
      {piu && (
        <button class="gdr-lieve gdr-piccolo" onClick={props.fine}>
          <Icona nome="check" /> Fatto
        </button>
      )}
    </div>
  );
}
