/** @file Indice delle sezioni nelle fasi della sessione, su schermi stretti. */
import { useEffect, useRef, useState } from "preact/hooks";

/** Indice delle sezioni della fase corrente, per i dispositivi mobili. */
export function Salta() {
  const el = useRef<HTMLElement>(null),
    [titoli, setTitoli] = useState<string[]>([]);
  const parti = () => [...(el.current?.parentElement?.querySelectorAll<HTMLElement>(".gdr-titolo") ?? [])];
  // Le sezioni sono rilevate da quelle effettivamente presenti.
  useEffect(() => {
    const ora = parti().map((x) => x.textContent ?? "");
    if (ora.join("|") !== titoli.join("|")) setTitoli(ora);
  });
  return (
    <nav ref={el} class="gdr-salta" aria-label="Vai a" hidden={titoli.length < 3}>
      {titoli.map((t, i) => (
        <button
          key={t + i}
          class="gdr-piccolo"
          onClick={() => parti()[i]?.scrollIntoView({ block: "start", behavior: "smooth" })}
        >
          {t}
        </button>
      ))}
    </nav>
  );
}
