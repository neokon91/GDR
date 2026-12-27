// Le statistiche di un mostro. Un dato che manca o che varia resta fuori: mai un numero inventato.
import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { elenco, metri, parole, prosa } from "./fonte.mjs";

const CAR = [
  ["forza", "FOR"],
  ["destrezza", "DES"],
  ["costituzione", "COS"],
  ["intelligenza", "INT"],
  ["saggezza", "SAG"],
  ["carisma", "CAR"],
];
const FACCE = { minuscola: 4, piccola: 6, media: 8, grande: 10, enorme: 12, mastodontica: 20 };
const leggi = (f) => parse(readFileSync(f, "utf8"));
const { pe_per_gs: PE } = leggi("contenuti/tabelle.yaml");
// Da che caratteristica dipende un'abilità lo dice già il modulo del gioco: «Rapidità di Mano» → destrezza.
const ABILITA = Object.fromEntries(
  Object.entries(leggi("dati/moduli/dnd55.yaml").regole.creazione.abilita).map(([nome, caratteristica]) => [
    nome.normalize("NFD").replace(/\p{M}/gu, "").replaceAll(" ", "-"),
    { nome: nome.replace(/(?<!\p{L})(?!di )\p{L}/gu, (l) => l.toUpperCase()), caratteristica },
  ]),
);
const bonus = (gs) => (/^\d+$/.test(gs) ? 2 + Math.floor(Math.max(0, gs - 1) / 4) : /^1\/\d$/.test(gs) ? 2 : undefined);

const lingua = (l) =>
  typeof l === "string"
    ? parole(l)
    : Object.entries(l)
        .map(([k, v]) => `${k} ${metri(v)}`)
        .join(", ");

export function mostro(m) {
  const val = Object.fromEntries(CAR.map(([c]) => [c, m.caratteristiche[c].valore])),
    mod = Object.fromEntries(CAR.map(([c]) => [c, Math.floor((val[c] - 10) / 2)]));
  const gs = String(m.gs ?? ""),
    bc = bonus(gs),
    taglie = [m.taglia].flat(),
    facce = FACCE[taglie[0]],
    dv = Number.isInteger(m.dadi_vita) ? m.dadi_vita : undefined;
  const extra = dv && dv * mod.costituzione,
    pf = dv && facce ? Math.max(1, Math.floor((dv * (facce + 1)) / 2) + extra) : undefined,
    ca = m.ca?.variabile ? undefined : m.ca?.valore;
  const iniziativa = !m.iniziativa
    ? mod.destrezza
    : bc === undefined
      ? undefined
      : mod.destrezza + bc * (m.iniziativa === "maestria" ? 2 : 1);
  const vel = Object.entries(m.velocita)
    .map(([k, v]) => (k === "camminata" ? metri(v) : `${parole(k)} ${metri(v)}`))
    .join(", ");
  const competenti = CAR.filter(([c]) => m.caratteristiche[c].competenza);
  const abilita = (m.abilita ?? []).flatMap((x) => Object.entries(x));
  const voci = (v) => v?.map((a) => ({ nome: a.nome, testo: prosa(a.descrizione) }));
  const gioco = {
    gs: bc === undefined ? undefined : gs,
    taglia: taglie.join(" o "),
    creatura: parole(m.tipo),
    ca,
    pf,
    pf_max: pf,
    dadi_vita: pf && `${dv}d${facce}${extra ? ` ${extra > 0 ? "+" : "-"} ${Math.abs(extra)}` : ""}`,
    iniziativa,
    bc,
    velocita: vel,
    ...val,
    vulnerabilita: m.vulnerabilita && elenco(m.vulnerabilita),
    resistenze: m.resistenze && elenco(m.resistenze),
    immunita: [m.immunita_danni, m.immunita_condizioni].filter(Boolean).map(elenco).join("; "),
    sensi: [
      ...Object.entries(m.sensi ?? {}).map(([k, v]) => `${parole(k)} ${metri(v)}`),
      ...(m.percezione_passiva === undefined ? [] : [`percezione passiva ${m.percezione_passiva}`]),
    ].join(", "),
    lingue: (m.lingue ?? []).map(lingua).join(", "),
    pe: bc === undefined ? undefined : String(PE[gs]).replace(/\B(?=(\d{3})+$)/g, "."),
    // Senza un grado di sfida non c'è un bonus di competenza da sommare: meglio niente che un totale sbagliato.
    tiri_salvezza: bc && Object.fromEntries(competenti.map(([c]) => [c, mod[c] + bc])),
    abilita:
      bc &&
      Object.fromEntries(
        abilita.map(([a, grado]) => {
          const { nome, caratteristica } = ABILITA[a];
          return [nome, mod[caratteristica] + bc * (grado === "maestria" ? 2 : 1)];
        }),
      ),
    tratti: voci(m.tratti),
    azioni: voci(m.azioni),
    azioni_bonus: voci(m.azioni_bonus),
    reazioni: voci(m.reazioni),
    azioni_leggendarie: voci(m.azioni_leggendarie),
  };
  const vuoto = (v) => v === undefined || v === "" || (typeof v === "object" && !Object.keys(v).length);
  return {
    id: m.id,
    nome: m.nome,
    genere: "Mostri",
    tipo: "creatura",
    // Uno sciame, nelle regole, è fatto di bestie.
    campi: { genere: parole(m.tipo) === "sciame" ? "bestia" : parole(m.tipo) },
    riga: [parole(m.tipo), taglie.join(" o "), bc !== undefined && `GS ${gs}`].filter(Boolean).join(", "),
    // Il testo non c'è: lo compone la scheda del gioco da questi valori, che sono anche quelli della nota.
    gioco: Object.fromEntries(Object.entries(gioco).filter(([, v]) => !vuoto(v))),
    testo: "",
  };
}
