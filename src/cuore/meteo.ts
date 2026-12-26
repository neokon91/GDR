// METEO: che tempo fa, dal giorno, dalla stagione e dal posto. Lo stesso giorno nello stesso clima dà sempre lo stesso tempo:
// non c'è niente da salvare, e si può sapere che tempo farà domani.
export type Clima = {
  /** Gradi in un giorno qualunque di mezza stagione. */
  media: number;
  /** Quanto l'inverno è più freddo e l'estate più calda. */
  stagioni: number;
  /** Quanto è facile che piova, da 0 a 1. */
  umido: number;
  /** Quanto tira vento, da 0 a 1. */
  vento: number;
};
export type Tempo = {
  gradi: number;
  cielo: "sereno" | "velato" | "coperto" | "nebbia" | "pioggia" | "pioggia battente" | "temporale" | "neve" | "bufera";
  vento: "" | "vento" | "vento forte";
};
/** Quello di cui un viaggio risente. */
export type Effetto = "gelo" | "caldo" | "precipitazioni" | "vento" | "nebbia";
export const EFFETTI: Record<Effetto, string> = {
  gelo: "Freddo che uccide: servono fuoco, vestiti pesanti o un riparo prima di notte.",
  caldo: "Caldo che sfianca: serve il doppio dell'acqua, e si cammina all'alba e alla sera.",
  precipitazioni: "Si vede e si sente poco, le fiamme scoperte si spengono e le tracce si cancellano.",
  vento: "Frecce e voci si perdono, le fiamme si spengono, volare è difficile.",
  nebbia: "Oltre pochi passi non si vede: è facile perdersi, e farsi sorprendere.",
};
const TEMPERATO: Clima = { media: 13, stagioni: 10, umido: 0.4, vento: 0.35 };

/** Dalle parole del clima, o da un terreno se il clima non è scritto. */
const PAROLE: [RegExp, Partial<Clima>][] = [
  [/artic|polar|ghiacci|perenne/i, { media: -8, stagioni: 14 }],
  [/tropic|equator|giungla/i, { media: 27, stagioni: 3, umido: 0.6 }],
  [/desert/i, { media: 27, stagioni: 11, umido: 0.04 }],
  [/torrid|caldissim|rovent/i, { media: 28 }],
  [/mediterrane/i, { media: 17, stagioni: 8, umido: 0.28 }],
  [/subartic|gelid|nordic|freddissim/i, { media: 0, stagioni: 13 }],
  [/\bfredd|rigid(?!i)/i, { media: 5 }],
  [/\bcald/i, { media: 21 }],
  [/montagn|montan|alpin/i, { media: 6, stagioni: 11, vento: 0.5 }],
  [/palud/i, { umido: 0.6, vento: 0.15 }],
  [/cost[ae]|costier|marittim|\bmare\b|oceanic/i, { stagioni: 7, vento: 0.6 }],
];
/** Quello che si aggiunge a tutto il resto. */
const DETTAGLI: [RegExp, (c: Clima) => Clima][] = [
  [
    /inverni?\s+(?:\p{L}+\s+)?(rigid|gelid|dur|lung|fredd)/iu,
    (c) => ({ ...c, stagioni: c.stagioni + 4, media: c.media - 2 }),
  ],
  [/inverni?\s+(?:\p{L}+\s+)?mit/iu, (c) => ({ ...c, stagioni: Math.max(2, c.stagioni - 4), media: c.media + 2 })],
  [/estat[ei]\s+(?:\p{L}+\s+)?(torrid|cald|rovent)/iu, (c) => ({ ...c, stagioni: c.stagioni + 3, media: c.media + 2 })],
  [/piov|piogg|umid|nebbi|monson/i, (c) => ({ ...c, umido: Math.min(0.8, c.umido + 0.25) })],
  [/arid|secc|siccit/i, (c) => ({ ...c, umido: Math.min(c.umido, 0.08) })],
  [/vent/i, (c) => ({ ...c, vento: Math.min(0.9, c.vento + 0.3) })],
];
export function leggiClima(clima: string, terreno = ""): Clima {
  const da = (t: string, c: Clima) => PAROLE.filter(([r]) => r.test(t)).reduceRight((x, [, y]) => ({ ...x, ...y }), c);
  // «Inverni rigidi» parla dell'inverno, non di tutto l'anno.
  const tutto = clima.replace(/(inverni?|estat[ei])\s+[\p{L} ]+/giu, "");
  return DETTAGLI.reduce((c, [r, f]) => (r.test(clima) ? f(c) : c), da(tutto, da(terreno, TEMPERATO)));
}

/** Un numero da 0 a 1 che dipende solo da queste parole. */
function sorte(t: string): number {
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Il tempo ha memoria: ogni giorno assomiglia a quelli accanto. Vicino a 0 o a 1 è raro, come dev'essere. */
const tira = (seme: string, che: string, giorno: number): number =>
  [0, 1, 2].reduce((n, k) => n + sorte(`${seme}|${che}|${giorno + k}`) * [0.25, 0.5, 0.25][k]!, 0);
/** Riporta la somma di tre dadi a una probabilità: sotto `p` cade circa una volta su 1/p. */
const PARI = Array.from({ length: 4000 }, (_, i) => tira("conto", "x", i * 3)).sort((a, b) => a - b);
const quota = (v: number): number => {
  let a = 0,
    b = PARI.length;
  while (a < b) {
    const m = (a + b) >> 1;
    if (PARI[m]! < v) a = m + 1;
    else b = m;
  }
  return a / PARI.length;
};

/** `stagione`: 0 nel cuore dell'inverno, 0,5 in piena estate. */
export function meteo(c: Clima, giorno: number, stagione: number, seme: string): Tempo {
  const caso = (che: string) => quota(tira(seme, che, giorno));
  const gradi = Math.round(c.media - c.stagioni * Math.cos(stagione * 2 * Math.PI) + (caso("gradi") - 0.5) * 12);
  const bagna = caso("cielo"),
    aria = caso("vento");
  let vento: Tempo["vento"] = aria < c.vento * 0.25 ? "vento forte" : aria < c.vento ? "vento" : "";
  let cielo: Tempo["cielo"];
  if (bagna < c.umido * 0.18) cielo = gradi <= 0 ? "bufera" : gradi >= 18 ? "temporale" : "pioggia battente";
  else if (bagna < c.umido * 0.7) cielo = gradi <= 1 ? "neve" : "pioggia";
  else if (bagna < c.umido * 0.95 && !vento && gradi < 18) cielo = "nebbia";
  else if (bagna < c.umido * 1.2) cielo = "coperto";
  else cielo = bagna < c.umido * 1.2 + 0.2 ? "velato" : "sereno";
  if (cielo === "bufera") vento = "vento forte";
  return { gradi, cielo, vento };
}
const CIELO: Record<Tempo["cielo"], string> = {
  sereno: "Cielo sereno",
  velato: "Qualche nuvola",
  coperto: "Cielo coperto",
  nebbia: "Nebbia",
  pioggia: "Pioggia",
  "pioggia battente": "Pioggia battente",
  temporale: "Temporale",
  neve: "Neve",
  bufera: "Bufera di neve",
};
const sente = (g: number): string =>
  g <= -18
    ? "freddo estremo"
    : g <= 0
      ? "gelo"
      : g < 10
        ? "freddo"
        : g < 17
          ? "fresco"
          : g < 25
            ? "mite"
            : g < 33
              ? "caldo"
              : g < 38
                ? "caldo pesante"
                : "caldo estremo";
/** «Pioggia battente, vento forte, freddo». */
export const dici = (t: Tempo): string =>
  [CIELO[t.cielo], t.cielo === "bufera" ? "" : t.vento, sente(t.gradi)].filter(Boolean).join(", ");
export function effetti(t: Tempo): Effetto[] {
  return [
    ...(t.gradi <= -18 ? ["gelo" as const] : []),
    ...(t.gradi >= 38 ? ["caldo" as const] : []),
    ...(["pioggia battente", "temporale", "bufera"].includes(t.cielo) ? ["precipitazioni" as const] : []),
    ...(t.vento === "vento forte" ? ["vento" as const] : []),
    ...(t.cielo === "nebbia" ? ["nebbia" as const] : []),
  ];
}
