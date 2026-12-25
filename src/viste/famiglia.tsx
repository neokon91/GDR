import { albero } from "../cuore/famiglia";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { LinkNota } from "./comuni";

/** L'albero di famiglia: una riga per generazione. Si disegna da sé dai legami, e un clic porta da un parente. */
export function Famiglia({ p, nota }: { p: Nucleo; nota: Nota }) {
  const per = (id: string, inversa: boolean | null) => (n: Nota) =>
    p.indice
      .legami(n)
      .flatMap((l) =>
        l.relazione.id === id && (inversa === null || l.inversa === inversa) && l.altra ? [l.altra] : [],
      );
  const a = albero(nota, {
    genitori: per("genitore_di", true),
    figli: per("genitore_di", false),
    amati: per("ama", null),
  });
  if (!a) return null;
  const riga = (nome: string, chi: Nota[], lui = false) =>
    (chi.length > 0 || lui) && (
      <div class="gdr-generazione">
        <span>{nome}</span>
        <div>
          {lui && <b>{nota.nome}</b>}
          {chi.map((n) => (
            <span key={n.file.path} class={testo(n.fm.stato).startsWith("mort") ? "gdr-finito" : ""}>
              <LinkNota p={p} nota={n} da={nota.file.path} />
            </span>
          ))}
        </div>
      </div>
    );
  return (
    <section class="gdr-famiglia">
      <h3>Albero di famiglia</h3>
      {riga("Nonni", a.nonni)}
      {riga("Genitori", a.genitori)}
      {riga(a.compagni.length ? "Coppia" : "", a.compagni, true)}
      {riga("Fratelli e sorelle", a.fratelli)}
      {riga("Figli", a.figli)}
      {riga("Nipoti", a.nipoti)}
    </section>
  );
}
