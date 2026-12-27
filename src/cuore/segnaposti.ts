// SEGNAPOSTI: i luoghi del mondo messi su una mappa di Atlas. Si leggono e si scrivono solo i `pins` della scena; il resto
// del file torna com'era. Le misure sono in frazioni della mappa, da 0 a 1: su disco Atlas le vuole in pixel.
import { oggetto, testo, type Dati } from "./valori";

/** `numero` è quello di una stanza, nelle mappe generate da Atlas. */
export type Segnaposto = { id: string; path: string; x: number; y: number; numero?: string };
export type Scena = { sfondo: string; segnaposti: Segnaposto[] };

const parti = (json: string) => {
  const tutto = oggetto(JSON.parse(json)),
    stato = oggetto(tutto.state),
    oggetti = oggetto(stato.objects);
  return { tutto, stato, oggetti, pins: oggetto(oggetti.pins) };
};
/** Lo sfondo e i segnaposti che portano a una nota, con le coordinate di Atlas; `null` se non è una scena leggibile. */
export function leggiSegnaposti(json: string): Scena | null {
  try {
    const { stato, pins } = parti(json),
      sfondo = testo(stato.background);
    if (!sfondo) return null;
    return {
      sfondo,
      segnaposti: Object.entries(pins).flatMap(([id, v]) => {
        const p = oggetto(v),
          path = testo(p.notePath).split("#")[0]!;
        return path && typeof p.x === "number" && typeof p.y === "number"
          ? [{ id, path, x: p.x, y: p.y, ...(p.icon === "number" && { numero: testo(p.label) }) }]
          : [];
      }),
    };
  } catch {
    return null;
  }
}

export type Posato = { path: string; icona: string; x: number; y: number };
/** La scena coi luoghi al loro posto. Uno che c'è già si sposta e tiene icona, nome e quello che vedono i giocatori. */
export function conSegnaposti(json: string, posati: Posato[], tolti: string[], larga: number, alta: number): string {
  const { tutto, stato, oggetti, pins } = parti(json),
    nuovi: Dati = {};
  for (const [id, v] of Object.entries(pins)) if (!tolti.includes(testo(oggetto(v).notePath))) nuovi[id] = v;
  for (const { path, icona, x, y } of posati) {
    const dove = { x: Math.round(x * larga), y: Math.round(y * alta) },
      gia = Object.entries(nuovi).find(([, v]) => testo(oggetto(v).notePath) === path);
    if (gia) nuovi[gia[0]] = { ...oggetto(gia[1]), ...dove };
    else {
      let n = 1;
      while (nuovi[`pin_gdr_${n}`]) n++;
      const id = `pin_gdr_${n}`;
      nuovi[id] = { id, kind: "pin", ...dove, notePath: path, icon: icona, showName: true, gmOnly: true };
    }
  }
  return JSON.stringify({ ...tutto, state: { ...stato, objects: { ...oggetti, pins: nuovi } } }, null, 2);
}

/** Una mappa del mondo non ha quadretti: si misura in chilometri. `lungo` è quanto è larga tutta. */
export function inScala(json: string, lungo: number, unita: string, larga: number): string {
  const { tutto, stato } = parti(json),
    grid = {
      ...oggetto(stato.grid),
      enabled: false,
      visible: false,
      snapToGrid: false,
      autoDetect: false,
      unitType: "custom",
      unitName: unita,
      unitDistance: Number(((lungo / larga) * QUADRETTO).toPrecision(3)),
      size: QUADRETTO,
    };
  return JSON.stringify({ ...tutto, state: { ...stato, grid } }, null, 2);
}
const QUADRETTO = 70;
/** La griglia di Atlas sopra i nostri esagoni: lato piatto in alto, `x` e `y` l'angolo del riquadro che contiene il primo. */
export function aEsagoni(json: string, e: { esagono: number; x: number; y: number; km: number }): string {
  const { tutto, stato } = parti(json),
    grid = {
      ...oggetto(stato.grid),
      type: "hex-horizontal",
      enabled: true,
      visible: false,
      snapToGrid: true,
      autoDetect: false,
      unitType: "custom",
      unitName: "km",
      unitDistance: e.km,
      size: e.esagono,
      offsetX: e.x,
      offsetY: e.y,
    };
  return JSON.stringify({ ...tutto, state: { ...stato, grid } }, null, 2);
}

type Punto = { x: number; y: number };
const NEBBIA = "fog_gdr_";
/** La nebbia sopra una mappa a esagoni: copre tutto, e si apre dove il gruppo è stato. Quella messa dal master resta com'è.
 * `misure`: solo quando la scena nasce. Dopo, se il master ha tolto la nebbia, non torna. */
export function conNebbia(
  json: string,
  scoperti: Map<string, Punto[]>,
  quando: number,
  misure?: [number, number],
): string {
  const { tutto, stato, oggetti } = parti(json),
    fog = { ...oggetto(oggetti.fog) },
    tutta = `${NEBBIA}tutto`;
  if (misure)
    fog[tutta] = {
      id: tutta,
      kind: "fog",
      type: "rectangle",
      ...{ x: 0, y: 0, width: misure[0], height: misure[1] },
      isErasing: false,
      timestamp: quando,
    };
  if (!fog[tutta]) return json;
  for (const k of Object.keys(fog))
    if (k.startsWith(NEBBIA) && k !== tutta && !scoperti.has(k.slice(NEBBIA.length))) delete fog[k];
  let n = 0;
  for (const [i, points] of scoperti) {
    const id = `${NEBBIA}${i}`;
    // Chi c'era resta al suo posto: dopo, il master può averci rimesso la nebbia.
    fog[id] ??= { id, kind: "fog", type: "lasso", points, isErasing: true, timestamp: quando + ++n };
  }
  return JSON.stringify({ ...tutto, state: { ...stato, objects: { ...oggetti, fog } } }, null, 2);
}

/** Dal nome, l'icona di Atlas che gli somiglia. L'ordine conta: «Torre del tempio» è una torre. */
const DAL_NOME: [RegExp, string][] = [
  [/\b(locanda|taverna|osteria)/, "inn"],
  [/\b(fucina|fabbro|forgia)/, "smithy"],
  [/\b(bottega|emporio|mercato)/, "shop"],
  [/\b(biblioteca|archivio|scriptorium)/, "library"],
  [/\b(faro)\b/, "lighthouse"],
  [/\b(torre|torrione)/, "tower"],
  [/\b(castello|rocca|fortezza|maniero)/, "castle"],
  [/\b(tempio|chiesa|abbazia|monastero|cattedrale)/, "temple"],
  [/\b(santuario|altare)/, "shrine"],
  [/\b(villa|palazzo)/, "manor"],
  [/\b(porto|molo|approdo)/, "port"],
  [/\b(ponte)/, "bridge"],
  [/\b(porta|cancello)\b/, "gate"],
  [/\b(fattoria|cascina|podere|mulino)/, "farm"],
  [/\b(miniera|cava)\b/, "mine"],
  [/\b(cimitero|necropoli|cripta|tomba|tumulo)/, "graveyard"],
  [/\b(grotta|caverna|antro)/, "cave"],
  [/\b(crocevia|incrocio|bivio)/, "crossroads"],
  [/\b(accampamento|campo)\b/, "camp"],
  [/\b(bosco|foresta|selva)/, "forest"],
  [/\b(giungla)/, "jungle"],
  [/\b(vulcano)/, "volcano"],
  [/\b(monte|montagna|montagne|picco|vetta|passo|valico)\b/, "mountain"],
  [/\b(colle|colli|collina|colline)\b/, "hills"],
  [/\b(palude|acquitrino|torbiera)/, "swamp"],
  [/\b(deserto|dune)/, "desert"],
  [/\b(oasi)\b/, "oasis"],
  [/\b(isola|isole|isolotto)\b/, "island"],
  [/\b(cascata|cascate)\b/, "waterfall"],
  [/\b(relitto)/, "shipwreck"],
  [/\b(pozzo)\b/, "well"],
];
const DAL_GENERE: Record<string, string> = {
  regione: "map",
  quartiere: "signpost",
  edificio: "house",
  dungeon: "dungeon",
  stanza: "door",
  rovina: "ruins",
  rifugio: "camp",
  natura: "forest",
  via: "road",
  piano: "portal",
};
export function iconaDi(nome: string, fm: Dati): string {
  const genere = testo(fm.genere);
  // «Ponte Nero» è una città, se è scritto che è un insediamento.
  if (genere === "insediamento") return /^(città|metropoli)$/.test(testo(fm.dimensione)) ? "city" : "village";
  // Un mulino dove si esplora è un dungeon, non una fattoria.
  if (["regione", "dungeon", "stanza", "rovina", "piano"].includes(genere)) return DAL_GENERE[genere]!;
  const dice = DAL_NOME.find(([r]) => r.test(nome.toLowerCase()))?.[1];
  return dice ?? DAL_GENERE[genere] ?? "location";
}
