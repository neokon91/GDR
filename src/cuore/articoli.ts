/**
 * @file Concordanza di articoli e preposizioni con i nomi inseriti nei modelli di frase: «per» + «Ordine del Prisma»
 * produce «per l'Ordine del Prisma». I nomi non riconosciuti restano invariati.
 */
import { senzaLink } from "./modello";

type Forma = "il" | "lo" | "la" | "i" | "gli" | "le";
/** Preposizioni articolate; le altre preposizioni restano separate dall'articolo. */
const UNITE: Record<string, Record<Forma, string>> = {
  di: { il: "del", lo: "dello", la: "della", i: "dei", gli: "degli", le: "delle" },
  a: { il: "al", lo: "allo", la: "alla", i: "ai", gli: "agli", le: "alle" },
  da: { il: "dal", lo: "dallo", la: "dalla", i: "dai", gli: "dagli", le: "dalle" },
  in: { il: "nel", lo: "nello", la: "nella", i: "nei", gli: "negli", le: "nelle" },
  su: { il: "sul", lo: "sullo", la: "sulla", i: "sui", gli: "sugli", le: "sulle" },
};
/** Parole iniziali di un nome proprio che richiedono l'articolo. Porto, Borgo e Casa di norma non lo richiedono. */
const MASCHILI =
  "bosco|circolo|clan|collegio|consiglio|culto|deserto|ducato|faro|fiume|impero|lago|mar|mare|mercato|monastero|mulino|ordine|palazzo|principato|quartiere|regno|santuario|sindacato|sodalizio|tempio|tribunale";
const FEMMINILI =
  "accademia|alleanza|baia|banda|bottega|chiesa|città|compagnia|confraternita|congrega|contea|corporazione|corte|foresta|fratellanza|gente|gilda|isola|lega|locanda|miniera|palude|repubblica|setta|società|sorellanza|taverna|torre|valle";
const COMUNE = new RegExp(`^(?:(${MASCHILI})|(${FEMMINILI}))(?= )`, "i");
const DAVANTI = /^(?:(il|lo|la|i|gli|le) |(l)['’])(?=\S)/i;
/** Suoni iniziali che richiedono «lo»: s impura, z, gn, ps, x, y. */
const DURO = /^(s[^aeiouàèéìòùh\s]|z|gn|ps|x|y)/i;
const VOCALE = /^[aeiouàèéìòù]/i;

/** Articolo di un nome e nome privo di articolo. */
function articolo(nome: string): { forma: Forma; eliso: boolean; resto: string } | null {
  const m = DAVANTI.exec(nome);
  if (m) {
    const resto = nome.slice(m[0].length);
    return { forma: m[2] ? "lo" : (m[1]!.toLowerCase() as Forma), eliso: !!m[2], resto };
  }
  const c = COMUNE.exec(nome);
  if (!c) return null;
  const eliso = VOCALE.test(nome);
  return { forma: c[2] ? "la" : eliso || DURO.test(nome) ? "lo" : "il", eliso, resto: nome };
}

/**
 * `davanti`: testo che precede il nome, cioè una preposizione, una stringa vuota a inizio frase o altro testo
 * invariabile.
 */
export function conArticolo(davanti: string, link: string): string {
  const solo = /^\[\[[^\]]+\]\]$/.test(link),
    nome = solo ? senzaLink(link) : "",
    art = nome ? articolo(nome) : null;
  if (!art) return `${davanti}${davanti ? " " : ""}${link}`;
  const detto = art.resto === nome ? link : link.replace(/^\[\[([^\]|]+)(?:\|[^\]]*)?\]\]$/, `[[$1|${art.resto}]]`),
    unita = UNITE[davanti.toLowerCase()]?.[art.forma],
    parola = unita ?? `${davanti}${davanti ? " " : ""}${art.forma}`,
    // Elisione di «dello» e «della» davanti a vocale: «dell'Ordine».
    testa = art.eliso ? `${parola.replace(/[oa]$/, "")}'` : `${parola} `;
  return davanti && /^[A-Z]/.test(davanti) ? testa.charAt(0).toUpperCase() + testa.slice(1) + detto : testa + detto;
}

const DOVE =
  /(?:(^|[^\p{L}'’])([Dd]i|[Aa]|[Dd]a|[Ii]n|[Ss]u|[Cc]on|[Pp]er|[Tt]ra|[Ff]ra|[Cc]ontro|[Vv]erso) )?\{([^{}]+)\}/gu;
/**
 * Sostituisce i segnaposti di un modello. `chi` restituisce il valore di una chiave; ai nomi del mondo è aggiunto
 * l'articolo.
 */
export const riempi = (modello: string, chi: (k: string) => string): string =>
  modello.replace(DOVE, (preso, avanti: string | undefined, prep: string | undefined, k: string, dove: number) => {
    const v = chi(k);
    if (prep) return (avanti ?? "") + conArticolo(prep, v);
    return dove === 0 && /^ \p{Ll}/u.test(modello.slice(preso.length)) ? conArticolo("", v) : v;
  });
