// Le statistiche di un mostro. Un dato che manca o che varia resta fuori: mai un numero inventato.
import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { elenco, metri, parole, prosa, segno } from "./fonte.mjs";

const CAR = [
  ["forza", "FOR"],
  ["destrezza", "DES"],
  ["costituzione", "COS"],
  ["intelligenza", "INT"],
  ["saggezza", "SAG"],
  ["carisma", "CAR"],
];
const FACCE = { minuscola: 4, piccola: 6, media: 8, grande: 10, enorme: 12, mastodontica: 20 };
const { abilita: ABILITA, pe_per_gs: PE } = parse(readFileSync("contenuti/tabelle.yaml", "utf8"));
const bonus = (gs) => (/^\d+$/.test(gs) ? 2 + Math.floor(Math.max(0, gs - 1) / 4) : /^1\/\d$/.test(gs) ? 2 : undefined);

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
  const righe = [
    [
      ["CA", ca],
      ["Iniziativa", iniziativa === undefined ? undefined : segno(iniziativa)],
      ["PF", pf && `${pf} (${dv}d${facce}${extra ? ` ${extra > 0 ? "+" : "-"} ${Math.abs(extra)}` : ""})`],
      ["Velocità", vel],
    ]
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => `**${k}** ${v}`)
      .join(" · "),
    `| ${CAR.map(([, s]) => s).join(" | ")} |\n|${CAR.map(() => ":-:").join("|")}|\n| ${CAR.map(([c]) => `${val[c]} (${segno(mod[c])})`).join(" | ")} |`,
  ];
  const dati = [
    [
      "Tiri salvezza",
      bc !== undefined &&
        CAR.filter(([c]) => m.caratteristiche[c].competenza)
          .map(([c, s]) => `${s} ${segno(mod[c] + bc)}`)
          .join(", "),
    ],
    [
      "Abilità",
      bc !== undefined &&
        (m.abilita ?? [])
          .flatMap((x) => Object.entries(x))
          .map(([a, g]) => {
            const d = ABILITA[a.replace(/-/g, "_")];
            return `${d.label} ${segno(mod[d.caratteristica] + bc * (g === "maestria" ? 2 : 1))}`;
          })
          .join(", "),
    ],
    ["Vulnerabilità", m.vulnerabilita && elenco(m.vulnerabilita)],
    ["Resistenze", m.resistenze && elenco(m.resistenze)],
    [
      "Immunità",
      [m.immunita_danni && elenco(m.immunita_danni), m.immunita_condizioni && elenco(m.immunita_condizioni)]
        .filter(Boolean)
        .join("; "),
    ],
    [
      "Sensi",
      [
        ...Object.entries(m.sensi ?? {}).map(([k, v]) => `${parole(k)} ${metri(v)}`),
        m.percezione_passiva !== undefined && `percezione passiva ${m.percezione_passiva}`,
      ]
        .filter(Boolean)
        .join(", "),
    ],
    [
      "Lingue",
      (m.lingue ?? [])
        .map((l) =>
          typeof l === "string"
            ? parole(l)
            : Object.entries(l)
                .map(([k, v]) => `${k} ${metri(v)}`)
                .join(", "),
        )
        .join(", "),
    ],
    ["GS", bc !== undefined && `${gs} (PE ${String(PE[gs]).replace(/\B(?=(\d{3})+$)/g, ".")}; BC ${segno(bc)})`],
  ].filter(([, v]) => v);
  righe.push(dati.map(([k, v]) => `**${k}** ${v}`).join("\n"));
  for (const [k, titolo] of [
    ["tratti", "Tratti"],
    ["azioni", "Azioni"],
    ["azioni_bonus", "Azioni bonus"],
    ["reazioni", "Reazioni"],
    ["azioni_leggendarie", "Azioni leggendarie"],
  ])
    if (m[k]?.length) righe.push(`### ${titolo}`, ...m[k].map((a) => `**${a.nome}.** ${prosa(a.descrizione)}`));
  const gioco = { livello: bc === undefined ? undefined : `GS ${gs}`, ca, pf, pf_max: pf, bc, iniziativa, ...val };
  return {
    id: m.id,
    nome: m.nome,
    genere: "Mostri",
    tipo: "personaggio",
    riga: [parole(m.tipo), taglie.join(" o "), bc !== undefined && `GS ${gs}`].filter(Boolean).join(", "),
    gioco: Object.fromEntries(Object.entries(gioco).filter(([, v]) => v !== undefined)),
    testo: righe.join("\n\n"),
  };
}
