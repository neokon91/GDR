/** @file Eventi di viaggio e notturni, ricavati dalle note vicine al gruppo. */
import type { IdTipo } from "../cuore/entita";
import { DADI } from "../cuore/meccaniche";
import { dici } from "../cuore/meteo";
import { lista, testo } from "../cuore/valori";
import { pesca, type Evento } from "../cuore/viaggio";
import type Nucleo from "../main";
import type { Nota } from "./indice";

/** `nota`: elemento coinvolto. `orologio`: orologio da avanzare. `scorta`: risorsa consumata. */
export type Succede = { d6?: number; che: Evento; testo: string; nota?: Nota; orologio?: Nota; scorta?: Nota };

export function succede(p: Nucleo, che: Evento): Succede {
  const { qui } = p,
    posti = qui.giro(),
    m = p.config.modulo;
  const uno = (...n: IdTipo[]) => pesca(qui.intorno(...n));
  if (che === "incontro") {
    const nota = uno("creatura", "personaggio", "pericolo");
    if (nota) {
      const vuole = testo(nota.fm.obiettivo);
      const c =
        testo(nota.fm.comportamento) ||
        testo(nota.fm.innesco) ||
        (vuole && `vuole ${vuole}`) ||
        testo(nota.fm.in_breve);
      return { che, nota, testo: c || "Compare senza preavviso." };
    }
    return { che, testo: qui.genera(qui.generatori.find((g) => g.id === "incontro")!).campi.che! };
  }
  if (che === "fatica")
    return { che, testo: m?.regole.viaggio.fatica || "Fermatevi a riposare, o andate avanti stanchi." };
  if (che === "consumo") {
    const scorte = p.indice
      .gruppo()
      .flatMap((pg) => qui.verso(pg, "possiede"))
      .filter((n) => DADI.includes(testo(n.fm.scorta)));
    const nota = pesca(scorte);
    return nota
      ? { che, nota, scorta: nota, testo: `Tirate il dado della scorta: ${testo(nota.fm.scorta)}.` }
      : { che, testo: "Una torcia, l'acqua, la corda: qualcosa finisce o si rompe." };
  }
  if (che === "luogo") {
    const mosse = posti.flatMap((nota) => lista(nota.fm.mosse).map((x) => ({ nota, testo: testo(x) })));
    const scelta = pesca(mosse);
    if (scelta) return { che, ...scelta };
    for (const nota of posti)
      for (const k of ["indole", "stagioni", "di_notte"])
        if (testo(nota.fm[k])) return { che, nota, testo: testo(nota.fm[k]) };
    const fuori = p.meteo.di();
    if (fuori && !p.meteo.alChiuso()) return { che, testo: [`${dici(fuori)}.`, ...p.meteo.comporta(fuori)].join(" ") };
    return { che, testo: "Il tempo cambia, la luce cala, una via si chiude." };
  }
  if (che === "traccia") {
    const presagio = pesca(qui.presagi());
    if (presagio) return { che, nota: presagio.nota, orologio: presagio.nota, testo: presagio.segno };
    const nota = pesca(qui.intorno("creatura", "pericolo", "personaggio").filter((n) => testo(n.fm.segni)));
    if (nota) return { che, nota, testo: testo(nota.fm.segni) };
    const indizio = pesca(qui.intorno("indizio").filter((n) => n.fm.svelato !== true));
    if (indizio) return { che, nota: indizio, testo: testo(indizio.fm.in_breve) || testo(indizio.fm.contenuto) };
    return { che, testo: "Orme fresche, fumo lontano, un segno inciso: qualcuno è passato di qui." };
  }
  return { che, testo: "La strada è buona: guadagnate tempo, trovate un riparo o vedete per primi." };
}
