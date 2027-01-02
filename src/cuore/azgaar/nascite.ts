/** @file Corrispondenza tra gli elementi di una mappa di Azgaar e le note del mondo. Calcolo puro, senza scritture. */
import { conMigliaia } from "../cassa";
import type { IdRelazione, IdTipo } from "../entita";
import { nomeFile } from "../modello";
import { COLORI, proponiStemma, type Stemma } from "../stemma";
import { lista, oggetto, testo, type Dati } from "../valori";
import type { Avvenimento, Citta, Mappa, Regno } from "./mappa";

export type Scelte = {
  /** Numero massimo, in ordine di popolazione. */
  regni: number;
  citta: number;
  province: boolean;
  culture: boolean;
  fedi: boolean;
  segni: boolean;
  /** Guerre, battaglie, alleanze e vassallaggi datati. Assente nelle importazioni precedenti alla 0.16. */
  storia?: boolean;
};
export type Nascita = {
  /** Identificatore conservato nella nota, usato per la sincronizzazione: «citta:12». */
  id: string;
  tipo: IdTipo;
  nome: string;
  campi: Dati;
  corpo: string;
  /** Relazioni con altre note create. */
  lega: { relazione: IdRelazione; a: string; motivo?: string }[];
  stemma?: Stemma;
  /** Posizione sulla mappa, da 0 a 1. */
  dove?: { x: number; y: number };
};

const FORME: Record<string, string> = {
  Duchy: "Ducato",
  "Grand Duchy": "Granducato",
  Principality: "Principato",
  Kingdom: "Regno",
  Empire: "Impero",
  Marches: "Marca",
  Dominion: "Dominio",
  Protectorate: "Protettorato",
  Khanate: "Khanato",
  Khaganate: "Khaganato",
  Ulus: "Ulus",
  Horde: "Orda",
  Beylik: "Beilicato",
  Emirate: "Emirato",
  Sultanate: "Sultanato",
  Caliphate: "Califfato",
  Shogunate: "Shogunato",
  Tsardom: "Zarato",
  Satrapy: "Satrapia",
  Despotate: "Despotato",
  Republic: "Repubblica",
  "Most Serene Republic": "Serenissima Repubblica",
  "United Republic": "Repubblica Unita",
  Federation: "Federazione",
  Confederation: "Confederazione",
  "Trade Company": "Compagnia",
  Oligarchy: "Oligarchia",
  Tetrarchy: "Tetrarchia",
  Triumvirate: "Triumvirato",
  Diarchy: "Diarchia",
  Heptarchy: "Eptarchia",
  Junta: "Giunta",
  Union: "Unione",
  League: "Lega",
  "United Kingdom": "Regno Unito",
  "United Provinces": "Province Unite",
  Commonwealth: "Confederazione",
  Heirs: "Eredi",
  "Free City": "Città libera",
  "City-state": "Città stato",
  Commune: "Comune",
  Community: "Comunità",
  Theocracy: "Teocrazia",
  Thearchy: "Tearchia",
  Brotherhood: "Fratellanza",
  See: "Santa Sede",
  "Holy State": "Stato Sacro",
  "Holy See": "Santa Sede",
  "Divine Duchy": "Ducato Divino",
  "Divine Principality": "Principato Divino",
  Bishopric: "Vescovado",
  Diocese: "Diocesi",
  Eparchy: "Eparchia",
  Exarchate: "Esarcato",
  Patriarchate: "Patriarcato",
  Imamah: "Imamato",
  "Free Territory": "Territorio libero",
  Council: "Consiglio",
  Tribe: "Tribù",
  Tribes: "Tribù",
  Chiefdom: "Dominio",
  "Paramount Chiefdom": "Gran Dominio",
  "Tribal Council": "Consiglio Tribale",
  "Clans Union": "Unione dei Clan",
  Shamanate: "Sciamanato",
  Viceroyalty: "Vicereame",
  Chancellery: "Cancelleria",
  Confederacy: "Confederazione",
  Conglomerate: "Unione",
  "United Hordes": "Orde Unite",
  "United States": "Stati Uniti",
  "United Tribes": "Tribù Unite",
  "Divine Grand Duchy": "Granducato Divino",
  "Divine Kingdom": "Regno Divino",
  "Divine Empire": "Impero Divino",
  Priesthood: "Sacerdozio",
};
const DI_PROVINCIA: Record<string, string> = {
  County: "Contea",
  Earldom: "Contea",
  Shire: "Contea",
  Landgrave: "Langraviato",
  Margrave: "Margraviato",
  Barony: "Baronia",
  Captaincy: "Capitanato",
  Seneschalty: "Siniscalcato",
  Province: "Provincia",
  Department: "Dipartimento",
  Governorate: "Governatorato",
  District: "Distretto",
  Canton: "Cantone",
  Prefecture: "Prefettura",
  Parish: "Parrocchia",
  Deanery: "Decanato",
  State: "Stato",
  Council: "Consiglio",
  Commune: "Comune",
  Region: "Regione",
  Territory: "Territorio",
  Land: "Terra",
  Clan: "Clan",
  Colony: "Colonia",
  Island: "Isola",
  Islands: "Isole",
  Community: "Comunità",
  Republic: "Repubblica",
  Tribe: "Tribù",
  Dependency: "Dipendenza",
  Area: "Area",
};
const FEDI: Record<string, string> = {
  "nature worship": "culto della natura",
  shamanism: "sciamanesimo",
  animism: "animismo",
  "ancestor worship": "culto degli antenati",
  totemism: "totemismo",
  polytheism: "politeismo",
  dualism: "dualismo",
  monotheism: "monoteismo",
  pantheism: "panteismo",
  "non-theism": "fede senza dèi",
  cult: "culto",
  "dark cult": "culto oscuro",
  heresy: "eresia",
  syncretism: "sincretismo",
  philosophical: "dottrina filosofica",
  ethical: "dottrina morale",
  deism: "deismo",
  henotheism: "enoteismo",
  sect: "setta",
};
const POPOLI: Record<string, string> = {
  Naval: "Gente di mare",
  River: "Gente di fiume",
  Lake: "Gente di lago",
  Highland: "Gente di montagna",
  Nomadic: "Nomadi",
  Hunting: "Cacciatori dei boschi",
};
/** Il nome di una cultura riporta la popolazione tra parentesi. */
const GENTI: Record<string, string> = {
  human: "umani",
  "human generic": "umani",
  elven: "elfi",
  elfish: "elfi",
  "dark elven": "elfi scuri",
  "dark elfish": "elfi scuri",
  dwarven: "nani",
  orkish: "orchi",
  orc: "orchi",
  goblin: "goblin",
  giant: "giganti",
  giants: "giganti",
  draconic: "draghi",
  drakonic: "draghi",
  arachnid: "ragni",
  serpents: "serpenti",
  trolls: "troll",
  hobbit: "mezzuomini",
  "half-elven": "mezzelfi",
  levantine: "umani",
  gnomish: "gnomi",
  halfling: "halfling",
  angelic: "creature celestiali",
  infernal: "creature infernali",
};
const senzaGente = (t: string): string => t.replace(/ \([^)]*\)/, "");

/** Terreno e clima dei biomi predefiniti. Il clima determina le condizioni meteorologiche. */
const BIOMI: Record<number, { terreno: string; clima: string }> = {
  1: { terreno: "deserto", clima: "desertico, torrido" },
  2: { terreno: "deserto", clima: "freddo e arido" },
  3: { terreno: "pianura", clima: "caldo, con una stagione secca" },
  4: { terreno: "pianura", clima: "temperato" },
  5: { terreno: "foresta", clima: "tropicale, con una stagione secca" },
  6: { terreno: "foresta", clima: "temperato" },
  7: { terreno: "foresta", clima: "tropicale, piovoso" },
  8: { terreno: "foresta", clima: "temperato, piovoso" },
  9: { terreno: "foresta", clima: "freddo, inverni rigidi" },
  10: { terreno: "pianura", clima: "subartico" },
  11: { terreno: "ghiacci", clima: "artico" },
  12: { terreno: "palude", clima: "umido" },
};
/** Tipo di luogo e nome predefinito per ogni segnaposto. Fiere, briganti e migrazioni sono esclusi. */
const SEGNI: Record<string, [genere: string, nome: string]> = {
  volcanoes: ["natura", "Vulcano"],
  "hot-springs": ["natura", "Sorgenti calde"],
  "water-sources": ["natura", "Fonte"],
  waterfalls: ["natura", "Cascata"],
  "sacred-forests": ["natura", "Bosco sacro"],
  "sacred-pineries": ["natura", "Pineta sacra"],
  "sacred-palm-groves": ["natura", "Palmeto sacro"],
  "sacred-mountains": ["natura", "Monte sacro"],
  rifts: ["natura", "Faglia"],
  portals: ["natura", "Portale"],
  mines: ["edificio", "Miniera"],
  bridges: ["edificio", "Ponte"],
  inns: ["edificio", "Locanda"],
  lighthouses: ["edificio", "Faro"],
  libraries: ["edificio", "Biblioteca"],
  statues: ["edificio", "Statua"],
  "guild-halls": ["edificio", "Sede di gilda"],
  "merchant-houses": ["edificio", "Casa mercantile"],
  "customs-houses": ["edificio", "Dogana"],
  ruins: ["rovina", "Rovine"],
  battlefields: ["rovina", "Campo di battaglia"],
  necropolises: ["rovina", "Necropoli"],
  "disturbed-burials": ["rovina", "Tombe profanate"],
  dungeons: ["dungeon", "Sotterraneo"],
  caves: ["dungeon", "Grotta"],
  custom: ["", ""],
};
export const eLuogo = (tipo: string): boolean => tipo in SEGNI;

/** L'appellativo segue il nome della divinità: «The Yellow Goat». */
const dio = (t: string): { nome: string; detto: string } => {
  const [nome = "", ...resto] = t.split(", ");
  return { nome: nome.trim(), detto: resto.join(", ").trim() };
};
/** Traduce la forma di governo («Ducato di Crystormia»); quelle non riconosciute restano invariate. */
export const intero = (nome: string, forma: string, scritto: string, forme = FORME): string =>
  // Traduce «Duchy of Crystormia»; i nomi completi personalizzati restano invariati.
  forme[forma] && (!scritto || scritto === nome || scritto.includes(forma))
    ? `${forme[forma]} di ${nome}`
    : scritto || nome;
const abitanti = (n: number) => `${conMigliaia(n < 100 ? n : Number(n.toPrecision(2)))} abitanti`;
/** Dimensione in base alla popolazione. Una capitale non è mai un villaggio. */
export function dimensione(n: number, capitale = false): string {
  const d = n < 400 ? "borgo" : n < 2500 ? "villaggio" : n < 10000 ? "cittadina" : n < 45000 ? "città" : "metropoli";
  return capitale && (d === "borgo" || d === "villaggio") ? "cittadina" : d;
}
/** Valore più frequente. */
const moda = (v: number[]): number => {
  const conta = new Map<number, number>();
  for (const x of v) conta.set(x, (conta.get(x) ?? 0) + 1);
  return [...conta].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
};

const SMALTI: Record<string, string> = {
  or: "oro",
  argent: "argento",
  gules: "rosso",
  azure: "azzurro",
  sable: "nero",
  vert: "verde",
  purpure: "porpora",
  murrey: "porpora",
  sanguine: "rosso",
  tenne: "oro",
};
const DIVISI: Record<string, string> = {
  perPale: "partito",
  perFess: "troncato",
  perBend: "trinciato",
  perBendSinister: "tagliato",
  perCross: "inquartato",
  quarterly: "inquartato",
  perSaltire: "decussato",
  chequy: "scaccato",
  barry: "fasciato",
  paly: "palato",
};
const PEZZE: Record<string, string> = {
  chief: "capo",
  fess: "fascia",
  pale: "palo",
  bend: "banda",
  bendSinister: "sbarra",
  chevron: "scaglione",
  cross: "croce",
  saltire: "croce di sant'Andrea",
};
const FIGURE: [RegExp, string][] = [
  [/^lion/i, "testa di leone"],
  [/eagle/i, "aquila"],
  [/griffin/i, "grifone"],
  [/dragon|wyvern/i, "testa di drago"],
  [/wolf/i, "testa di lupo"],
  [/bear/i, "testa d'orso"],
  [/stag|deer|elk/i, "testa di cervo"],
  [/horse|pegasus|unicorn/i, "testa di cavallo"],
  [/boar/i, "cinghiale"],
  [/fox/i, "testa di volpe"],
  [/bull|cow|ram(?!p)|bison/i, "testa di toro"],
  [/raven|crow|bird|dove|owl|swan/i, "corvo"],
  [/snake|serpent|naja/i, "serpente"],
  [/castle/i, "castello"],
  [/tower/i, "torre"],
  [/anchor/i, "ancora"],
  [/ship|lymphad|boat|caravel/i, "nave"],
  [/crown/i, "corona"],
  [/^sun/i, "sole"],
  [/rose/i, "rosa"],
  [/oak|leaf|tree/i, "foglia di quercia"],
  [/lyre|harp/i, "arpa"],
  [/axe/i, "ascia"],
  [/hammer/i, "martello"],
  [/trident/i, "tridente"],
  [/sword|sabre|rapier/i, "spada"],
  [/fleurdelis/i, "giglio"],
  [/mullet|star/i, "stella"],
  [/crescent|moon|decrescent|increscent/i, "luna"],
  [/annulet|ring/i, "anello"],
  [/roundel|bezant|plate|hurt/i, "cerchio"],
  [/key/i, "chiave"],
  [/book/i, "libro"],
  [/flame|fire/i, "fiamma"],
  [/eye/i, "occhio"],
  [/hand/i, "mano"],
];
/** Converte uno stemma di Azgaar negli elementi disponibili: colori, partizione e figura equivalente. */
export function daStemma(coa: Dati): Stemma | undefined {
  if (!testo(coa.t1)) return undefined;
  // Formato: «bendy-or-azure», disegno e due colori.
  const tinte = (t: string) => t.split("-").flatMap((x) => SMALTI[x] ?? []),
    t1 = testo(coa.t1),
    [campo = "argento", altro] = tinte(t1),
    div = oggetto(coa.division),
    pezza = oggetto(lista(coa.ordinaries)[0]),
    figura = oggetto(lista(coa.charges)[0]);
  // Evita una figura dello stesso colore del campo, che in Azgaar è distinguibile grazie al contorno.
  const colore = (v: unknown, se: string) => {
      const c = tinte(testo(v))[0];
      return c && c !== campo ? c : se;
    },
    vista = (su: string) => (COLORI[su]!.metallo ? "rosso" : "oro");
  const nome = FIGURE.find(([r]) => r.test(testo(figura.charge)))?.[1] ?? "",
    diviso = DIVISI[testo(div.division)] ?? DIVISI[t1.split("-")[0]!] ?? "pieno";
  // In assenza di una figura equivalente usa quella predefinita per le casate.
  const spoglio = !nome && diviso === "pieno" && !PEZZE[testo(pezza.ordinary)];
  return {
    scudo: "gotico",
    campo: diviso,
    colori: [campo, DIVISI[testo(div.division)] ? colore(div.t, vista(campo)) : (altro ?? vista(campo))],
    pezza: PEZZE[testo(pezza.ordinary).replace(/(Cotissed|Engrailed|Voided)$/, "")] ?? "",
    colore_pezza: colore(pezza.t, vista(campo)),
    figura: spoglio ? proponiStemma({ genere: "regno" }, testo(figura.charge)).figura : nome,
    colore_figura: colore(figura.t, vista(campo)),
    quante: nome ? Math.max(1, Math.min(3, testo(figura.p).length)) : 1,
  };
}

/** Seleziona regni e città in ordine di popolazione, con priorità alle capitali. */
export function scelti(m: Mappa, s: Scelte): { regni: Regno[]; citta: Citta[] } {
  const regni = [...m.regni].sort((a, b) => b.gente - a.gente || b.celle - a.celle).slice(0, s.regni),
    loro = new Set(regni.map((r) => r.i));
  const citta = m.citta
    .filter((c) => c.nome && (loro.has(c.regno) || !m.regni.length))
    .sort((a, b) => Number(b.capitale) - Number(a.capitale) || b.gente - a.gente)
    .slice(0, s.citta);
  return { regni, citta };
}

/** Le guerre generate hanno un nome composto: aggettivi dei contendenti e tipo, «Temia-Blechlandian War». */
const GUERRE: Record<string, [nome: string, reciproca?: true]> = {
  War: ["Guerra", true],
  Conflict: ["Conflitto", true],
  Campaign: ["Campagna"],
  Invasion: ["Invasione"],
  Rebellion: ["Ribellione"],
  Conquest: ["Guerra di conquista"],
  Intervention: ["Intervento"],
  Expedition: ["Spedizione"],
  Crusade: ["Crociata"],
};
/** «Karia ed Egasia». */
const congiunto = (nome: string): string => (/^e/i.test(nome) ? `ed ${nome}` : `e ${nome}`);
function daEvento(e: Avvenimento, regni: Regno[], larga: number, alta: number): Nascita {
  const nomi = (ii: number[]) => {
      const out = ii.flatMap((i) => regni.find((r) => r.i === i)?.nome || []);
      return out.length > 1 ? `${out.slice(0, -1).join(", ")} ${congiunto(out.at(-1)!)}` : (out[0] ?? "");
    },
    da = nomi(e.da),
    contro = nomi(e.contro),
    // Il nome riporta i soli promotori; gli alleati sono tra le parti.
    primo = nomi(e.da.slice(0, 1)),
    altro = nomi(e.contro.slice(0, 1));
  let nome = e.nome;
  if (e.generato) {
    const [guerra, reciproca] = GUERRE[e.nome.split(" ").at(-1) ?? ""] ?? [];
    if (e.tipo === "war" && guerra && primo)
      nome = altro
        ? `${guerra} ${reciproca ? `tra ${primo} ${congiunto(altro)}` : `di ${primo} contro ${altro}`}`
        : `${guerra} di ${primo}`;
    else if (e.tipo === "vassalage" && primo && altro) nome = `${primo} vassallo di ${altro}`;
    else if (e.tipo === "alliance" && da) nome = `Alleanza tra ${da}`;
    else if (e.tipo === "battle") nome = e.nome.replace(/^Battle of (?=.)/, "Battaglia di ");
  }
  const conflitto = e.tipo === "war" || e.tipo === "battle",
    anni = e.fine === undefined ? 0 : e.fine - e.inizio,
    vincitori = e.vince && (e.vince === "da" ? da : contro);
  return {
    id: `evento:${e.i}`,
    tipo: "evento",
    nome,
    campi: {
      genere: conflitto ? "conflitto" : "fatto",
      quando: String(e.inizio),
      ...(e.tipo === "battle" || e.fine !== undefined
        ? { stato: "concluso" }
        : e.tipo === "war" && { stato: "in corso" }),
      ...(anni > 0 && { durata: `${anni} ${anni === 1 ? "anno" : "anni"}, fino al ${e.fine}` }),
      ...(conflitto && da && { parti: contro ? `${da} contro ${contro}` : da }),
      ...(vincitori && { esito: `Vittoria di ${vincitori}` }),
    },
    corpo: e.nota,
    lega: [...new Set([...e.da, ...e.contro])].map((i) => ({ relazione: "coinvolge", a: `regno:${i}` })),
    ...(e.centro && { dove: { x: e.centro[0] / larga, y: e.centro[1] / alta } }),
  };
}

/** Dati comuni alla creazione delle note: elementi scelti e ricerche sulla mappa. */
type Lavoro = {
  m: Mappa;
  regni: Mappa["regni"];
  citta: Mappa["citta"];
  province: Mappa["province"];
  culture: Mappa["culture"];
  haRegno: ReadonlySet<number>;
  /** Indica se l'elemento ha già una nota, aggiornata anche se escluso dalle scelte. */
  gia: (che: string, i: number) => boolean;
};
type Lega = Nascita["lega"];

const posto = (m: Mappa, x: number, y: number) => ({ dove: { x: x / m.larga, y: y / m.alta } });
const celle = (m: Mappa, di: (i: number) => boolean): number[] =>
  m.terra?.p.flatMap((_, i) => (di(i) ? [i] : [])) ?? [];
/** Terreno e clima prevalenti in un gruppo di celle. */
function suolo({ terra: t }: Mappa, i: number[]): Dati {
  if (!t || !i.length) return {};
  const b = BIOMI[moda(i.map((k) => t.bioma[k]!))],
    alta = i.reduce((n, k) => n + t.altezza[k]!, 0) / i.length;
  return b ? { terreno: alta > 58 ? "montagna" : b.terreno, clima: b.clima } : {};
}
const diCultura = ({ culture }: Lavoro, i: number): Lega =>
  culture.some((c) => c.i === i) ? [{ relazione: "appartiene_a", a: `cultura:${i}` }] : [];

/** Ogni regno genera il territorio e la fazione che lo governa. */
function daRegni(l: Lavoro): Nascita[] {
  const { m, regni, citta } = l,
    cittaDi = new Map(m.citta.map((c) => [c.i, c])),
    out: Nascita[] = [];
  for (const r of regni) {
    const nome = r.nome || r.intero,
      forma = FORME[r.forma] ?? r.forma,
      sue = m.citta.filter((c) => c.regno === r.i),
      capitale = cittaDi.get(r.capitale),
      popolazione = r.gente ? { popolazione: abitanti(r.gente) } : {};
    out.push({
      id: `terra:${r.i}`,
      tipo: "luogo",
      nome,
      campi: {
        genere: "regione",
        ...(capitale && { in_breve: `La capitale è ${capitale.nome}` }),
        ...popolazione,
        ...suolo(
          m,
          celle(m, (i) => m.terra!.regno[i] === r.i && m.terra!.altezza[i]! >= 20),
        ),
      },
      corpo: "",
      lega: diCultura(l, r.cultura),
      ...(r.centro && posto(m, ...r.centro)),
    });
    out.push({
      id: `regno:${r.i}`,
      tipo: "fazione",
      nome: intero(nome, r.forma, r.intero),
      campi: {
        genere: "regno",
        ...(forma && { governo: forma }),
        ...popolazione,
        ...(sue.length && { territorio: `${sue.length} ${sue.length === 1 ? "città" : "fra città e villaggi"}` }),
      },
      corpo: r.nota,
      lega: [
        { relazione: "controlla", a: `terra:${r.i}` },
        ...(capitale && citta.includes(capitale)
          ? [{ relazione: "ha_sede_in" as const, a: `citta:${capitale.i}` }]
          : []),
        ...diCultura(l, r.cultura),
        ...regni.flatMap((x): Lega => {
          const pensa = r.verso[x.i];
          if (x === r || !pensa) return [];
          if (pensa === "Vassal") return [{ relazione: "serve", a: `regno:${x.i}`, motivo: "vassallo" }];
          // Le alleanze sono reciproche e vengono scritte una sola volta.
          if (x.i < r.i) return [];
          if (pensa === "Ally") return [{ relazione: "alleato_di", a: `regno:${x.i}` }];
          if (pensa === "Enemy") return [{ relazione: "nemico_di", a: `regno:${x.i}`, motivo: "in guerra" }];
          if (pensa === "Rival") return [{ relazione: "nemico_di", a: `regno:${x.i}`, motivo: "rivali" }];
          return [];
        }),
      ],
      stemma: daStemma(r.stemma),
    });
  }
  return out;
}

const daProvince = ({ m, province, haRegno }: Lavoro): Nascita[] =>
  province.map((x) => ({
    id: `provincia:${x.i}`,
    tipo: "luogo",
    nome: intero(x.nome, x.forma, x.intero, DI_PROVINCIA),
    campi: { genere: "regione" },
    corpo: x.nota,
    lega: haRegno.has(x.regno) ? [{ relazione: "si_trova_in", a: `terra:${x.regno}` }] : [],
    ...(x.centro && posto(m, ...x.centro)),
  }));

function daCitta(l: Lavoro): Nascita[] {
  const { m, citta, haRegno } = l,
    t = m.terra,
    haProvincia = new Set(l.province.map((x) => x.i)),
    provinciaDi = new Map(l.province.map((x) => [x.citta, x.i])),
    out: Nascita[] = [];
  for (const c of citta) {
    const r = m.regni.find((x) => x.i === c.regno),
      grande = dimensione(c.gente, c.capitale),
      prov = provinciaDi.get(c.i);
    const che =
        c.capitale && r ? `Capitale di ${r.nome || r.intero}` : grande.charAt(0).toUpperCase() + grande.slice(1),
      difese = [...(c.mura ? ["mura"] : []), ...(c.cittadella ? ["una cittadella"] : [])].join(" e "),
      servizi = [...(c.porto ? ["porto"] : []), ...(c.mercato ? ["mercato"] : []), ...(c.tempio ? ["tempio"] : [])];
    out.push({
      id: `citta:${c.i}`,
      tipo: "luogo",
      nome: c.nome,
      campi: {
        genere: "insediamento",
        in_breve: `${che}${c.porto ? ", con un porto sul mare" : ""}`,
        dimensione: grande,
        ...(c.gente && { popolazione: abitanti(c.gente) }),
        ...(difese && { difese: difese.charAt(0).toUpperCase() + difese.slice(1) }),
        ...(servizi.length && { servizi }),
        ...(t && c.cella < t.p.length && { clima: suolo(m, [c.cella]).clima }),
      },
      corpo: c.nota,
      lega: [
        ...(prov !== undefined && haProvincia.has(prov)
          ? [{ relazione: "si_trova_in" as const, a: `provincia:${prov}` }]
          : haRegno.has(c.regno)
            ? [{ relazione: "si_trova_in" as const, a: `terra:${c.regno}` }]
            : []),
        ...(c.capitale && haRegno.has(c.regno) ? [{ relazione: "capoluogo_di" as const, a: `terra:${c.regno}` }] : []),
        ...(r?.cultura === c.cultura ? [] : diCultura(l, c.cultura)),
      ],
      ...posto(m, c.x, c.y),
    });
  }
  return out;
}

/** Divinità e culti delle fedi praticate nell'area; `venerate` raccoglie le divinità di ogni cultura. */
function daFedi({ m, haRegno, gia }: Lavoro): { nate: Nascita[]; venerate: Map<number, Lega> } {
  const t = m.terra,
    // Senza celle sono considerate tutte.
    viste = t && new Set(celle(m, (i) => haRegno.has(t.regno[i]!)).map((i) => t.fede[i]!)),
    fedi = m.fedi.filter((f) => !viste || viste.has(f.i) || gia("culto", f.i) || gia("dio", f.i)),
    dei = new Map<string, string>(),
    venerate = new Map<number, Lega>(),
    out: Nascita[] = [];
  for (const f of fedi) {
    const d = dio(f.dio),
      forma = FEDI[f.forma.toLowerCase()] ?? f.forma.toLowerCase();
    if (d.nome && !dei.has(d.nome)) {
      dei.set(d.nome, `dio:${f.i}`);
      out.push({
        id: `dio:${f.i}`,
        tipo: "divinita",
        nome: d.nome,
        campi: {
          genere: /ancestor/i.test(f.forma) ? "antenato" : f.tipo === "Organized" ? "maggiore" : "minore",
          ...(d.detto && { in_breve: d.detto }),
        },
        corpo: "",
        lega: [],
      });
    }
    const venera: Lega = d.nome ? [{ relazione: "venera", a: dei.get(d.nome)! }] : [];
    // Le fedi popolari appartengono a una cultura, le altre a un'organizzazione.
    if (f.tipo === "Folk") venerate.set(f.cultura, [...(venerate.get(f.cultura) ?? []), ...venera]);
    else
      out.push({
        id: `culto:${f.i}`,
        tipo: "fazione",
        nome: senzaGente(f.nome),
        campi: {
          genere: "culto",
          in_breve: `${f.tipo === "Heresy" ? "Eresia" : f.tipo === "Cult" ? "Setta" : "Fede organizzata"}${forma && !/^(heresy|cult)$/i.test(f.forma) ? `: ${forma}` : ""}`,
        },
        corpo: f.nota,
        lega: venera,
      });
  }
  return { nate: out, venerate };
}

const daCulture = ({ culture, regni }: Lavoro, venerate: Map<number, Lega>): Nascita[] =>
  culture.map((c) => {
    const gente = c.gente && (GENTI[c.gente.toLowerCase()] ?? c.gente.toLowerCase()),
      vive = POPOLI[c.tipo] ?? "",
      frase = gente ? gente.charAt(0).toUpperCase() + gente.slice(1) + (vive && `, ${vive.toLowerCase()}`) : vive;
    return {
      id: `cultura:${c.i}`,
      tipo: "cultura",
      nome: senzaGente(c.nome),
      campi: frase ? { in_breve: frase } : {},
      corpo: c.nota,
      lega: [
        ...(venerate.get(c.i) ?? []),
        ...regni
          .filter((r) => r.cultura === c.i)
          .map((r) => ({ relazione: "si_trova_in" as const, a: `terra:${r.i}` })),
      ],
    };
  });

/** Luoghi d'interesse. */
function daSegni({ m, haRegno, gia }: Lavoro): Nascita[] {
  const out: Nascita[] = [];
  for (const x of m.segni) {
    const [genere = "", chiamato = ""] = SEGNI[x.tipo] ?? [];
    // Se il nome coincide con il tipo («Hot springs»), è sostituito da una descrizione con il luogo vicino.
    const suo = x.nome.toLowerCase().replace(/[^a-z]/g, "") !== x.tipo.replace(/[^a-z]/g, "") ? x.nome : "",
      accanto = [...m.citta].sort(
        (a, b) => (a.x - x.x) ** 2 + (a.y - x.y) ** 2 - (b.x - x.x) ** 2 - (b.y - x.y) ** 2,
      )[0],
      nome = suo || (chiamato && accanto ? `${chiamato} vicino a ${accanto.nome}` : chiamato);
    if ((!eLuogo(x.tipo) || !nome) && !gia("segno", x.i)) continue;
    const regno = m.terra?.regno[x.cella] ?? 0;
    out.push({
      id: `segno:${x.i}`,
      tipo: "luogo",
      nome: nome || `Luogo ${x.i}`,
      campi: { ...(genere && { genere }) },
      corpo: x.nota,
      lega: haRegno.has(regno) ? [{ relazione: "si_trova_in", a: `terra:${regno}` }] : [],
      ...posto(m, x.x, x.y),
    });
  }
  return out;
}

/**
 * Note da creare e relative relazioni. `ancora` contiene quelle già importate, conservate anche se non rientrano più
 * tra le selezionate.
 */
export function nascite(m: Mappa, s: Scelte, ancora: ReadonlySet<string> = new Set()): Nascita[] {
  const base = scelti(m, s),
    gia = (che: string, i: number) => ancora.has(`${che}:${i}`);
  const regni = m.regni.filter((r) => base.regni.includes(r) || gia("terra", r.i) || gia("regno", r.i)),
    citta = m.citta.filter((c) => base.citta.includes(c) || gia("citta", c.i)),
    haRegno = new Set(regni.map((r) => r.i)),
    cultureUsate = new Set([...regni, ...citta].map((x) => x.cultura));
  const l: Lavoro = {
    m,
    regni,
    citta,
    province: s.province ? m.province.filter((x) => haRegno.has(x.regno) || gia("provincia", x.i)) : [],
    culture: s.culture ? m.culture.filter((c) => cultureUsate.has(c.i) || gia("cultura", c.i)) : [],
    haRegno,
    gia,
  };
  const { nate: fedi, venerate } = s.fedi ? daFedi(l) : { nate: [], venerate: new Map<number, Lega>() };
  const eventi = m.eventi.filter(
    (e) => (s.storia && [...e.da, ...e.contro].some((i) => haRegno.has(i))) || gia("evento", e.i),
  );
  const out = [
    ...daRegni(l),
    ...daProvince(l),
    ...daCitta(l),
    ...fedi,
    ...daCulture(l, venerate),
    ...(s.segni ? daSegni(l) : []),
    ...eventi.map((e) => daEvento(e, m.regni, m.larga, m.alta)),
  ];
  // Esclude le relazioni con elementi non creati.
  const nati = new Set(out.map((x) => x.id));
  return out.map((x) => ({ ...x, lega: x.lega.filter((y) => nati.has(y.a)) }));
}

/** Genera un nome univoco, per evitare collegamenti ambigui. */
export function nomiUnici(nn: Nascita[], occupati: ReadonlySet<string>): Map<string, string> {
  const usati = new Set([...occupati].map((x) => x.toLowerCase())),
    out = new Map<string, string>();
  // In caso di omonimia la città conserva il nome e il territorio lo modifica.
  const ordine = ["citta", "regno", "terra", "cultura", "culto", "dio", "provincia", "segno", "evento"],
    peso = (x: Nascita) => ordine.indexOf(x.id.split(":")[0]!);
  for (const x of [...nn].sort((a, b) => peso(a) - peso(b))) {
    const base = nomeFile(x.nome) || x.id.replace(":", " "),
      che = x.id.split(":")[0]!;
    const prove = [
      base,
      che === "terra"
        ? `Terre di ${base}`
        : che === "evento"
          ? `${base} (${testo(x.campi.quando)})`
          : `${base} (${{ citta: "città", cultura: "cultura", culto: "culto", dio: "divinità", segno: "luogo" }[che] ?? "regione"})`,
    ];
    let nome = prove.find((p) => !usati.has(p.toLowerCase())) ?? "";
    for (let i = 2; !nome; i++) if (!usati.has(`${base} ${i}`.toLowerCase())) nome = `${base} ${i}`;
    usati.add(nome.toLowerCase());
    out.set(x.id, nome);
  }
  return out;
}
