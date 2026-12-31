// ARTICOLI: un nome del mondo dentro una frase pronta. «Lavora per» più «Ordine del Prisma» fa «per l'Ordine del Prisma»;
// «vive a» più «Il Sodalizio» fa «vive al Sodalizio». Un nome che non si riconosce resta com'è, che è quasi sempre giusto.
import { senzaLink } from "./modello";

type Forma = "il" | "lo" | "la" | "i" | "gli" | "le";
/** Come si unisce una preposizione all'articolo: il resto si scrive staccato. */
const UNITE: Record<string, Record<Forma, string>> = {
  di: { il: "del", lo: "dello", la: "della", i: "dei", gli: "degli", le: "delle" },
  a: { il: "al", lo: "allo", la: "alla", i: "ai", gli: "agli", le: "alle" },
  da: { il: "dal", lo: "dallo", la: "dalla", i: "dai", gli: "dagli", le: "dalle" },
  in: { il: "nel", lo: "nello", la: "nella", i: "nei", gli: "negli", le: "nelle" },
  su: { il: "sul", lo: "sullo", la: "sulla", i: "sui", gli: "sugli", le: "sulle" },
};
/** Le parole che, in testa a un nome proprio, vogliono comunque l'articolo. Porto, Borgo e Casa di solito no. */
const MASCHILI =
  "bosco|circolo|clan|collegio|consiglio|culto|deserto|ducato|faro|fiume|impero|lago|mar|mare|mercato|monastero|mulino|ordine|palazzo|principato|quartiere|regno|santuario|sindacato|sodalizio|tempio|tribunale";
const FEMMINILI =
  "accademia|alleanza|baia|banda|bottega|chiesa|città|compagnia|confraternita|congrega|contea|corporazione|corte|foresta|fratellanza|gente|gilda|isola|lega|locanda|miniera|palude|repubblica|setta|società|sorellanza|taverna|torre|valle";
const COMUNE = new RegExp(`^(?:(${MASCHILI})|(${FEMMINILI}))(?= )`, "i");
const DAVANTI = /^(?:(il|lo|la|i|gli|le) |(l)['’])(?=\S)/i;
/** Davanti a s impura, z, gn, ps, x, y non si dice «il». */
const DURO = /^(s[^aeiouàèéìòùh\s]|z|gn|ps|x|y)/i;
const VOCALE = /^[aeiouàèéìòù]/i;

/** L'articolo di un nome, e il nome senza. */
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

/** `davanti` è quello che precede il nome nella frase: una preposizione, niente (apre la frase), o altro che non cambia. */
export function conArticolo(davanti: string, link: string): string {
  const solo = /^\[\[[^\]]+\]\]$/.test(link),
    nome = solo ? senzaLink(link) : "",
    art = nome ? articolo(nome) : null;
  if (!art) return `${davanti}${davanti ? " " : ""}${link}`;
  const detto = art.resto === nome ? link : link.replace(/^\[\[([^\]|]+)(?:\|[^\]]*)?\]\]$/, `[[$1|${art.resto}]]`),
    unita = UNITE[davanti.toLowerCase()]?.[art.forma],
    parola = unita ?? `${davanti}${davanti ? " " : ""}${art.forma}`,
    // «dello» e «della» davanti a vocale perdono la finale: «dell'Ordine».
    testa = art.eliso ? `${parola.replace(/[oa]$/, "")}'` : `${parola} `;
  return davanti && /^[A-Z]/.test(davanti) ? testa.charAt(0).toUpperCase() + testa.slice(1) + detto : testa + detto;
}

const DOVE =
  /(?:(^|[^\p{L}'’])([Dd]i|[Aa]|[Dd]a|[Ii]n|[Ss]u|[Cc]on|[Pp]er|[Tt]ra|[Ff]ra|[Cc]ontro|[Vv]erso) )?\{([^{}]+)\}/gu;
/** Riempie le graffe di un modello. `chi` dà il valore di una chiave; un nome del mondo prende il suo articolo. */
export const riempi = (modello: string, chi: (k: string) => string): string =>
  modello.replace(DOVE, (preso, avanti: string | undefined, prep: string | undefined, k: string, dove: number) => {
    const v = chi(k);
    if (prep) return (avanti ?? "") + conArticolo(prep, v);
    return dove === 0 && /^ \p{Ll}/u.test(modello.slice(preso.length)) ? conArticolo("", v) : v;
  });
