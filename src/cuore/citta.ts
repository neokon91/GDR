// CITTÀ: la pianta di un insediamento. Nella nota resta solo come si disegna; lo stesso seme dà sempre la stessa città.
// Il disegno è di Mapsmith (`src/esterni/mapsmith`, MIT), i nomi e le frasi sono nostri.
import { DARK, LIGHT, renderTown, type Node } from "../esterni/mapsmith/render";
import {
  generateTown,
  SIDES,
  TERRAINS,
  WATERS,
  type Place,
  type Side,
  type Size,
  type Terrain,
  type Town,
  type Water,
} from "../esterni/mapsmith/town";
import { oggetto, testo, type Dati } from "./valori";

/** Quanto è grande lo dice già la nota. */
const TAGLIE: Record<string, Size> = {
  borgo: "hamlet",
  villaggio: "village",
  cittadina: "town",
  città: "large-town",
  metropoli: "city",
};
/** Come si chiamano nella nota, e com'è scritto nel motore. */
export const ACQUE: Record<string, Water> = {
  nessuna: "none",
  fiume: "river",
  costa: "coast",
  foce: "estuary",
  lago: "lake",
};
export const LATI: Record<string, Side> = { nord: "north", sud: "south", est: "east", ovest: "west" };
export const RILIEVI: Record<string, Terrain> = { pianura: "flat", colline: "hills", montagne: "mountains" };

export type Citta = { seme: string; acqua: string; lato: string; rilievi: string; mura: boolean };
const una = <T>(v: unknown, fra: Record<string, T>, se: string): string => (testo(v) in fra ? testo(v) : se);

export function leggiCitta(fm: Dati): Citta | null {
  const c = oggetto(fm.citta),
    seme = testo(c.seme);
  if (!seme) return null;
  return {
    seme,
    acqua: una(c.acqua, ACQUE, "fiume"),
    lato: una(c.lato, LATI, "sud"),
    rilievi: una(c.rilievi, RILIEVI, "pianura"),
    mura: c.mura !== false,
  };
}
/** Il lato conta solo se c'è una riva da una parte. */
export const haLato = (c: Citta): boolean => ["costa", "foce", "lago"].includes(c.acqua);
/** Un borgo e un villaggio non hanno mura. */
export const puoAvereMura = (dimensione: string): boolean => !["borgo", "villaggio", ""].includes(dimensione);

/** Quello che la nota dice già del posto: un porto sta sulla costa, una città ha le mura. */
export function proponi(fm: Dati, seme: string): Citta {
  const parole = JSON.stringify([
    fm.in_breve,
    fm.atmosfera,
    fm.offre,
    fm.servizi,
    fm.economia,
    fm.difese,
  ]).toLowerCase();
  const dice = (r: RegExp) => r.test(parole);
  return {
    seme,
    acqua: dice(/\b(mare|costa|porto|molo|scogli|pescator)/) ? "costa" : dice(/\blago\b/) ? "lago" : "fiume",
    lato: "sud",
    rilievi: dice(/\bmont(e|agn)/) ? "montagne" : dice(/\bcollin/) ? "colline" : "pianura",
    mura: true,
  };
}

export function disegna(c: Citta, nome: string, dimensione: string): Town {
  return generateTown({
    seed: c.seme,
    size: TAGLIE[dimensione] ?? "village",
    water: ACQUE[c.acqua] ?? WATERS[1]!,
    side: LATI[c.lato] ?? SIDES[1]!,
    terrain: RILIEVI[c.rilievi] ?? TERRAINS[0]!,
    walls: c.mura,
    land: "parchment",
    name: nome,
  });
}
/** Per una scena di Atlas i numeri non servono: ci sono i segnaposti. */
export const figura = (t: Town, scuro: boolean, numeri: boolean): Node =>
  renderTown(t, { palette: scuro ? DARK : LIGHT, labels: numeri, title: false });

/** Il luogo segnato sulla pianta, con le parole delle nostre note. */
export function daPosto(x: Place): Dati {
  return {
    genere: "edificio",
    numero: x.n,
    in_breve: x.detail,
    ...(x.keeper && { personale: x.keeper }),
    gancio: x.hook,
  };
}
export type { Place, Town };
