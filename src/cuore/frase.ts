// FRASE: che rapporto dice il testo attorno a un nome citato. «Vi comanda [[Ersilia]]» propone chi controlla il posto;
// «nemico della [[Compagnia]]» una rivalità. È una proposta da mettere per prima, non una scelta: la frase può mentire.
import type { Verso } from "./modello";

/** Le parole dette prima del nome, e i rapporti che possono voler dire: vale il primo che fra le due note esiste. */
const DETTI: [string, string[]][] = [
  // Il soggetto è il nome citato: «la guida [[X]]», «vi comanda [[X]]».
  ["(?:la|lo|li|le|vi|ci|chi) (?:guida|comanda|governa|dirige|regge)", ["-guida", "-controlla"]],
  ["(?:guidat|comandat|governat|dirett|rett)[oaie] da\\p{L}*", ["-guida", "-controlla"]],
  [
    "(?:la|lo|li|le) (?:possiede|custodisce|tiene)|(?:tenut|custodit|possedut)[oaie] da\\p{L}*",
    ["-possiede", "-controlla"],
  ],
  ["(?:vi|ci) sied(?:e|ono)|ne fanno parte|(?:tra|fra) i (?:suoi )?membri", ["-fa_parte_di"]],
  ["(?:vi|ci) (?:abita|vive|vivono|abitano)", ["-si_trova_in", "-abita", "-abitano"]],
  ["(?:la|lo|li|le) (?:venera|venerano|prega|pregano)|venerat[oaie] da\\p{L}*", ["-venera"]],
  ["(?:creat|fondat|fatt|costruit|forgiat|scritt)[oaie] da\\p{L}*", ["-ha_creato"]],
  ["(?:ripescat|trovat|rubat|portat)[oaie] da\\p{L}*", ["-possiede", "-cerca"]],
  ["(?:la|lo|li|le) (?:teme|temono|venera|venerano)(?: a\\p{L}*| in)?", ["-venera"]],
  // «Pesatore capo della Compagnia» ne fa parte: non la guida.
  ["\\p{L}{4,} capo de\\p{L}*", ["fa_parte_di"]],
  ["(?:causat|provocat|scatenat)[oaie] da\\p{L}*", ["-causa"]],
  // Il soggetto è questa nota.
  [
    "guida|comanda|dirige|capitan[oa] de\\p{L}*|a?\\s?capo de\\p{L}*|governa(?:tore|trice de\\p{L}*| de\\p{L}*)?",
    ["guida", "controlla"],
  ],
  ["nemic[oahie]+ (?:giurat[oa] )?d\\p{L}*|rivale d\\p{L}*|odia|contro|in guerra con", ["nemico_di"]],
  ["alleat[oaie] (?:di|de|del|con|dell|della|dei)\\p{L}*|amic[oa] d\\p{L}*", ["alleato_di"]],
  ["(?:fratell|sorell|cugin|zi|nipot|parent|mogli|marit|gemell)[oaei]? d\\p{L}*", ["parente_di"]],
  ["figli[oa]? d\\p{L}*", ["-genitore_di", "parente_di"]],
  ["(?:padre|madre) d\\p{L}*", ["genitore_di"]],
  ["maestr[oa] d\\p{L}*", ["maestro_di"]],
  ["alliev[oa] d\\p{L}*", ["-maestro_di"]],
  ["al servizio d\\p{L}*|serve|servono|lavora(?:no)? per", ["serve", "fa_parte_di"]],
  ["membr[oi] d\\p{L}*|(?:fa|fanno) parte d\\p{L}*|appart\\p{L}+ a\\p{L}*", ["fa_parte_di", "si_trova_in"]],
  ["deve\\p{L}*(?: [^,.]{0,20})? a\\p{L}*|in debito con", ["deve_a"]],
  ["(?:ha |hanno )?tradi\\p{L}*", ["ha_tradito"]],
  ["ama|innamorat[oa] d\\p{L}*", ["ama"]],
  ["cerca(?:no)?|caccia(?:no)?|insegu\\p{L}*", ["cerca", "caccia"]],
  ["possiede|possiedono|custodisc\\p{L}*", ["possiede", "controlla"]],
  ["sede (?:a|ad|in|ne\\p{L}*|su\\p{L}*)", ["ha_sede_in"]],
  ["vicin[oa] a\\p{L}*|accanto a\\p{L}*|di fronte a\\p{L}*", ["vicino_a"]],
  ["(?:conduce|porta) a\\p{L}*", ["collega"]],
  ["(?:nat[oa]|originari[oa]|vien\\p{L}*|arriv\\p{L}*) (?:a|ad|in|da|d|su)\\p{L}*", ["viene_da"]],
  ["parla(?:no)?", ["parla"]],
  ["venera(?:no)?|prega(?:no)?", ["venera"]],
  ["(?:ha |hanno )?(?:causat[oa]|provoca\\p{L}*|scaten\\p{L}*)|inizio d\\p{L}*", ["causa"]],
  ["(?:guardian[oa]|custode) de\\p{L}*", ["controlla", "possiede"]],
  ["(?:rifugio|covo|base|sede|quartier generale) de\\p{L}*", ["-ha_sede_in", "-si_trova_in"]],
  ["(?:affond|distrus|distrugg|colp|bruci|travol)\\p{L}*", ["coinvolge", "colpisce", "causa"]],
  ["abitano|abita|(?:vive|vivono|crescono?)[^,]{0,40} (?:in|ne|su|de)\\p{L}*", ["si_trova_in"]],
  // Per ultima la preposizione sola: «a [[Porto Lungo]]» dice dove.
  [
    "a|ad|in|ne\\p{L}{1,4}|al|allo|alla|alle|ai|agli|all|sul|sull|sulla|sugli|sulle|sotto|sopra|presso|attorno a\\p{L}*",
    ["si_trova_in", "ha_sede_in", "coinvolge", "racconta_di"],
  ],
];
// Fra il detto e il nome può restare un articolo, un aggettivo o un'apposizione breve.
const REGOLE = DETTI.map(
  ([detto, rapporti], i) =>
    [
      new RegExp(
        `(?:^|[^\\p{L}])(?:${detto})['’]?\\s*${i === DETTI.length - 1 ? "" : "(?:\\p{L}+['’]?\\s*){0,2}"}$`,
        "iu",
      ),
      rapporti,
    ] as const,
);
const LINK = /\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g;

/** Le parole prima di ogni nome citato, dentro la sua frase. In un elenco il secondo nome ha le parole del primo. */
export function primaDi(testo: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const frase of testo
    .replace(/^---\n[\s\S]*?\n---\n/, "")
    .replace(/```[\s\S]*?```/g, "")
    .split(/[.;:!?\n]+/)) {
    let da = 0,
      detto = "";
    for (const m of frase.matchAll(LINK)) {
      const fra = frase.slice(da, m.index);
      if (!(da > 0 && /^\s*(?:,|e|ed|o|,? e)?\s*(?:il|lo|la|i|gli|le|l['’])?\s*$/i.test(fra))) detto = fra;
      da = m.index + m[0].length;
      const nome = m[1]!.split("#")[0]!.trim();
      out.set(nome, [...(out.get(nome) ?? []), detto]);
    }
  }
  return out;
}
/** Il rapporto che quelle parole suggeriscono fra i possibili, se ce n'è uno. */
export function suggerito(detti: string[], versi: Verso[]): Verso | null {
  for (const [re, rapporti] of REGOLE)
    for (const d of detti)
      if (re.test(d))
        for (const r of rapporti) {
          const v = versi.find(
            (x) =>
              x.relazione.id === r.replace("-", "") &&
              (x.inversa === r.startsWith("-") || x.relazione.etichetta === x.relazione.inversa),
          );
          if (v) return v;
        }
  return null;
}
