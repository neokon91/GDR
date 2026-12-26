// STEMMI: campo, pezza e figura coi loro nomi italiani. Nella nota resta la ricetta, e il disegno è un file SVG nel vault:
// così si vede ovunque si vede un'immagine, anche dove il plugin non c'è.
import { DISEGNI } from "../esterni/game-icons/disegni";
import { numero, oggetto, testo, type Dati } from "./valori";

/** Oro e argento sono metalli, gli altri smalti: uno sull'altro si vedono da lontano. */
export const COLORI: Record<string, { tinta: string; metallo: boolean; di: string }> = {
  oro: { tinta: "#dfa92f", metallo: true, di: "d'oro" },
  argento: { tinta: "#f1f0ea", metallo: true, di: "d'argento" },
  rosso: { tinta: "#ae352b", metallo: false, di: "di rosso" },
  azzurro: { tinta: "#2a5c9e", metallo: false, di: "d'azzurro" },
  nero: { tinta: "#1d1d1f", metallo: false, di: "di nero" },
  verde: { tinta: "#2c743a", metallo: false, di: "di verde" },
  porpora: { tinta: "#6a2f8c", metallo: false, di: "di porpora" },
};
export const SCUDI: Record<string, string> = {
  gotico: "M20 16H180V110Q180 196 100 216Q20 196 20 110Z",
  sannitico: "M22 16H178V176Q178 200 150 203Q112 206 100 218Q88 206 50 203Q22 200 22 176Z",
  spagnolo: "M20 16H180V130Q180 216 100 216Q20 216 20 130Z",
  losanga: "M100 12L186 115L100 218L14 115Z",
  tondo: "M100 27A88 88 0 1 1 99.9 27Z",
};
/** I campi con due colori: dove va il secondo. */
const fasce = (n: number, riga: (i: number) => string) => Array.from({ length: n }, (_, i) => riga(i)).join("");
export const CAMPI: Record<string, string> = {
  pieno: "",
  partito: "M100 0H200V230H100Z",
  troncato: "M0 115H200V230H0Z",
  trinciato: "M0 15L200 215V230H0Z",
  tagliato: "M200 15L0 215V230H200Z",
  inquartato: "M100 0H200V115H100ZM0 115H100V230H0Z",
  decussato: "M0 0L100 115L0 230ZM200 0L100 115L200 230Z",
  fasciato: fasce(3, (i) => `M0 ${49.3 + i * 66.7}H200V${82.7 + i * 66.7}H0Z`),
  palato: fasce(3, (i) => `M${46.7 + i * 53.3} 0H${73.3 + i * 53.3}V230H${46.7 + i * 53.3}Z`),
  scaccato: fasce(18, (i) => {
    const r = Math.floor(i / 3),
      x = 20 + (i % 3) * 53.4 + (r % 2 ? 0 : 26.7),
      y = 16 + r * 34;
    return `M${x} ${y}h26.7v34h-26.7Z`;
  }),
};
/** Le pezze, con la preposizione: «alla fascia». */
export const PEZZE: Record<string, { al: string; d: string }> = {
  capo: { al: "al capo", d: "M0 0H200V72H0Z" },
  fascia: { al: "alla fascia", d: "M0 88H200V142H0Z" },
  palo: { al: "al palo", d: "M73 0H127V230H73Z" },
  banda: { al: "alla banda", d: "M-6 -20L40 -20L206 187V240H172L-6 42Z" },
  sbarra: { al: "alla sbarra", d: "M206 -20L160 -20L-6 187V240H28L206 42Z" },
  scaglione: { al: "allo scaglione", d: "M100 82L206 178V224L100 130L-6 224V178Z" },
  croce: { al: "alla croce", d: "M78 0H122V88H200V132H122V230H78V132H0V88H78Z" },
  "croce di sant'Andrea": {
    al: "alla croce di sant'Andrea",
    d: "M-6 -20H36L100 85L164 -20H206V20L128 115L206 210V250H164L100 145L36 250H-6V210L72 115L-6 20Z",
  },
};

/** Una stella: quante punte, quanto lunghe, quanto è largo il corpo. */
const punte = (n: number, fuori: number, dentro: number, y: number) =>
  Array.from({ length: n * 2 }, (_, i) => {
    const r = i % 2 ? dentro : fuori,
      a = (Math.PI * i) / n - Math.PI / 2;
    return `${i ? "L" : "M"}${(256 + r * Math.cos(a)).toFixed(1)} ${(y + r * Math.sin(a)).toFixed(1)}`;
  }).join("") + "Z";
/** Semplici, disegnate qui, nello stesso quadrato di 512 delle altre. */
const NOSTRE: Record<string, string> = {
  stella: punte(5, 240, 92, 272),
  sole: `${punte(16, 246, 150, 256)}M256 126A130 130 0 1 0 256.1 126ZM256 146A110 110 0 1 1 255.9 146Z`,
  corona: "M40 130L146 236L256 70L366 236L472 130L436 372H76ZM76 396H436V446H76Z",
  luna: "M340 44A220 220 0 1 0 468 316A172 172 0 1 1 340 44Z",
  cerchio: "M256 56A200 200 0 1 1 255.9 56Z",
  anello: "M256 46A210 210 0 1 1 255.9 46ZM256 126A130 130 0 1 0 256.1 126Z",
  chiave:
    "M256 20A104 104 0 0 1 288 223V492H224V452H160V396H224V348H176V296H224V223A104 104 0 0 1 256 20ZM256 76A48 48 0 1 0 256.1 76Z",
  libro: "M240 120Q150 60 36 84V404Q150 380 240 436ZM272 120Q362 60 476 84V404Q362 380 272 436Z",
  fiamma:
    "M270 20C290 130 420 190 420 330A164 164 0 0 1 92 330C92 250 150 220 160 140C200 170 214 200 212 240C262 190 282 110 270 20ZM258 300C240 350 196 360 196 406A60 60 0 0 0 316 406C316 366 276 350 258 300Z",
  occhio: "M20 256Q256 30 492 256Q256 482 20 256ZM256 150A106 106 0 1 0 256.1 150ZM256 204A52 52 0 1 1 255.9 204Z",
  mano: "M150 492V330L70 236Q56 208 88 200L150 250V92Q166 58 190 92V220H206V52Q224 18 246 52V220H262V62Q282 28 302 62V226H318V110Q338 78 356 110V350Q352 430 330 492Z",
};
export const FIGURE: Record<string, string> = { ...NOSTRE, ...DISEGNI };

type Nome = { plurale: string; al: string };
/** Come si dice nello stemma: «alla torre», «a tre torri». */
const NOMI: Record<string, Nome> = {
  stella: { plurale: "stelle", al: "alla" },
  luna: { plurale: "lune", al: "alla" },
  cerchio: { plurale: "cerchi", al: "al" },
  anello: { plurale: "anelli", al: "all'" },
  chiave: { plurale: "chiavi", al: "alla" },
  libro: { plurale: "libri", al: "al" },
  fiamma: { plurale: "fiamme", al: "alla" },
  occhio: { plurale: "occhi", al: "all'" },
  mano: { plurale: "mani", al: "alla" },
  aquila: { plurale: "aquile", al: "all'" },
  cinghiale: { plurale: "cinghiali", al: "al" },
  grifone: { plurale: "grifoni", al: "al" },
  corvo: { plurale: "corvi", al: "al" },
  serpente: { plurale: "serpenti", al: "al" },
  castello: { plurale: "castelli", al: "al" },
  torre: { plurale: "torri", al: "alla" },
  ancora: { plurale: "ancore", al: "all'" },
  nave: { plurale: "navi", al: "alla" },
  corona: { plurale: "corone", al: "alla" },
  sole: { plurale: "soli", al: "al" },
  rosa: { plurale: "rose", al: "alla" },
  "foglia di quercia": { plurale: "foglie di quercia", al: "alla" },
  arpa: { plurale: "arpe", al: "all'" },
  ascia: { plurale: "asce", al: "all'" },
  martello: { plurale: "martelli", al: "al" },
  tridente: { plurale: "tridenti", al: "al" },
  "guanto d'arme": { plurale: "guanti d'arme", al: "al" },
  spada: { plurale: "spade", al: "alla" },
  giglio: { plurale: "gigli", al: "al" },
};
const nomeDi = (f: string): Nome =>
  NOMI[f] ?? (f.startsWith("testa ") ? { plurale: f.replace("testa", "teste"), al: "alla" } : { plurale: f, al: "al" });

export type Stemma = {
  scudo: string;
  campo: string;
  /** Il primo è quello del campo; il secondo conta solo se il campo è diviso. */
  colori: [string, string];
  pezza: string;
  colore_pezza: string;
  figura: string;
  colore_figura: string;
  quante: number;
};
export const contrasta = (a: string, b: string): boolean => COLORI[a]!.metallo !== COLORI[b]!.metallo;

const una = <T>(v: unknown, fra: Record<string, T>, se: string): string => (testo(v) in fra ? testo(v) : se);
export function leggiStemma(fm: Dati): Stemma | null {
  const s = oggetto(fm.stemma);
  if (!Object.keys(s).length) return null;
  const c = Array.isArray(s.colori) ? s.colori : [];
  return {
    scudo: una(s.scudo, SCUDI, "gotico"),
    campo: una(s.campo, CAMPI, "pieno"),
    colori: [una(c[0], COLORI, "azzurro"), una(c[1], COLORI, "argento")],
    pezza: una(s.pezza, PEZZE, ""),
    colore_pezza: una(s.colore_pezza, COLORI, "oro"),
    figura: una(s.figura, FIGURE, ""),
    colore_figura: una(s.colore_figura, COLORI, "oro"),
    quante: Math.max(1, Math.min(3, Math.floor(numero(s.quante) ?? 1))),
  };
}

// --- Proporre ---
/** Parole che in una nota fanno pensare a una figura, o a un colore. */
const INDIZI: [RegExp, string][] = [
  ...Object.keys(FIGURE).map((f): [RegExp, string] => [
    new RegExp(`(^|\\P{L})${f.replace(/^testa (di |d')/, "")}(?!\\p{L})`, "iu"),
    f,
  ]),
  [/\bleon/i, "testa di leone"],
  [/\blup[aio]/i, "testa di lupo"],
  [/\bdrag(o|hi)\b/i, "testa di drago"],
  [/\bors[ao]\b/i, "testa d'orso"],
  [/\bcerv[aio]\b/i, "testa di cervo"],
  [/\bcavall/i, "testa di cavallo"],
  [/\bvolp/i, "testa di volpe"],
  [/\btor[oi]\b/i, "testa di toro"],
  [/\bquerc/i, "foglia di quercia"],
  [/\bserp|\bviper/i, "serpente"],
  [/\bfuoc|\bfiamm|\bfar[oi]\b/i, "fiamma"],
  [/\bmar(e|inai)\b|\bporto\b/i, "ancora"],
  [/\bstell/i, "stella"],
  [/\bspad/i, "spada"],
  [/\bcoron/i, "corona"],
  [/\btorr[ei]/i, "torre"],
  [/\bcorv/i, "corvo"],
  [/\bros[ae]\b/i, "rosa"],
];
const TINTE: [RegExp, string][] = [
  [/\b(d'oro|dorat|giall)/i, "oro"],
  [/\b(bianc|argent|d'argento)/i, "argento"],
  [/\bross/i, "rosso"],
  [/\b(blu|azzurr|celest)/i, "azzurro"],
  [/\bner[aoie]/i, "nero"],
  [/\bverd/i, "verde"],
  [/\b(viola|porpora)/i, "porpora"],
];
const TIPICHE: Record<string, string[]> = {
  regno: ["corona", "testa di leone", "aquila", "castello"],
  famiglia: ["testa di leone", "torre", "rosa", "testa di cervo", "cinghiale", "giglio"],
  gilda: ["martello", "chiave", "nave", "anello"],
  ordine: ["spada", "grifone", "guanto d'arme", "aquila"],
  culto: ["sole", "luna", "occhio", "fiamma", "mano"],
  accademia: ["libro", "occhio", "stella", "chiave"],
  esercito: ["spada", "ascia", "testa di toro", "castello"],
  banda: ["corvo", "serpente", "testa di volpe", "testa di lupo"],
  movimento: ["fiamma", "stella", "mano", "arpa"],
};
const trova = (t: string, fra: [RegExp, string][]) => fra.find(([r]) => r.test(t))?.[1] ?? "";

/** Uno stemma da quello che la nota dice già: «sole nero su campo bianco» si disegna così; il resto è a caso. */
export function proponiStemma(fm: Dati, nome: string, caso: () => number = Math.random): Stemma {
  const pesca = <T>(x: readonly T[]): T => x[Math.floor(caso() * x.length)]!;
  const simbolo = testo(fm.simbolo),
    [sopra = "", sotto = ""] = simbolo.split(/\bsu\b|\bin campo\b/i),
    tutto = [nome, testo(fm.motto), testo(fm.in_breve)].join(" ");
  const figura =
    trova(sopra, INDIZI) || trova(tutto, INDIZI) || pesca(TIPICHE[testo(fm.genere)] ?? Object.keys(FIGURE));
  const nomi = Object.keys(COLORI),
    detto = trova(sotto, TINTE),
    dettoFigura = trova(sopra, TINTE);
  const campo = detto || pesca(dettoFigura ? nomi.filter((c) => contrasta(c, dettoFigura)) : nomi),
    contro = nomi.filter((c) => contrasta(c, campo));
  const diviso = !detto && caso() < 0.3,
    colore = dettoFigura || pesca(contro);
  return {
    scudo: pesca(["gotico", "gotico", "sannitico", "spagnolo"]),
    // Su un campo diviso la figura sta sopra due colori: si dividono fra loro solo quelli su cui si vede.
    campo: diviso ? pesca(["partito", "troncato", "trinciato", "inquartato"]) : "pieno",
    colori: [
      campo,
      pesca(nomi.filter((c) => c !== campo && contrasta(c, colore)).concat(contrasta(campo, colore) ? [] : contro)),
    ],
    pezza: !diviso && caso() < 0.25 ? "capo" : "",
    colore_pezza: pesca(contro),
    figura,
    colore_figura: colore,
    quante: caso() < 0.2 ? 3 : 1,
  };
}

// --- Disegnare ---
/** Dove vanno le figure: centro e lato. Un capo le spinge in basso, e su una pezza al centro si rimpiccioliscono. */
function posti(s: Stemma): [number, number, number][] {
  const sotto = s.pezza === "capo" ? 26 : 0,
    stretto = ["losanga", "tondo"].includes(s.scudo) ? 0.86 : 1;
  const l = (n: number) => n * stretto;
  if (s.quante === 1) return [[100, 108 + sotto, l(sotto ? 96 : 118)]];
  if (s.quante === 2)
    return [
      [64, 106 + sotto, l(62)],
      [136, 106 + sotto, l(62)],
    ];
  if (s.scudo === "losanga")
    return [
      [70, 104 + sotto / 2, 44],
      [130, 104 + sotto / 2, 44],
      [100, 160, 44],
    ];
  return [
    [64, 74 + sotto, l(56)],
    [136, 74 + sotto, l(56)],
    [100, 148 + sotto * 0.6, l(56)],
  ];
}
export function disegnaStemma(s: Stemma): string {
  const tinta = (c: string) => COLORI[c]!.tinta,
    contorno = SCUDI[s.scudo]!,
    parti = [`<rect width="200" height="230" fill="${tinta(s.colori[0])}"/>`];
  if (CAMPI[s.campo]) parti.push(`<path d="${CAMPI[s.campo]}" fill="${tinta(s.colori[1])}"/>`);
  if (s.pezza) parti.push(`<path d="${PEZZE[s.pezza]!.d}" fill="${tinta(s.colore_pezza)}"/>`);
  if (s.figura)
    for (const [x, y, lato] of posti(s))
      parti.push(
        `<path transform="translate(${(x - lato / 2).toFixed(1)} ${(y - lato / 2).toFixed(1)}) scale(${(lato / 512).toFixed(4)})" fill-rule="evenodd" d="${FIGURE[s.figura]}" fill="${tinta(s.colore_figura)}"/>`,
      );
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 230" width="600" height="690">` +
    `<clipPath id="scudo"><path d="${contorno}"/></clipPath><g clip-path="url(#scudo)">${parti.join("")}</g>` +
    `<path d="${contorno}" fill="none" stroke="#2b2622" stroke-width="5" stroke-linejoin="round"/></svg>`
  );
}

/** Con le parole dell'araldica: «D'azzurro, alla torre d'oro». */
export function blasona(s: Stemma): string {
  const di = (c: string) => COLORI[c]!.di,
    [a, b] = s.colori;
  const campo = s.campo === "pieno" ? di(a) : `${s.campo} ${di(a)} e ${di(b)}`;
  const figura = () => {
    const n = nomeDi(s.figura);
    return s.quante > 1
      ? `a ${s.quante === 2 ? "due" : "tre"} ${n.plurale}`
      : `${n.al}${n.al.endsWith("'") ? "" : " "}${s.figura}`;
  };
  const t = [
    campo,
    ...(s.pezza ? [`${PEZZE[s.pezza]!.al} ${di(s.colore_pezza)}`] : []),
    ...(s.figura ? [`${figura()} ${di(s.colore_figura)}`] : []),
  ].join(", ");
  return t.charAt(0).toUpperCase() + t.slice(1);
}
/** Come lo direbbe chiunque, per il campo «Simbolo»: «torre d'oro su campo azzurro». */
export function inParole(s: Stemma): string {
  const bello = (c: string) => (c === "oro" || c === "argento" ? `d'${c}` : c);
  const n = nomeDi(s.figura),
    femminile = n.al !== "al" && !["anello", "occhio"].includes(s.figura);
  /** Rosso, azzurro e nero si accordano; gli altri no, a parte «verdi». */
  const colore = (c: string) => {
    if (COLORI[c]!.metallo) return bello(c);
    if (!c.endsWith("o")) return c === "verde" && s.quante > 1 ? "verdi" : c;
    return c.slice(0, -1) + (s.quante > 1 ? (femminile ? "e" : "i") : femminile ? "a" : "o");
  };
  if (!s.figura) return "";
  const cosa = s.quante > 1 ? `${s.quante === 2 ? "due" : "tre"} ${n.plurale}` : s.figura;
  const campo = s.campo === "pieno" ? bello(s.colori[0]) : `${bello(s.colori[0])} e ${bello(s.colori[1])}`;
  return `${cosa} ${colore(s.colore_figura)} su campo ${campo}`;
}
/** Che cosa non si distinguerebbe da lontano. */
export function pocoVisibile(s: Stemma): string {
  const sotto = s.campo === "pieno" ? [s.colori[0]] : s.colori;
  const male = [
    ...(s.figura && sotto.some((c) => c === s.colore_figura) ? ["la figura ha lo stesso colore del campo"] : []),
    ...(s.figura && sotto.every((c) => c !== s.colore_figura && !contrasta(c, s.colore_figura))
      ? ["la figura si confonde col campo: provate oro o argento su un colore, o il contrario"]
      : []),
    ...(s.pezza && s.campo === "pieno" && s.colore_pezza === s.colori[0]
      ? ["la pezza ha lo stesso colore del campo"]
      : []),
  ];
  return male.length ? `Da lontano non si legge: ${male.join("; ")}.` : "";
}
