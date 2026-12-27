// AVVENTURE: a che punto sono, e che cosa resta quando una cosa finisce.
import { senzaLink } from "./modello";
import { lista, testo } from "./valori";

export const CHIUSE = ["done", "failed"];
export const FINITE = ["conclusa", "abbandonata"];

/** «2 missioni su 5 chiuse». Niente, se non ne ha. */
export function aChePunto(stati: unknown[]): string {
  if (!stati.length) return "";
  const chiuse = stati.filter((s) => CHIUSE.includes(testo(s))).length;
  if (stati.length === 1) return chiuse ? "la sua missione è chiusa" : "una missione aperta";
  return chiuse === 1 ? `1 missione su ${stati.length} chiusa` : `${chiuse} missioni su ${stati.length} chiuse`;
}

const LUNGO = 60;
/** Da una frase il nome di una nota: la prima parte che sta in piedi da sola, senza tagliare le parole. */
export function nomeDaFrase(frase: string): string {
  const pulita = senzaLink(frase).replace(/\s+/g, " ").trim(),
    prima = /^(.{12,}?)[.;:,!?](?:\s|$)/.exec(pulita)?.[1] ?? pulita.replace(/[.;:,!?…]+$/, "");
  if (prima.length <= LUNGO) return prima;
  const parole = prima
    .slice(0, LUNGO + 1)
    .split(" ")
    .slice(0, -1);
  // Un nome che finisce con «di» o «la» è rimasto a metà.
  while (parole.length > 2 && parole.at(-1)!.length < 4) parole.pop();
  return parole.join(" ");
}

/** Gli appunti che dicono già questa cosa. */
export const giaDetto = (note: unknown, frase: string): boolean => {
  const nuda = (t: string) => senzaLink(t).trim();
  return lista(note).some((n) => nuda(testo(n)) === nuda(frase));
};
