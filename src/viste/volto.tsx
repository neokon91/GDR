/** @file Ritratto o iniziali di un personaggio. */
import { useEffect, useState } from "preact/hooks";
import type { ComponentChildren } from "preact";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Icona, useMondo } from "./comuni";

const PICCOLE = /^(?:di|de|del|della|dello|dei|degli|delle|da|dal|dalla|il|lo|la|i|gli|le|l|d|e|van|von|the|of)$/i;
/** «Livia Morel» → «LM», «Oste Rombo» → «OR», «la Volpe» → «V». */
export const iniziali = (nome: string): string => {
  const parole = nome
      .replace(/\(.*?\)/g, "")
      .split(/[\s'’-]+/)
      .filter((x) => /^\p{L}/u.test(x)),
    buone = parole.filter((x) => !PICCOLE.test(x));
  return (buone.length ? buone : parole)
    .slice(0, 2)
    .map((x) => x[0]!.toUpperCase())
    .join("");
};
/** La faccia di una nota: il suo ritratto o, finché non c'è, il monogramma nel colore del suo tipo. */
export function Volto({ p, nota, dentro }: { p: Nucleo; nota: Nota; dentro?: ComponentChildren }) {
  const t = p.config.tipo(nota.tipo),
    src = p.note.figura(nota),
    persona = ["personaggio", "creatura", "divinita", "popolo"].includes(nota.tipo);
  return (
    <span
      class={`gdr-volto ${src ? "" : "gdr-monogramma"}`}
      style={t?.scheda.colore && { "--gdr-tinta": `var(--color-${t.scheda.colore})` }}
      aria-hidden="true"
    >
      {src ? (
        <img src={src} alt="" loading="lazy" />
      ) : persona ? (
        iniziali(nota.nome)
      ) : (
        <Icona nome={t?.icona ?? "file"} />
      )}
      {dentro}
    </span>
  );
}
/** La copertina di un luogo o del mondo, appena è pronta. */
export function useCopertina(p: Nucleo, nota: Nota | null, mondo = false): string {
  const giro = useMondo(p),
    [url, setUrl] = useState("");
  useEffect(() => {
    let vivo = true;
    const x = mondo ? p.copertine.delMondo() : nota ? p.copertine.di(nota) : Promise.resolve("");
    void x.then((u) => vivo && setUrl(u));
    return () => void (vivo = false);
  }, [nota?.file.path, giro]);
  return url;
}
