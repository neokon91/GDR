// IL BLOCCO DELLE STATISTICHE: quello di un mostro, come lo stampano i manuali di D&D in italiano (2014 e 2024).
// Si incolla intero e se ne leggono i valori; quello che non si riconosce torna in `resto`.
import { lista, oggetto, pieno, testo, type Dati } from "./valori";

const TIPI: [string, RegExp][] = [
  ["non morto", /\bnon[ -]mort[oi]\b/i],
  ["aberrazione", /\baberrazion[ei]\b/i],
  ["bestia", /\bbesti[ae]\b/i],
  ["celestiale", /\bcelestial[ei]\b/i],
  ["costrutto", /\bcostrutt[oi]\b/i],
  ["drago", /\bdrag(?:o|hi)\b/i],
  ["elementale", /\belemental[ei]\b/i],
  ["folletto", /\bfollett[oi]\b/i],
  ["gigante", /\bgigant[ei]\b/i],
  ["immondo", /\bimmond[oi]\b/i],
  ["melma", /\bmelm[ae]\b/i],
  ["mostruosità", /\bmostruosit[àa](?![a-zà-ù])/i],
  ["umanoide", /\bumanoid[ei]\b/i],
  ["vegetale", /\bvegetal[ei]\b/i],
];
const TAGLIE: [string, RegExp][] = [
  ["minuscola", /\bminuscol[aoe]\b/i],
  ["piccola", /\bpiccol[aoe]\b/i],
  ["media", /\bmedi[aoe]\b/i],
  ["grande", /\bgrand[ei]\b/i],
  ["enorme", /\benorm[ei]\b/i],
  ["mastodontica", /\bmastodontic(?:a|o|he)\b/i],
];
const SEI = ["forza", "destrezza", "costituzione", "intelligenza", "saggezza", "carisma"];
const SEZIONI: [string, RegExp][] = [
  ["azioni_bonus", /^azioni bonus$/i],
  ["azioni_leggendarie", /^azioni leggendarie$/i],
  ["reazioni", /^reazion[ei]$/i],
  ["azioni", /^azioni$/i],
  ["tratti", /^tratti$/i],
];
const TITOLI: Record<string, string> = {
  tratti: "Tratti",
  azioni: "Azioni",
  azioni_bonus: "Azioni bonus",
  reazioni: "Reazioni",
  azioni_leggendarie: "Azioni leggendarie",
};
/** I dati a riga: l'etichetta dei manuali, e il campo in cui vanno. */
const RIGHE: [string, RegExp][] = [
  ["ca", /^(?:CA|Classe Armatura)\b/i],
  ["pf", /^(?:PF|Punti Ferita)\b/i],
  ["iniziativa", /^Iniziativa\b/i],
  ["velocita", /^Velocità(?![a-zà-ù])/i],
  ["tiri_salvezza", /^Tiri salvezza\b/i],
  ["abilita", /^Abilità(?![a-zà-ù])/i],
  ["vulnerabilita", /^Vulnerabilità(?![a-zà-ù])(?: a[li]? dann[oi])?/i],
  ["resistenze", /^Resistenz[ae]\b(?! (?:leggendari|alla magia|magic))(?: a[li]? dann[oi])?/i],
  ["condizioni", /^Immunità alle condizioni\b/i],
  ["immunita", /^Immunità(?![a-zà-ù])(?: a[li]? dann[oi])?/i],
  ["sensi", /^Sensi\b/i],
  ["lingue", /^(?:Lingue|Linguaggi)\b/i],
  ["gs", /^(?:GS|Sfida|Grado di sfida)\b/i],
  ["bc", /^Bonus di competenza\b/i],
];
const numero = (s: string | undefined) =>
  s === undefined ? undefined : Number(s.replace(/[−–]/g, "-").replace(/\s/g, ""));
const coppie = (s: string): [string, number][] =>
  [...s.matchAll(/([A-Za-zÀ-ù][A-Za-zÀ-ù' ]*?)\s*:?\s*([+−–-]\s*\d+)/g)].map((m) => [m[1]!.trim(), numero(m[2])!]);
const carattere = (s: string) => SEI.find((k) => k.startsWith(s.toLowerCase().slice(0, 3)));
/** Con che cosa comincia una frase, e non il nome di un'azione. */
const FRASE =
  /^(?:(?:all|dall|nell|sull|dell|un|l)['’]|(?:il|lo|la|i|gli|le|un|uno|una|se|ogni|quando|finché|dopo|prima|qualsiasi|questo|questa|colpito|mancato|fallimento|successo|tiro salvezza|tiro per colpire|altrimenti|inoltre|in|al|alla|a|non|può|per|con|una volta|tutte|tutti|entrambi|ciascuna|essa|esso)(?:\s|$))/i;
/** «Dr. Hess»: il punto non chiude il nome. */
const ABBREVIATO = /(?:^|\s)(?:dr|dott|sig|es|ecc|art|pag|p|n)$/i;
/**
 * «Multiattacco. Il goblin…»: il nome e quello che segue. `finita`: la riga prima si era chiusa. `prima`: è la prima di una
 * sezione, dove un nome ci vuole: «Il conto è aperto. Ogni creatura…».
 */
export function voceDi(r: string, finita: boolean, prima = false): { nome: string; testo: string } | null {
  if (!finita) return null;
  const m = /^([A-ZÀ-Ý][^.:?]{1,70}?(?:\([^)]*\))?)\.(?:\s+(\S.*))?$/.exec(r);
  if (!m || ABBREVIATO.test(m[1]!)) return null;
  // «Non Puoi Sfuggire alla Legge» comincia come una frase, ma le maiuscole dicono che è un nome.
  const lunghe = m[1]!
      .replace(/\([^)]*\)/, "")
      .split(/[\s'’]+/)
      .filter((x) => x.length > 4),
    maiuscole = lunghe.length > 1 && lunghe.every((x) => /^[A-ZÀ-Ý]/.test(x));
  const nome = prima && !!m[2] && m[1]!.split(/\s+/).length <= 5;
  if (!maiuscole && !nome && FRASE.test(m[1]!)) return null;
  return m[1]!
    .replace(/\([^)]*\)/, "")
    .trim()
    .split(/\s+/).length <= 7
    ? { nome: m[1]!.trim(), testo: m[2] ?? "" }
    : null;
}
export const chiusa = (r: string): boolean => /[.!?):]\*?$/.test(r);
/** Un nome con una parentesi spezzata a fine riga: «Ira della natura (si ricarica dopo un riposo» / «breve). Quando…». */
export const ricuci = (righe: string[]): string[] =>
  righe.reduce<string[]>((o, x) => {
    const su = o.at(-1);
    if (
      su &&
      /^\**[A-ZÀ-Ý][^.:(]{1,60}\([^)]*$/.test(su.trim()) &&
      x.includes(")") &&
      (o.length < 2 || !o.at(-2)!.trim() || chiusa(o.at(-2)!.trim()) || o.at(-2)!.length < 25)
    )
      o[o.length - 1] = `${su.trimEnd()} ${x.trim()}`;
    else o.push(x);
    return o;
  }, []);

/** Le sei caratteristiche, e i tiri salvezza dove il manuale li scrive accanto. */
function sei(t: string): { valori: Dati; salvezze: Dati; via: string } {
  const valori: Dati = {},
    salvezze: Dati = {};
  // Del 2014: le sei sigle, poi i sei valori.
  const fila = /\bFOR\s+DES\s+COS\s+INT\s+SAG\s+CAR\s+((?:\d{1,2}\s*\(\s*[+−–-]?\s*\d+\s*\)\s*){6})/i.exec(t);
  if (fila) {
    [...fila[1]!.matchAll(/(\d{1,2})\s*\(/g)].forEach((m, i) => (valori[SEI[i]!] = Number(m[1])));
    return { valori, salvezze, via: t.replace(fila[0], "\n") };
  }
  let via = t;
  for (const k of SEI) {
    const m = new RegExp(
      `(?:^|[\\s|])(?:${k}|${k.slice(0, 3)})[\\s|:]+(\\d{1,2})(?!\\d|[.,]\\d|\\s*m\\b)(?:[\\s|]*\\(?([+−–-]?\\s?\\d{1,2})\\)?(?:[\\s|]+([+−–-]\\s?\\d{1,2}))?)?`,
      "i",
    ).exec(via);
    if (!m) continue;
    valori[k] = Number(m[1]);
    const mod = Math.floor((Number(m[1]) - 10) / 2),
      ts = numero(m[3]);
    if (ts !== undefined && ts !== mod) salvezze[k] = ts;
    via = via.replace(m[0], "\n");
  }
  return Object.keys(valori).length === 6 ? { valori, salvezze, via } : { valori: {}, salvezze: {}, via: t };
}

export function leggiBlocco(incollato: string): { gioco: Dati; genere: string; resto: string } {
  const gioco: Dati = {},
    resto: string[] = [];
  let genere = "";
  // Una parola spezzata a fine riga nel PDF torna intera.
  const pulito = incollato.replace(/\r/g, "").replace(/([a-zà-ù])-\n([a-zà-ù])/g, "$1$2"),
    inGrassetto = /^\s*\*{2,3}[^*\n]+[.]\s*\*{2,3}/m.test(pulito);
  // Prima della prima voce con un nome stanno i dati; il resto è diviso in sezioni.
  const righe = ricuci(pulito.split("\n")),
    sezioneDi = (r: string) => SEZIONI.find(([, re]) => re.test(r.replace(/[#*_:]/g, "").trim()))?.[0];
  const voce = (r: string, finita: boolean, prima = false): { nome: string; testo: string } | null => {
    const g = /^\*{2,3}([^*]+?)[.]?\s*\*{2,3}\s*[.]?\s*(.*)$/.exec(r);
    // «**Colpito:**» è un pezzo dell'azione, non un'altra azione.
    if (g?.[1]!.trim().endsWith(":")) return null;
    if (g) return { nome: g[1]!.trim(), testo: g[2]! };
    return inGrassetto ? null : voceDi(r, finita, prima);
  };
  const primaSezione = righe.findIndex((r) => sezioneDi(r)),
    testa = righe.slice(0, primaSezione < 0 ? undefined : primaSezione),
    { valori, salvezze, via } = sei(testa.join("\n").replace(/\bMOD\.?\s+(?:TS|SAL\w*)\b/gi, " "));
  Object.assign(gioco, valori);
  if (Object.keys(salvezze).length) gioco.tiri_salvezza = salvezze;

  // --- I dati in cima ---
  const dati: Record<string, string> = {},
    entrate: string[] = [];
  let ultimo = "";
  const nudo = via
    .replace(/\*\*/g, inGrassetto ? "**" : "")
    // «CA 15 Iniziativa +2 (12)» sta su una riga sola.
    .replace(/(\S)[ \t|]+(\*{0,2}Iniziativa\b)/g, "$1\n$2")
    .split("\n");
  for (const [i, cruda] of nudo.entries()) {
    const r = cruda.trim(),
      liscia = r
        .replace(/\*/g, "")
        .replace(/^[-•]\s*/, "")
        .trim();
    if (!liscia || /^[-\s_|,;]+$/.test(liscia)) continue;
    const come = RIGHE.find(([k, re]) => re.test(liscia) && !(k in dati));
    if (come && !entrate.length) {
      ultimo = come[0];
      dati[ultimo] = liscia.replace(come[1], "").replace(/^[\s:.]+/, "");
      continue;
    }
    const sciame = /\bsciame\b/i.test(liscia),
      // Uno sciame senza altro è di bestie.
      tipo = TIPI.find(([, re]) => re.test(liscia)) ?? (sciame ? TIPI.find(([k]) => k === "bestia") : undefined),
      taglie = TAGLIE.filter(([, re]) => re.test(liscia)).sort((a, b) => liscia.search(a[1]) - liscia.search(b[1]));
    if (!genere && !ultimo && tipo && taglie.length && liscia.length < 120) {
      genere = tipo[0];
      gioco.creatura = sciame ? "sciame" : genere;
      // «Sciame medio di bestie minuscole»: conta quella dello sciame.
      gioco.taglia = (sciame ? taglie.slice(0, 1) : taglie).map(([k]) => k).join(" o ");
      continue;
    }
    // La prima riga è il nome della creatura, anche se ha un punto: «Dr. Hess».
    const x = i > 0 || r.startsWith("**") ? voce(r, true) : null;
    // Un nome senza testo conta solo dopo i dati: prima, «Nessuno l'ha vista.» è una frase.
    if (entrate.length || (x && (x.testo || Object.keys(dati).length))) entrate.push(r);
    // Una riga di dati andata a capo.
    else if (ultimo && !sezioneDi(r)) dati[ultimo] += ` ${liscia}`;
    // La prima riga è il nome: sta già altrove.
    else if (i > 0 || nudo.length === 1) resto.push(r);
  }
  const metti = (k: string, v: unknown) => pieno(v) && (gioco[k] = v),
    minuscola = (s = "") => s.trim().replace(/\.$/, "").toLowerCase();
  metti("ca", numero(/^(\d+)/.exec(dati.ca ?? "")?.[1]));
  const pf = /^(\d+)(?:\s*\(([^)]*d[^)]*)\))?/.exec(dati.pf ?? "");
  if (pf) {
    gioco.pf = gioco.pf_max = Number(pf[1]);
    metti("dadi_vita", pf[2]?.trim());
  }
  metti("iniziativa", numero(/^([+−–-]?\s*\d+)/.exec(dati.iniziativa ?? "")?.[1]));
  metti("velocita", minuscola(dati.velocita));
  for (const [nome, n] of coppie(dati.tiri_salvezza ?? "")) {
    const k = carattere(nome);
    if (k) gioco.tiri_salvezza = { ...oggetto(gioco.tiri_salvezza), [k]: n };
  }
  const abilita = coppie(dati.abilita ?? "").map(([k, n]) => [k.charAt(0).toUpperCase() + k.slice(1), n]);
  if (abilita.length) gioco.abilita = Object.fromEntries(abilita) as Dati;
  metti("vulnerabilita", minuscola(dati.vulnerabilita));
  metti("resistenze", minuscola(dati.resistenze));
  metti("immunita", [minuscola(dati.immunita), minuscola(dati.condizioni)].filter(Boolean).join("; "));
  metti("sensi", minuscola(dati.sensi));
  if (!/^[-—–]?$/.test(dati.lingue ?? "")) metti("lingue", dati.lingue!.replace(/\.$/, ""));
  const gs = /^(\d+(?:\/\d+)?)/.exec(dati.gs ?? "")?.[1];
  if (gs) {
    gioco.gs = gs;
    metti(
      "pe",
      /(?:PE|punti esperienza)\s*:?\s*([\d.]*\d)/i.exec(dati.gs!)?.[1] ?? /([\d.]*\d)\s*PE\b/i.exec(dati.gs!)?.[1],
    );
    const n = gs.includes("/") ? 0 : Number(gs);
    gioco.bc =
      numero(/BC\s*([+]?\d+)/i.exec(dati.gs!)?.[1] ?? /(\d+)/.exec(dati.bc ?? "")?.[1]) ??
      2 + Math.floor(Math.max(0, n - 1) / 4);
  }

  // --- Tratti, azioni, reazioni ---
  let dove = "tratti",
    finita = true,
    appena = false;
  const suoi: Record<string, { nome: string; testo: string }[]> = {};
  for (const cruda of [...entrate, ...(primaSezione < 0 ? [] : righe.slice(primaSezione))]) {
    const r = cruda.trim(),
      s = sezioneDi(r);
    if (!r) continue;
    if (s) {
      dove = s;
      finita = appena = true;
      continue;
    }
    const qui = (suoi[dove] ??= []),
      x = voce(r, finita, appena && dove !== "azioni_leggendarie");
    appena = false;
    if (x) qui.push(x);
    else if (qui.length) qui.at(-1)!.testo += `${finita ? "\n" : " "}${r}`;
    // «Il drago può effettuare 3 azioni leggendarie…»: l'introduzione della sezione.
    else if (dove === "azioni_leggendarie") qui.push({ nome: "Come si usano", testo: r });
    else resto.push(r);
    finita = chiusa(r);
  }
  for (const [k, v] of Object.entries(suoi)) if (v.length) gioco[k] = v;
  return { gioco, genere, resto: resto.join("\n") };
}

/** Il contrario: le statistiche di una voce scritte per esteso, da cambiare a mano. */
export function scriviBlocco(g: Dati): string {
  const segno = (n: unknown) => (Number(n) < 0 ? String(n) : `+${testo(n)}`),
    insieme = (v: unknown) =>
      Object.entries(oggetto(v))
        .map(([k, n]) => `${k.charAt(0).toUpperCase()}${k.slice(1)} ${segno(n)}`)
        .join(", "),
    riga = (come: string, v: string) => (v ? `**${come}** ${v}` : ""),
    [tipo, taglia] = [testo(g.creatura), testo(g.taglia)];
  const sciame = tipo === "sciame";
  return [
    [sciame ? "Sciame di bestie" : tipo && tipo.charAt(0).toUpperCase() + tipo.slice(1), taglia]
      .filter(Boolean)
      .join(", taglia "),
    riga("CA", testo(g.ca)),
    riga("Iniziativa", pieno(g.iniziativa) ? segno(g.iniziativa) : ""),
    riga("PF", [testo(g.pf_max ?? g.pf), pieno(g.dadi_vita) && `(${testo(g.dadi_vita)})`].filter(Boolean).join(" ")),
    riga("Velocità", testo(g.velocita)),
    SEI.flatMap((k) => (pieno(g[k]) ? [`${k.slice(0, 3).toUpperCase()} ${testo(g[k])}`] : [])).join(", "),
    riga("Tiri salvezza", insieme(g.tiri_salvezza)),
    riga("Abilità", insieme(g.abilita)),
    riga("Vulnerabilità", testo(g.vulnerabilita)),
    riga("Resistenze", testo(g.resistenze)),
    riga("Immunità", testo(g.immunita)),
    riga("Sensi", testo(g.sensi)),
    riga("Lingue", testo(g.lingue)),
    riga(
      "GS",
      pieno(g.gs)
        ? `${testo(g.gs)} (${[pieno(g.pe) && `PE ${testo(g.pe)}`, pieno(g.bc) && `BC +${testo(g.bc)}`].filter(Boolean).join("; ")})`
        : "",
    ),
    ...Object.entries(TITOLI).flatMap(([k, titolo]) => {
      const v = lista(g[k]).map(oggetto);
      return v.length ? [`\n### ${titolo}`, v.map((x) => `**${testo(x.nome)}.** ${testo(x.testo)}`).join("\n\n")] : [];
    }),
  ]
    .filter(Boolean)
    .join("\n");
}
