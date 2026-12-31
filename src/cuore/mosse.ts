/**
 * @file Mosse delle fazioni tra una sessione e l'altra: calcolo delle azioni possibili e selezione pesata.
 * L'applicazione è affidata a `servizi/mosse.ts`.
 */
import type { Riga } from "./meccaniche";

export type Rivale = { id: string; nome: string; progetti: Riga[] };
export type Fazione = {
  progetti: Riga[];
  debole: boolean;
  /** Assi da 1 a 5; 3 se non sono scritti. */
  durezza: number;
  unita: number;
  influenza: number;
  metodi: string[];
  rivali: Rivale[];
};
export type Mossa = {
  che: "avanza" | "ostacola" | "consolida" | "frena";
  /** Di chi è l'obiettivo che si muove: vuoto, il suo. */
  chi: string;
  obiettivo: string;
  /** Di quanto. */
  passi: number;
  /** Come si chiama la rivale ostacolata. */
  nome: string;
  metodo: string;
  testo: string;
  peso: number;
};
/** Un obiettivo appena scritto, senza segno davanti, ne ha sei: gli stessi della sua scheda. */
export const TOTALI = 6;

const inCorso = (rr: Riga[]) => rr.find((r) => !r.fatta);
const dove = (r: Riga, passi: number) =>
  r.passi + passi >= r.totali ? "obiettivo raggiunto" : `${Math.max(0, r.passi + passi)} di ${r.totali}`;
/** La frase di una mossa su un obiettivo com'è adesso: fra la proposta e la conferma può essersi mosso. */
export function racconta(m: Pick<Mossa, "che" | "passi" | "nome" | "metodo">, r: Riga): string {
  const cosa = `${r.testo}: ${dove(r, m.passi)}`;
  if (m.che === "ostacola") return `Ostacola [[${m.nome}]]. ${cosa}`;
  if (m.che === "frena") return `Contrasti interni rallentano il piano. ${cosa}`;
  return m.metodo ? `${cosa}. Metodo: ${m.metodo}` : cosa;
}

/** Tutto quello che questa fazione può fare adesso, col suo peso: il profilo rende alcune cose più probabili di altre. */
export function mosse(f: Fazione): Mossa[] {
  const out: Mossa[] = [],
    suo = inCorso(f.progetti);
  if (suo) {
    const passi = !f.debole && f.influenza > 3 ? 2 : 1,
      come = f.metodi.length ? f.metodi : [""];
    for (const m of come)
      out.push({
        che: "avanza",
        chi: "",
        obiettivo: suo.testo,
        passi,
        nome: "",
        metodo: m,
        testo: racconta({ che: "avanza", passi, nome: "", metodo: m }, suo),
        peso: 6 / come.length,
      });
    if (f.unita < 3 && suo.passi)
      out.push({
        che: "frena",
        chi: "",
        obiettivo: suo.testo,
        passi: -1,
        nome: "",
        metodo: "",
        testo: racconta({ che: "frena", passi: -1, nome: "", metodo: "" }, suo),
        peso: 4 - f.unita,
      });
  }
  for (const r of f.rivali) {
    const loro = inCorso(r.progetti);
    if (loro?.passi)
      out.push({
        che: "ostacola",
        chi: r.id,
        obiettivo: loro.testo,
        passi: -1,
        nome: r.nome,
        metodo: "",
        testo: racconta({ che: "ostacola", passi: -1, nome: r.nome, metodo: "" }, loro),
        peso: f.durezza / f.rivali.length,
      });
  }
  if (f.debole)
    out.push({
      che: "consolida",
      chi: "",
      obiettivo: "",
      passi: 0,
      nome: "",
      metodo: "",
      testo: "Rafforza la propria posizione, che torna salda",
      peso: 3,
    });
  return out;
}
/** Una fra queste, a caso secondo il peso; mai quella appena scartata, se ce n'è un'altra. */
export function scegliMossa(tutte: Mossa[], caso: number, tranne = ""): Mossa | null {
  const altre = tutte.filter((m) => m.testo !== tranne),
    fra = altre.length ? altre : tutte;
  let r = caso * fra.reduce((s, m) => s + m.peso, 0);
  return fra.find((m) => (r -= m.peso) < 0) ?? fra.at(-1) ?? null;
}
/** Un obiettivo dopo la mossa. */
export const muovi = (r: Riga, passi: number): Riga => {
  const ora = Math.max(0, Math.min(r.totali, r.passi + passi));
  return { ...r, passi: ora, fatta: ora >= r.totali };
};
