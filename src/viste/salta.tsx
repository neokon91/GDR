/** @file Indice delle sezioni nelle fasi della sessione, su schermi stretti. */
import { useEffect, useRef, useState } from "preact/hooks";

/** Sul telefono una fase è lunga: i titoli delle sue parti restano in cima, e un tocco ci porta. */
export function Salta() {
  const el = useRef<HTMLElement>(null),
    [titoli, setTitoli] = useState<string[]>([]);
  const parti = () => [...(el.current?.parentElement?.querySelectorAll<HTMLElement>(".gdr-titolo") ?? [])];
  // Le parti dipendono da quello che c'è nel mondo: si leggono da quelle disegnate.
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
