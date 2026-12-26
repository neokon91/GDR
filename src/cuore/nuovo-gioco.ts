// NUOVO GIOCO: da poche risposte a un modulo intero, con campi, tiri e scheda. Il file che ne esce si può poi cambiare a mano.
import { Document, isCollection, isPair, isScalar, visit } from "yaml";
import { ID, RISERVATE } from "./modello";
import type { Dati } from "./valori";

/** Come si legge un tiro: dado più valore, dado più il modificatore di un punteggio, dado non oltre il valore. */
export type Modo = "somma" | "modificatore" | "sotto" | "nessuno";
export type BozzaGioco = {
  nome: string;
  modo: Modo;
  dado: string;
  /** Quello che si tira, separato da virgole. */
  valori: string;
  /** Quello che cala e risale: ognuno ha il suo massimo. */
  punti: string;
  /** Il resto, da scrivere e basta. */
  altro: string;
};
export const DADO: Record<Modo, string> = { somma: "1d20", modificatore: "1d20", sotto: "1d100", nessuno: "1d20" };
export const BOZZA: BozzaGioco = { nome: "", modo: "somma", dado: "", valori: "", punti: "PF", altro: "" };

/** «Volontà di ferro» -> `volonta_di_ferro`, senza ripetere un nome già preso né uno che il nucleo usa per sé. */
export function chiaveDi(nome: string, presi: ReadonlySet<string>): string {
  const base =
    nome
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .replace(/^(?=\d)/, "v_") || "valore";
  const buona = (k: string) => ID.test(k) && !RISERVATE.has(k) && !presi.has(k);
  if (buona(base)) return base;
  let n = 2;
  while (!buona(`${base}_${n}`)) n++;
  return `${base}_${n}`;
}
const nomi = (s: string): string[] => [
  ...new Set(
    s
      .split(/[,;\n]/)
      .map((x) => x.replace(/["{}]/g, "").replace(/\s+/g, " ").trim())
      .filter(Boolean),
  ),
];
const aGruppi = <T>(x: T[], n: number): T[][] =>
  Array.from({ length: Math.ceil(x.length / n) }, (_, i) => x.slice(i * n, i * n + n));

/** Un campo o un tiro per riga: `forza: { etichetta: Forza, tipo: numero }`. */
function compatto(modulo: Dati): string {
  const doc = new Document(modulo),
    semplice = (x: unknown): boolean =>
      (isScalar(x) && !String(x.value).includes("\n")) || (isPair(x) && semplice(x.value));
  visit(doc, {
    Collection: (_, x) => {
      if (isCollection(x) && x.items.every(semplice) && x !== doc.contents) x.flow = true;
    },
  });
  return doc.toString({ lineWidth: 0 });
}

/** Il modulo scritto per intero. `presi` sono gli id dei giochi che ci sono già. */
export function scriviGioco(b: BozzaGioco, presi: ReadonlySet<string>): { id: string; yaml: string } {
  const id = chiaveDi(b.nome, presi),
    dado = b.dado.trim() || DADO[b.modo],
    chiavi = new Set<string>(["danno"]),
    nuova = (nome: string) => {
      const k = chiaveDi(nome, chiavi);
      chiavi.add(k);
      return k;
    };
  const valori = nomi(b.valori).map((nome) => ({ nome, k: nuova(nome) })),
    punti = nomi(b.punti).map((nome) => {
      const k = nuova(nome);
      chiavi.add(`${k}_max`);
      return { nome, k };
    }),
    altro = nomi(b.altro)
      .filter((nome) => nome.toLowerCase() !== "danno")
      .map((nome) => ({ nome, k: nuova(nome) }));
  const campi: Dati = {
    ...Object.fromEntries(valori.map(({ nome, k }) => [k, { etichetta: nome, tipo: "numero" }])),
    ...Object.fromEntries(
      punti.flatMap(({ nome, k }) => [
        [k, { etichetta: nome, tipo: "numero" }],
        [`${k}_max`, { etichetta: `${nome} (massimo)`, tipo: "numero" }],
      ]),
    ),
    ...Object.fromEntries(altro.map(({ nome, k }) => [k, { etichetta: nome, tipo: "testo" }])),
    danno: { etichetta: "Danno", tipo: "testo", aiuto: "Es. 1d6+2" },
  };
  const tiro = (k: string): Dati | null =>
    b.modo === "sotto"
      ? { formula: dado, riesce: `<= {{${k}}}` }
      : b.modo === "nessuno"
        ? null
        : { formula: `${dado}{{${b.modo === "somma" ? "segno" : "mod"} ${k}}}` };
  const tiri = [
    ...valori.flatMap(({ nome, k }) => {
      const t = tiro(k);
      return t ? [{ nome, ...t }] : [];
    }),
    { nome: "Danno", formula: "{{danno}}" },
  ];
  const righe = [
    valori.length && `{{fila ${valori.map(({ nome, k }) => `"${nome}" ${k}`).join(" ")}}}`,
    punti.length && `{{fila ${punti.map(({ nome, k }) => `"${nome}" (su ${k} ${k}_max)`).join(" ")}}}`,
    `{{fila ${[...altro, { nome: "Danno", k: "danno" }].map(({ nome, k }) => `"${nome}" ${k}`).join(" ")}}}`,
  ].filter(Boolean);
  const modulo = {
    id,
    nome: b.nome.trim(),
    dado,
    campi: {
      personaggio: campi,
      creatura: campi,
      oggetto: { danno: { etichetta: "Danno", tipo: "testo", per: ["arma"] } },
    },
    tiri: { personaggio: tiri, creatura: tiri, oggetto: [{ nome: "Danno", formula: "{{danno}}" }] },
    schede: { personaggio: righe.join("\n\n"), creatura: righe.join("\n\n") },
    // L'arma che uno possiede dice quanto male fa.
    agganci: { personaggio: [{ via: "possiede", serve: "danno", prendi: { danno: "danno" } }] },
    regole: {
      giocante: {
        righe: [
          ...aGruppi(
            valori.map((x) => x.k),
            3,
          ),
          ...punti.map(({ k }) => [k, `${k}_max`]),
          ...aGruppi([...altro.map((x) => x.k), "danno"], 2),
        ],
        ...(b.modo === "modificatore" && { modificatori: valori.map((x) => x.k) }),
      },
    },
  };
  return {
    id,
    yaml: `# ${modulo.nome.replace(/\s+/g, " ")}: le regole in numeri, senza testi del manuale.
# «campi» sono i valori della scheda, «tiri» i pulsanti coi dadi, «schede» come si legge.
# Le righe con & e * dicono che personaggi e creature hanno le stesse cose: per dividerle, riscrivile sotto «creatura».
${compatto(modulo)}
# Se contate i soldi, quanto vale ogni moneta nella più piccola (va sotto «regole», rientrato di due spazi):
#   monete: { mo: 100, ma: 10, mr: 1 }
`,
  };
}
