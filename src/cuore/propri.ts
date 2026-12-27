// CONTENUTI PROPRI: una classe, una specie, un incantesimo scritti da chi usa il vault, o copiati da un manuale che possiede.
// Ognuno è una nota: nelle proprietà i dati, sotto il testo. Qui la nota diventa una voce del catalogo, uguale alle altre.
import { chiusa, leggiBlocco, ricuci, scriviBlocco, voceDi } from "./blocco";
import { piano, type Raccolta, type Voce } from "./catalogo";
import type { IdTipo } from "./entita";
import { lista, numero, oggetto, testo, type Dati } from "./valori";

/** `riga` è come si chiama nel testo di una voce; `detto` gli altri modi in cui lo scrivono i manuali. */
type CampoProprio = { chiave: string; nome: string; riga: string; aiuto: string; detto?: RegExp; opzioni?: string[] };
/** Come comincia la fonte di una voce cambiata. */
export const MODIFICATO = "Modificato da: ";
export type Genere = {
  id: string;
  nome: string;
  /** La sezione del catalogo. */
  genere: string;
  tipo: IdTipo | "";
  campi: CampoProprio[];
  /** Come si scrive il testo. */
  aiuto: string;
};
const c = (chiave: string, nome: string, aiuto: string, detto?: RegExp, riga = nome): CampoProprio => ({
  chiave,
  nome,
  riga,
  aiuto,
  ...(detto && { detto }),
});
const ABILITA = /^(?:competenz[ae] n(?:elle|ell'|egli|ei) )?abilità$/i;
const RARITA = ["comune", "non comune", "raro", "molto raro", "leggendario"];
export const GENERI: Genere[] = [
  {
    id: "classe",
    nome: "Classe",
    genere: "Classi",
    tipo: "",
    campi: [
      c("primaria", "Caratteristica primaria", "Es. forza, destrezza", /^caratteristic[ah]e? primari[ae]$/i),
      {
        ...c("dado", "Dado vita", "", /^dad[oi] (?:vita|punti ferita|dei punti ferita)$/i),
        opzioni: ["1d6", "1d8", "1d10", "1d12"],
      },
      c("salvezze", "Tiri salvezza", "Es. forza, costituzione", /^(?:competenz[ae] n[a-z']+ )?tir[oi] salvezza$/i),
      c("abilita", "Abilità", "Es. 2 a scelta fra atletica, percezione, storia", ABILITA),
      c("armi", "Armi", "Es. armi semplici", /^(?:competenz[ae] n[a-z']+ )?armi$/i),
      c(
        "armature",
        "Armature",
        "Es. armature leggere, scudi",
        /^(?:addestramento n[a-z']+ |competenz[ae] n[a-z']+ )?armature$/i,
      ),
      { ...c("incantatore", "Incantatore", ""), opzioni: ["no", "pieno", "mezzo", "patto"] },
      c("lancia", "Caratteristica da incantatore", "Es. saggezza"),
    ],
    aiuto: "**1º livello: Nome del privilegio.** Che cosa fa.",
  },
  {
    id: "sottoclasse",
    nome: "Sottoclasse",
    genere: "Classi",
    tipo: "",
    campi: [c("classe", "Classe", "Es. Guerriero")],
    aiuto: "**3º livello: Nome del privilegio.** Che cosa fa.",
  },
  {
    id: "specie",
    nome: "Specie",
    genere: "Origini",
    tipo: "popolo",
    campi: [
      c("creatura", "Tipo di creatura", "Es. umanoide", /^tipo(?: di creatura)?$/i),
      c("taglia", "Taglia", "Es. media"),
      c("velocita", "Velocità", "Es. 9 m"),
      c("sensi", "Sensi", "Es. scurovisione 18 m"),
      c("resistenze", "Resistenze", "Es. veleno"),
    ],
    aiuto: "**Nome del tratto.** Che cosa fa.",
  },
  {
    id: "background",
    nome: "Background",
    genere: "Origini",
    tipo: "",
    campi: [
      c(
        "caratteristiche",
        "Caratteristiche",
        "Tre, es. forza, saggezza, carisma",
        /^(?:punteggi di )?caratteristic(?:a|he)$/i,
      ),
      c("talento", "Talento", "Es. Allerta"),
      c("abilita", "Abilità", "Due, es. storia, natura", ABILITA),
      c("strumenti", "Strumenti", "Es. attrezzi da falegname", /^(?:competenz[ae] n[a-z']+ )?strument[oi]$/i),
      c("equipaggiamento", "Equipaggiamento", "Es. un'ascia, una corda, 15 mo"),
    ],
    aiuto: "Chi eri, in poche righe.",
  },
  {
    id: "talento",
    nome: "Talento",
    genere: "Talenti",
    tipo: "",
    campi: [
      c("categoria", "Categoria", "Es. talento origine, talento generale"),
      c("prerequisito", "Prerequisito", "Es. livello 4", /^prerequisit[oi]$/i),
    ],
    aiuto: "Che cosa permette di fare.",
  },
  {
    id: "incantesimo",
    nome: "Incantesimo",
    genere: "Incantesimi",
    tipo: "",
    campi: [
      c("livello", "Livello", "0 per un trucchetto"),
      c("scuola", "Scuola", "Es. evocazione"),
      c("lancio", "Lancio", "Es. azione", /^(?:tempo di )?lancio$/i),
      c("gittata", "Gittata", "Es. 18 m"),
      c("componenti", "Componenti", "Es. V, S", /^component[ei]$/i),
      c("durata", "Durata", "Es. concentrazione, fino a 1 minuto"),
      c("classi", "Classi", "Es. mago, stregone", /^classi?$/i),
    ],
    aiuto: "Che cosa succede quando si lancia.",
  },
  {
    id: "mostro",
    nome: "Mostro",
    genere: "Mostri",
    tipo: "creatura",
    campi: [],
    aiuto: "Incolla il blocco delle statistiche intero: CA, PF, caratteristiche, tratti e azioni si leggono da soli.",
  },
  {
    id: "oggetto",
    nome: "Oggetto magico",
    genere: "Oggetti magici",
    tipo: "oggetto",
    campi: [
      c("categoria", "Categoria", "Es. anello, arma, pozione"),
      { ...c("rarita", "Rarità", ""), opzioni: RARITA },
      { ...c("sintonia", "Richiede sintonia", ""), opzioni: ["no", "sì"] },
    ],
    aiuto: "Che cosa fa.",
  },
  {
    id: "equipaggiamento",
    nome: "Equipaggiamento",
    genere: "Equipaggiamento",
    tipo: "oggetto",
    campi: [
      c("categoria", "Categoria", "Es. arma da guerra, armatura leggera, attrezzo"),
      c("costo", "Costo", "Es. 15 mo", /^(?:costo|prezzo)$/i),
      c("peso", "Peso", "Es. 1,5 kg"),
      c("danno", "Danni", "Es. 1d8 tagliente", /^dann[oi]$/i),
      c("proprieta", "Proprietà", "Es. accurata, leggera"),
      c("padronanza", "Padronanza", "Es. fiaccare"),
      c("ca", "CA", "Per un'armatura, es. 14", /^(?:CA|classe armatura)$/i),
    ],
    aiuto: "A che cosa serve.",
  },
  { id: "condizione", nome: "Condizione", genere: "Condizioni", tipo: "", campi: [], aiuto: "Che cosa comporta." },
  { id: "regola", nome: "Regola", genere: "Regole", tipo: "", campi: [], aiuto: "La regola, com'è al vostro tavolo." },
];
export const genereDi = (id: string): Genere | null => GENERI.find((g) => g.id === id) ?? null;

/** La raccolta delle voci proprie, e come si chiama quando non c'è un manuale. */
export const SUOI = "propri",
  MIO = "Contenuto tuo";
export type Proprio = {
  genere: string;
  nome: string;
  valori: Record<string, string>;
  testo: string;
  /** Il manuale da cui viene; vuoto, se è una cosa propria. */
  manuale: string;
  /** L'opera da cui è partita, se è una modifica di una voce del catalogo. */
  basato: string;
  gioco: string;
};
const minuscola = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

// --- Dalla nota ---
export function leggiProprio(nome: string, fm: Dati, corpo: string): Proprio | null {
  const g = genereDi(testo(fm.catalogo).toLowerCase());
  if (!g) return null;
  return {
    genere: g.id,
    nome,
    valori: Object.fromEntries(
      g.campi.flatMap(({ chiave: k }) => {
        const v = Array.isArray(fm[k]) ? lista(fm[k]).map(testo).join(", ") : testo(fm[k]);
        return v ? [[k, v]] : [];
      }),
    ),
    testo: corpo.replace(/^---\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/, "").trim(),
    manuale: testo(fm.manuale),
    basato: testo(fm.basato_su),
    gioco: testo(fm.gioco),
  };
}
export const proprieta = (x: Proprio): Dati => ({
  catalogo: x.genere,
  ...(x.gioco && { gioco: x.gioco }),
  ...Object.fromEntries(Object.entries(x.valori).filter(([, v]) => v.trim())),
  ...(x.manuale && { manuale: x.manuale }),
  ...(x.basato && { basato_su: x.basato }),
});
/** Che cos'è nel mondo un oggetto del catalogo: lo dice la sua categoria. */
const cosaE = (categoria: string) =>
  /^arma(?!tura)/i.test(categoria)
    ? "arma"
    : /veicol|cavalcatur|animal|\bnav[ei]\b|barc/i.test(categoria)
      ? "veicolo"
      : /armatur|scud/i.test(categoria)
        ? "protezione"
        : /pozion|oli[oa]|velen|unguent/i.test(categoria)
          ? "sostanza"
          : /pergamen|libr/i.test(categoria)
            ? "documento"
            : "strumento";
const SINTONIA = /richiede (?:la )?sintonia/i;
/** «**Nome.** Testo»: i tratti di una specie, uno per capoverso che comincia in grassetto. */
export function tratti(t: string): { nome: string; testo: string }[] {
  const out: { nome: string; testo: string }[] = [];
  for (const riga of t.split("\n")) {
    const m = /^\*\*([^*]+?)[.:]?\*\*[.:]?\s*(.*)$/.exec(riga.trim());
    if (m) out.push({ nome: m[1]!.trim(), testo: m[2]! });
    else if (out.length) out.at(-1)!.testo = `${out.at(-1)!.testo}\n${riga}`;
  }
  return out.map((x) => ({ ...x, testo: x.testo.trim() }));
}
export function inVoce(x: Proprio, id: string): Voce {
  const g = genereDi(x.genere)!,
    v = x.valori,
    raccolta: Raccolta = {
      id: SUOI,
      nome: x.manuale || x.basato || MIO,
      gioco: x.gioco,
      licenza: "",
      attribuzione: x.basato,
      edizione: "",
      file: "",
      voci: [],
    },
    livello = numero(v.livello) ?? 0;
  const riga: Record<string, string> = {
    classe: (v.dado ?? "").replace(/^1(?=d)/, ""),
    sottoclasse: ["sottoclasse", v.classe].filter(Boolean).join(", "),
    specie: "specie",
    background: "background",
    talento: v.categoria ?? "talento",
    incantesimo: livello
      ? [v.scuola && minuscola(v.scuola), `livello ${livello}`].filter(Boolean).join(", ")
      : ["trucchetto", v.scuola && `di ${minuscola(v.scuola)}`].filter(Boolean).join(" "),
  };
  if (g.tipo === "oggetto") {
    const magico = x.genere === "oggetto",
      { categoria = "", sintonia, ...altri } = v;
    return {
      id,
      nome: x.nome,
      genere: g.genere,
      tipo: "oggetto",
      riga: [categoria, magico ? v.rarita : v.costo, sintonia === "sì" && "richiede sintonia"]
        .filter(Boolean)
        .join(", "),
      campi: { genere: cosaE(categoria) },
      gioco: { ...altri, ...(sintonia === "sì" && { sintonia: true }) },
      testo: x.testo,
      raccolta,
    };
  }
  if (x.genere === "mostro") {
    const { gioco, genere, resto } = leggiBlocco(x.testo);
    return {
      id,
      nome: x.nome,
      genere: g.genere,
      tipo: "creatura",
      riga: [testo(gioco.creatura), testo(gioco.taglia), testo(gioco.gs) && `GS ${testo(gioco.gs)}`]
        .filter(Boolean)
        .join(", "),
      campi: genere ? { genere } : {},
      gioco,
      testo: resto,
      raccolta,
    };
  }
  const specie = x.genere === "specie",
    suoi = specie ? tratti(x.testo) : [];
  // I dati di una specie stanno nella scheda; degli altri si leggono in cima al testo, come nelle voci di serie.
  const dati = specie
    ? []
    : g.campi.flatMap(({ chiave: k, riga: come }) =>
        v[k] && !["livello", "scuola", "categoria", "classe"].includes(k) ? [`**${come}** ${v[k]}`] : [],
      );
  return {
    id,
    nome: x.nome,
    genere: g.genere,
    tipo: g.tipo as IdTipo,
    riga: riga[x.genere] ?? "",
    campi: {},
    gioco: specie
      ? {
          ...Object.fromEntries(g.campi.flatMap(({ chiave: k }) => (v[k] ? [[k, minuscola(v[k])]] : []))),
          ...(suoi.length && { tratti: suoi }),
        }
      : {},
    // Senza tratti riconoscibili il testo resta intero: non si perde niente.
    testo: suoi.length ? "" : [dati.join("\n"), x.testo].filter(Boolean).join("\n\n"),
    raccolta,
  };
}

// --- Da un testo incollato ---
const SCUOLE = /\b(abiurazione|ammaliamento|divinazione|evocazione|illusione|invocazione|necromanzia|trasmutazione)\b/i;
/** Un elenco spezzato: finisce con una virgola, una congiunzione o una parentesi aperta. */
const CONTINUA = /(?:[,;(]|\s(?:e|o|di|da|a|fra|tra|il|la)|\([^)]*)$/i;
/** Riconosce i dati in un testo copiato da un manuale: «Gittata: 18 metri». Quello che non riconosce resta nel testo. */
export function dalTesto(genere: string, incollato: string): { valori: Record<string, string>; testo: string } {
  const g = genereDi(genere),
    valori: Record<string, string> = {},
    resto: string[] = [];
  let ultimo = "";
  const righe = incollato
    .replace(/\r/g, "")
    .split("\n")
    // In cima, una parentesi aperta e chiusa a capo: «molto rara (richiede» / «sintonia)».
    .reduce<string[]>((o, x) => {
      if (o.length && o.length < 4 && /\([^)]*$/.test(o.at(-1)!) && x.includes(")")) o[o.length - 1] += ` ${x.trim()}`;
      else o.push(x);
      return o;
    }, []);
  for (const riga of righe) {
    const nuda = riga.replace(/\*\*/g, "").trim(),
      // «Gittata: 18 m» ovunque; «Gittata 18 m» solo se l'etichetta era in grassetto.
      m = /^([^:.]{2,45}):\s*(.+)$/.exec(nuda) ?? /^\*\*([^*]{2,45})\*\*\s*(.+)$/.exec(riga.trim()),
      campo =
        m && g?.campi.find((x) => !valori[x.chiave] && (x.detto?.test(m[1]!.trim()) || piano(x.nome) === piano(m[1]!)));
    if (m && campo) {
      ultimo = campo.chiave;
      valori[ultimo] = m[2]!.trim().replace(/\.$/, "");
      continue;
    }
    // «Forza, Destrezza,» a capo «Carisma»: l'elenco continua.
    const prima = ultimo && valori[ultimo];
    if (prima && nuda && !m && (CONTINUA.test(prima) || /^[a-zà-ù]/.test(nuda))) {
      valori[ultimo] = `${prima} ${nuda.replace(/\.$/, "")}`;
      continue;
    }
    ultimo = "";
    // «Anello, molto raro (richiede sintonia)», «Arma (spada lunga), leggendaria».
    if (genere === "oggetto" && valori.rarita === undefined && nuda.length < 140) {
      const x =
        /^([^,.(]+(?:\([^)]*\))?),\s*(?:rarità\s+)?(non comune|comune|molto rar[oa]|rar[oa]|leggendari[oa]|artefatto|variabile)(?![a-zà-ù])/i.exec(
          nuda,
        );
      if (x) {
        const quale = x[2]!.toLowerCase().replace(/a$/, "o"),
          suo = RARITA.includes(quale);
        // Un artefatto, o una rarità che varia, non è fra quelle da scegliere: resta scritto nella categoria.
        valori.categoria ??= minuscola(x[1]!.trim()) + (suo ? "" : `, ${x[2]!.toLowerCase()}`);
        valori.rarita = suo ? quale : "";
        valori.sintonia ??= SINTONIA.test(nuda) ? "sì" : "no";
        continue;
      }
    }
    // «Talento origine», «Talento generale (prerequisito: livello 4)».
    if (genere === "talento" && !valori.categoria && nuda.length < 140) {
      const x =
        /^(talento\b[^(.:]{0,40}|dono \p{L}+|stile di combattimento)\s*(?:\((?:prerequisit[oi]:?\s*)?([^)]+)\))?$/iu.exec(
          nuda,
        );
      if (x) {
        valori.categoria = x[1]!.trim().toLowerCase();
        if (x[2]) valori.prerequisito ??= x[2].trim();
        continue;
      }
    }
    // «Invocazione di 3º livello (Mago, Stregone)», «Trucchetto di evocazione».
    if (genere === "incantesimo" && !valori.scuola && nuda.length < 90 && SCUOLE.test(nuda)) {
      const l = /(\d)\s*[º°]?\s*livello|livello\s*(\d)/i.exec(nuda),
        chi = /\(([^)]+)\)/.exec(nuda)?.[1];
      if (l || /trucchetto/i.test(nuda)) {
        valori.scuola = SCUOLE.exec(nuda)![1]!.toLowerCase();
        valori.livello = l?.[1] ?? l?.[2] ?? "0";
        if (chi && !/rituale/i.test(chi)) valori.classi ??= chi.toLowerCase();
        continue;
      }
    }
    resto.push(riga);
  }
  // Il dado si sceglie da un elenco: «D10 per ogni livello da guerriero» è 1d10.
  if (valori.dado) valori.dado = `1d${/d\s*(\d+)/i.exec(valori.dado)?.[1] ?? ""}`;
  if (genere === "classe" && valori.abilita) {
    // «Scegline 2: Acrobazia, Atletica» detto come lo dice il catalogo.
    const s = /^(?:sceglin?e?(?:re|tene)?|scegli)\s+(\w+)(?:\s+(?:fra|tra))?\s*:?\s*(.+)$/i.exec(valori.abilita);
    if (s)
      valori.abilita = `${{ una: 1, due: 2, tre: 3, quattro: 4 }[s[1]!.toLowerCase()] ?? s[1]} a scelta fra ${s[2]!.toLowerCase()}`;
  }
  return {
    valori,
    testo: coiNomi(genere, resto)
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim(),
  };
}
/** Copiando da un PDF il grassetto si perde: i nomi dei privilegi e dei tratti lo ritrovano, e così il catalogo li riconosce. */
function coiNomi(genere: string, righe: string[]): string[] {
  if (righe.some((r) => /^\s*\*\*[^*]+\*\*/.test(r))) return righe;
  if (["classe", "sottoclasse"].includes(genere))
    return righe.map((r) => {
      const m = /^\s*(?:(\d{1,2})\s*[º°ª]?\s*livello|livello\s+(\d{1,2}))\s*[:.–-]\s*([^.:]{2,70})[.:]?\s*(.*)$/i.exec(
        r,
      );
      return m ? `\n**${m[1] ?? m[2]}º livello: ${m[3]!.trim()}.** ${m[4]!}`.trimEnd() : r;
    });
  if (genere !== "specie") return righe;
  let finita = true;
  return ricuci(righe).map((r) => {
    const x = voceDi(r.trim(), finita);
    finita = !r.trim() || chiusa(r.trim());
    return x ? `\n**${x.nome}.** ${x.testo}`.trimEnd() : r;
  });
}
/** Una voce del catalogo da cui partire: gli stessi dati, da cambiare. */
export function daVoce(v: Voce): Proprio | null {
  const genere =
    v.genere === "Classi"
      ? v.riga.startsWith("sottoclasse")
        ? "sottoclasse"
        : "classe"
      : v.genere === "Origini"
        ? v.riga.startsWith("specie")
          ? "specie"
          : "background"
        : GENERI.find((g) => g.genere === v.genere)?.id;
  const g = genereDi(genere ?? "");
  if (!g) return null;
  const base = {
    genere: g.id,
    nome: v.nome,
    manuale: "",
    // Di chi è l'originale si dice anche dopo averlo cambiato.
    basato: v.raccolta.licenza ? `${MODIFICATO}${v.raccolta.attribuzione || v.raccolta.nome}` : "",
    gioco: v.raccolta.gioco,
  };
  const { valori, testo: resto } = dalTesto(g.id, v.testo),
    suoi = lista(v.gioco.tratti).map(oggetto);
  if (g.id === "specie") for (const { chiave: k } of g.campi) if (testo(v.gioco[k])) valori[k] = testo(v.gioco[k]);
  if (g.id === "mostro")
    return { ...base, valori: {}, testo: [scriviBlocco(v.gioco), v.testo].filter(Boolean).join("\n\n") };
  if (g.tipo === "oggetto") {
    for (const { chiave: k } of g.campi) if (k in v.gioco) valori[k] = v.gioco[k] === true ? "sì" : testo(v.gioco[k]);
    valori.categoria = v.riga.split(",")[0]!.trim();
    return { ...base, valori, testo: v.testo };
  }
  if (g.id === "sottoclasse") valori.classe = v.riga.split(",")[1]?.trim() ?? "";
  if (g.id === "talento") valori.categoria = v.riga;
  if (g.id === "incantesimo") {
    valori.scuola = v.riga
      .split(",")[0]!
      .replace(/^trucchetto di /, "")
      .trim();
    valori.livello = /livello (\d)/.exec(v.riga)?.[1] ?? "0";
  }
  return {
    ...base,
    valori,
    testo: suoi.length ? suoi.map((x) => `**${testo(x.nome)}.** ${testo(x.testo)}`).join("\n\n") : resto,
  };
}

// --- Da passare ad altri ---
/** Un file di contenuti con le voci proprie. Quelle prese da un manuale restano fuori: non sono di chi le ha copiate. */
export function esporta(tutti: Proprio[], nome: string, gioco: string): string {
  const miei = tutti.filter((x) => !x.manuale),
    id =
      piano(nome)
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "contenuti";
  return JSON.stringify(
    {
      formato: "gdr-contenuti",
      versione: 1,
      id,
      nome,
      gioco,
      licenza: "",
      attribuzione: [...new Set(miei.map((x) => x.basato).filter(Boolean))].join(" "),
      voci: miei.map((x, i) => {
        const { raccolta: _, ...v } = inVoce(x, `${id}.${i + 1}`);
        return v;
      }),
    },
    null,
    1,
  );
}
