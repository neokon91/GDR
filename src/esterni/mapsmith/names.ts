// Nomi e frasi in italiano, scritti per GDR: prendono il posto di `names.ts` di Mapsmith, con le stesse funzioni.
import { chance, pick, type Rng } from "./rng";
import type { TownOptions } from "./town";

export type PlaceKind =
  | "market"
  | "temple"
  | "keep"
  | "inn"
  | "tavern"
  | "smithy"
  | "harbour"
  | "general"
  | "shrine"
  | "mill"
  | "apothecary"
  | "stables"
  | "guild"
  | "tailor"
  | "moneylender"
  | "bathhouse"
  | "library"
  | "barracks"
  | "theatre"
  | "jeweller"
  | "herbalist";

export interface PlaceText {
  label: string;
  name: string;
  keeper: string;
  detail: string;
  hook: string;
}

const PAESI = [
  "Acquafredda",
  "Borgo Lupo",
  "Calcara",
  "Campodoglio",
  "Castelrotto",
  "Cerreto",
  "Civitella",
  "Collescuro",
  "Fontebuia",
  "Fossalta",
  "Gelso Vecchio",
  "Malpasso",
  "Molinella",
  "Montebrullo",
  "Pietranera",
  "Pontelungo",
  "Quercia Grande",
  "Roccamora",
  "Salicino",
  "San Biagio",
  "Selvapiana",
  "Torrebruna",
  "Valdombra",
  "Vignale",
];
export function townName(r: Rng, _o: Pick<TownOptions, "water">): string {
  return pick(r, PAESI);
}

const NOMI = [
  "Agnese",
  "Baldo",
  "Berta",
  "Corrado",
  "Dina",
  "Elvira",
  "Fosca",
  "Gaspare",
  "Ginevra",
  "Ilario",
  "Lapo",
  "Livia",
  "Marzia",
  "Nerio",
  "Oddo",
  "Olimpia",
  "Piero",
  "Renata",
  "Sandro",
  "Tecla",
  "Ugo",
  "Vanna",
  "Zeno",
  "Bianca",
];
const COGNOMI = [
  "Abate",
  "Barbieri",
  "Calzolari",
  "Dal Ponte",
  "Falconi",
  "Gallo",
  "Grimaldi",
  "Lanza",
  "Malaspina",
  "Merlo",
  "Orsini",
  "Passeri",
  "Quaglia",
  "Rondine",
  "Sartori",
  "Tosi",
  "Valli",
  "Zanotti",
];
const TRATTI = [
  "ride forte alle proprie battute",
  "non dà mai le spalle alla porta",
  "conta le monete due volte",
  "ha due dita in meno e non dice perché",
  "sa i fatti di tutti e li vende",
  "è gentile coi forestieri, meno coi vicini",
  "fischietta sempre le stesse tre note",
  "ha fatto il soldato e si vede ancora",
  "ha un debito con la gente sbagliata",
  "manda avanti tutto senza aiuto da poco tempo",
  "parla solo quando serve",
  "tiene un cane che ringhia a chi mente",
  "scrive ogni cosa su un quadernetto",
  "paga bene le storie dei viaggiatori",
];
export const person = (r: Rng) => `${pick(r, NOMI)} ${pick(r, COGNOMI)}`;

/** Un'insegna: il nome porta l'articolo, l'aggettivo si accorda. */
const INSEGNE: [string, "o" | "a"][] = [
  ["il Cervo", "o"],
  ["la Lanterna", "a"],
  ["l'Ancora", "a"],
  ["il Gallo", "o"],
  ["la Campana", "a"],
  ["il Barile", "o"],
  ["la Volpe", "a"],
  ["l'Airone", "o"],
  ["la Ruota", "a"],
  ["il Lupo", "o"],
  ["la Botte", "a"],
  ["il Pozzo", "o"],
  ["la Sirena", "a"],
  ["il Corvo", "o"],
];
const COME = ["zopp", "ross", "ner", "d'oro", "d'argento", "stort", "cotto", "ubriac", "cieco", "vecchi", "magr", "dipint"];
const FEMMINILI: Record<string, string> = { cotto: "cotta", cieco: "cieca" };
export function sign(r: Rng): string {
  const [nome, fine] = pick(r, INSEGNE),
    come = pick(r, COME);
  if (come.startsWith("d'")) return `${nome} ${come}`;
  if (/o$/.test(come)) return `${nome} ${fine === "a" ? FEMMINILI[come]! : come}`;
  return `${nome} ${come}${fine}`;
}

type Specie = { label: string; name: (r: Rng, chi: string) => string; detail: string[]; hook: string[]; senza?: true };
const cognome = (chi: string) => chi.split(" ").slice(1).join(" ");
const di = (cosa: string) => (_: Rng, chi: string) => `${cosa} ${cognome(chi)}`;
const uno =
  (...nomi: string[]) =>
  (r: Rng) =>
    pick(r, nomi);

const SPECIE: Record<PlaceKind, Specie> = {
  market: {
    label: "Piazza del mercato",
    name: uno("Piazza del Mercato", "Piazza Vecchia", "Piazza del Pozzo", "Piazza delle Erbe"),
    senza: true,
    detail: ["Bancarelle sotto le tende a righe, un pozzo nel mezzo.", "Colombi, ambulanti e una bacheca con tre strati di avvisi.", "Una gogna che nessuno usa più da anni."],
    hook: ["Un avviso promette una ricompensa, ma il nome di chi paga è stato grattato via.", "Due venditori si picchiano per lo stesso posto: tutti e due giurano di averlo pagato.", "Qualcuno vende merce sparita da una carovana la settimana scorsa."],
  },
  temple: {
    label: "Tempio",
    name: uno("Tempio delle Maree", "Tempio del Raccolto", "Tempio della Lampada", "Casa della Misericordia", "Tempio del Lungo Cammino"),
    detail: ["Le campane sono fuse con vecchie spade.", "C'è una cripta che i sacerdoti dicono vuota.", "Quando le locande sono piene, i pellegrini dormono sui gradini."],
    hook: ["La reliquia è stata scambiata con una copia, e se n'è accorto solo il sagrestano.", "A mezzanotte le campane hanno suonato, e nella torre non c'era nessuno.", "Qualcuno vuole la prova che una certa bara non è vuota."],
  },
  keep: {
    label: "Rocca",
    name: uno("La Rocca", "Il Castello", "La Torre Vecchia", "Il Maschio"),
    detail: ["Mura, un portone, e chi comanda che non c'è quasi mai.", "Guardie con la divisa sbiadita, più di quante ce n'erano prima.", "Lo stendardo sulla torre è cambiato due volte in un anno."],
    hook: ["L'intendente vende le scorte della rocca, un sacco alla volta.", "In cella c'è chi dice di essere il fratello scomparso di chi comanda.", "La guarnigione non è pagata da mesi, e ne parla ad alta voce."],
  },
  inn: {
    label: "Locanda",
    name: (r) => `Locanda ${dellInsegna(sign(r))}`,
    detail: ["Camere al piano di sopra e un fuoco sempre acceso.", "Soffitti bassi, fumo e un tavolo lungo per chi viaggia.", "Lenzuola pulite e nessuna domanda, a pagarla."],
    hook: ["Un cliente non scende da due giorni, e la porta è chiusa da dentro.", "Un forestiero offre da bere a tutti e chiede di una mappa.", "La cantina è più grande della locanda."],
  },
  tavern: {
    label: "Taverna",
    name: (r) => `Taverna ${dellInsegna(sign(r))}`,
    detail: ["Segatura per terra, dadi in un angolo, birra annacquata.", "Una rissa quasi ogni sera.", "Costa poco, fa chiasso, e ci si sente di tutto."],
    hook: ["Una partita a dadi è truccata, ma non da chi sembra.", "Qualcuno cerca gente per un lavoro pagato troppo bene.", "Il cane della taverna abbaia sempre allo stesso tavolo."],
  },
  smithy: {
    label: "Fucina",
    name: di("Fucina"),
    detail: ["Si martella dall'alba: ferri da cavallo e chiodi, quasi sempre.", "Alle pareti ci sono lame, nessuna in vendita."],
    hook: ["È arrivato un ordine per cinquanta punte di lancia, pagato in anticipo e senza nome.", "Una spada da riparare porta uno stemma che non dovrebbe esistere più."],
  },
  harbour: {
    label: "Porto",
    name: uno("Capitaneria", "Dogana", "Molo dei Pescatori", "Molo Lungo"),
    detail: ["Reti ad asciugare, gabbiani e un registro degli arrivi.", "Magazzini, argani e barche ormeggiate in tripla fila."],
    hook: ["È entrata una nave senza equipaggio, col carico intatto.", "Ogni notte, sempre allo stesso ormeggio, qualcosa strappa le reti."],
  },
  general: {
    label: "Emporio",
    name: di("Emporio"),
    detail: ["Corda, olio per lampade, farina e un po' di tutto.", "Ogni cosa ha un prezzo, che cambia quando lo chiedi."],
    hook: ["L'emporio ha comprato tutte le lanterne del paese e non dice perché.", "Un cliente paga con monete di un regno caduto da un secolo."],
  },
  shrine: {
    label: "Santuario",
    name: uno("Santuario del Pozzo", "Santuario del Crocevia", "Edicola dei Dispersi", "Santuario della Madre"),
    detail: ["Candele e nastri legati alla grata.", "Pane e monete lasciati lì per la notte."],
    hook: ["Le offerte non spariscono più, e la gente ha paura.", "Hanno rotto la statua, e la mattina dopo era intera."],
  },
  mill: {
    label: "Mulino",
    name: di("Mulino"),
    detail: ["Una ruota sul fiume e farina dappertutto.", "Il mulino tiene un sacco ogni dieci, e tutti si lamentano."],
    hook: ["La ruota si è fermata nella notte: c'è qualcosa incastrato sotto.", "In cantina c'è una porta che dà sul fiume."],
  },
  apothecary: {
    label: "Speziale",
    name: di("Spezieria"),
    detail: ["Barattoli con etichette che nessun altro sa leggere.", "Medicine, veleni, e un registro di chi ha comprato che cosa."],
    hook: ["Qualcuno ha comprato sonnifero da stendere un cavallo.", "Un rimedio che funzionava da anni adesso fa ammalare."],
  },
  stables: {
    label: "Stalle",
    name: di("Stalle"),
    detail: ["Cavalli a nolo, e qualcuno in vendita.", "Due volte la settimana parte una carrozza, quando parte."],
    hook: ["Un cavallo è tornato da solo, con la bisaccia piena di lettere.", "La carrozza è in ritardo di tre giorni."],
  },
  guild: {
    label: "Sede di gilda",
    name: uno("Casa dei Tessitori", "Casa dei Muratori", "Casa dei Mercanti", "Casa dei Bottai", "Casa dei Pescatori"),
    detail: ["Un soffitto dipinto e un tavolo lungo.", "Entra solo chi è iscritto, e chi è iscritto paga."],
    hook: ["Si vota per la guida della gilda, e una delle persone candidate è stata minacciata.", "Nella cassa mancano soldi, e chi la teneva ha lasciato la città."],
  },
  tailor: {
    label: "Sartoria",
    name: di("Sartoria"),
    detail: ["Rotoli di stoffa e un manichino in vetrina.", "Rammenda qualunque cosa per il mattino dopo, a pagarla."],
    hook: ["È stato ordinato un abito da nozze, ma in paese non si sposa nessuno.", "Dentro la fodera di un mantello c'era cucito qualcosa."],
  },
  moneylender: {
    label: "Banco dei prestiti",
    name: di("Banco"),
    detail: ["Un bancone, una grata, e una guardia che non sorride.", "Presta a chiunque, a interessi che nessuno riesce a pagare."],
    hook: ["Hanno rubato il registro dei debiti, e mezza città respira.", "Serve qualcuno che riscuota da una persona sparita nel bosco."],
  },
  bathhouse: {
    label: "Bagni",
    name: uno("Bagni Vecchi", "Terme", "Bagni di Sotto"),
    detail: ["Acqua calda, pettegolezzi, e una stanza sul retro per le carte.", "Vasche di pietra più antiche della città."],
    hook: ["L'acqua ha cominciato a uscire rossa.", "Ogni settimana, nel vapore, si conclude lo stesso affare."],
  },
  library: {
    label: "Biblioteca",
    name: uno("Archivio", "Biblioteca Vecchia", "Scriptorium"),
    detail: ["Libri incatenati, e chi li custodisce legge tutto due volte.", "Ci sono le nascite, le morti e le proprietà di tutti."],
    hook: ["Dal registro delle terre manca una pagina, e conviene a una famiglia sola.", "Si cerca un libro che la biblioteca dice di non aver mai avuto."],
  },
  barracks: {
    label: "Caserma",
    name: uno("Corpo di Guardia", "Caserma", "Posto di Guardia"),
    detail: ["La guardia cittadina, una cella, e un sergente dalla memoria lunga.", "Esercizi all'alba, dadi al tramonto."],
    hook: ["La guardia arruola, e non fa domande.", "Una persona è evasa, e la cella era ancora chiusa a chiave."],
  },
  theatre: {
    label: "Teatro",
    name: uno("Teatro Grande", "Teatro del Cigno", "Cortile dei Commedianti"),
    detail: ["Un cerchio di legno con le gradinate coperte di paglia.", "Uno spettacolo nuovo a settimana, e qualche volta un tumulto."],
    hook: ["Il nuovo spettacolo racconta uno scandalo vero, e qualcuno vuole fermarlo.", "Una persona della compagnia è sparita fra un atto e l'altro."],
  },
  jeweller: {
    label: "Orefice",
    name: di("Oreficeria"),
    detail: ["Anelli in una teca chiusa, una lente appesa a una catenella.", "Compra e vende, e non chiede da dove viene la roba."],
    hook: ["Hanno portato a vendere l'anello di una ragazza scomparsa.", "Serve chi consegni una scatoletta, e la paga è troppo alta."],
  },
  herbalist: {
    label: "Erborista",
    name: di("Orto"),
    detail: ["Mazzi d'erbe alle travi e un giardino sul retro.", "Rimedi contro la febbre, e qualcuno contro altro."],
    hook: ["In paese danno la colpa di una morte alle sue erbe, e vogliono un processo.", "Una bambina è guarita in una notte, e nessuno sa come."],
  },
};
/** «il Cervo rosso» -> «del Cervo rosso». */
function dellInsegna(t: string): string {
  return t.replace(/^il /, "del ").replace(/^la /, "della ").replace(/^l'/, "dell'");
}

export function placeFor(r: Rng, kind: PlaceKind, _t: unknown): PlaceText {
  const s = SPECIE[kind],
    chi = person(r);
  return {
    label: s.label,
    name: s.name(r, chi),
    keeper: s.senza ? "" : `${chi}: ${pick(r, TRATTI)}`,
    detail: pick(r, s.detail),
    hook: pick(r, s.hook),
  };
}

export type StreetHint = "high" | "bridge" | "castle" | "temple" | "harbour" | "gate" | "mill" | null;
const MESTIERI = ["Conciatori", "Bottai", "Tessitori", "Candelai", "Coltellinai", "Fornai", "Birrai", "Sellai", "Tintori", "Vasai", "Cordai", "Guantai", "Muratori", "Calderai"];
const VIE: Record<Exclude<StreetHint, null>, string[]> = {
  high: ["Via Grande", "Via del Mercato", "Corso Vecchio", "Via Maestra"],
  bridge: ["Via del Ponte", "Vicolo del Ponte", "Via del Guado"],
  castle: ["Via della Rocca", "Salita del Castello", "Vicolo delle Guardie"],
  temple: ["Via del Tempio", "Vicolo delle Campane", "Via dei Pellegrini"],
  harbour: ["Via del Porto", "Via del Molo", "Vicolo dei Pescatori"],
  gate: ["Via della Porta", "Vicolo delle Mura", "Via del Dazio"],
  mill: ["Via del Mulino", "Vicolo della Gora", "Via dell'Acqua"],
};
export function streetName(r: Rng, hint: StreetHint, used: Set<string>): string {
  const mestiere = (n: string) => MESTIERI.find((m) => n.endsWith(m)) ?? n,
    libera = (n: string) => !used.has(n) && !used.has(mestiere(n));
  const prove = [...(hint ? VIE[hint] : []), ...Array.from({ length: 12 }, () => `${pick(r, ["Via", "Vicolo"])} dei ${pick(r, MESTIERI)}`)];
  const nome = prove.find((n) => libera(n) && (hint === null || chance(r, 0.8))) ?? prove.find(libera) ?? "Vicolo Cieco";
  used.add(nome);
  used.add(mestiere(nome));
  return nome;
}

export type QuarterHint = "middle" | "docks" | "castle" | "temple" | "river" | "north" | "south" | "east" | "west";
const QUARTIERI: Record<QuarterHint, string[]> = {
  middle: ["Città Vecchia", "Il Mercato", "Il Centro"],
  docks: ["Il Porto", "Le Reti", "Le Saline"],
  castle: ["Sotto la Rocca", "Il Colle", "Le Guardie"],
  temple: ["Le Campane", "Il Chiostro", "Il Tempio"],
  river: ["Lungofiume", "La Riva", "Le Lavandaie"],
  north: ["Porta Nord", "Borgo Alto", "Tramontana"],
  south: ["Porta Sud", "Borgo Basso", "Mezzogiorno"],
  east: ["Porta Est", "Levante", "L'Alba"],
  west: ["Porta Ovest", "Ponente", "Il Tramonto"],
};
const DI_MESTIERE = ["Le Concerie", "I Telai", "Le Strettoie", "Città Nuova", "I Vicoli", "Le Botti", "Le Tintorie"];
export function quarterName(r: Rng, hint: QuarterHint, used: Set<string>): string {
  const prove = [...QUARTIERI[hint], ...(chance(r, 0.4) ? [] : DI_MESTIERE)];
  const nome = prove.find((n) => !used.has(n) && chance(r, 0.6)) ?? prove.find((n) => !used.has(n)) ?? pick(r, DI_MESTIERE);
  used.add(nome);
  return nome;
}
