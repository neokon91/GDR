// Quello che serve a fare un personaggio: classi, sottoclassi, specie, background, talenti.
import { metri, nome, parole, prosa, righe } from "./fonte.mjs";

const scelte = (c) =>
  c && `${c.quantita} a scelta${c.scelte.includes("tutte") ? "" : ` fra ${c.scelte.map(nome).join(", ")}`}`;
const competenze = (v) =>
  v
    ?.map((x) =>
      typeof x === "string" ? parole(x) : `${parole(x.categoria)} (${x.proprieta.map(parole).join(" o ")})`,
    )
    .join(", ");
const dotazione = (e) =>
  e
    ?.map(
      (s) =>
        `(${s.nome}) ${s.oggetti.map((o) => (o.scelta ? "a scelta" : o.articolo === "dnd.valuta.moneta-oro" ? `${o.quantita} mo` : `${o.quantita ? `${o.quantita} ` : ""}${nome(o.articolo).toLowerCase()}`)).join(", ")}`,
    )
    .join("; ");
const privilegi = (ps, livello = (p) => p.livello ?? p.Livello) =>
  [...ps]
    .map((p) => [livello(p), p])
    .sort((a, b) => (a[0] ?? 0) - (b[0] ?? 0))
    .map(([l, p]) => `**${l ? `${l}º livello: ` : ""}${p.nome}.** ${prosa(p.descrizione)}`);
/**
 * Le risorse che si spendono e tornano riposando: quante a ogni livello, e quante ne rende un riposo breve. Un nome di
 * caratteristica vuol dire «quanto il suo modificatore, almeno una».
 */
const RISORSE = {
  numero_ira: ["Ira", 1],
  incanalare_divinita: ["Incanalare Divinità", 1],
  forma_selvatica: ["Forma Selvatica", 1],
  recuperare_energie: ["Recuperare Energie", 1],
  concentrazione: ["Punti Concentrazione", "tutte"],
  punti_stregoneria: ["Punti Stregoneria", 0],
  nemico_prescelto: ["Nemico Prescelto", 0],
};
const risorse = (bb) => [
  ...Object.entries(RISORSE).flatMap(([k, [nome, breve]]) =>
    bb.some((l) => l[k]) ? [{ nome, breve, quante: bb.map((l) => l[k] ?? 0) }] : [],
  ),
  // Dal 5º livello l'ispirazione torna anche con un riposo breve.
  ...(bb.some((l) => l.dado_bardico)
    ? [
        {
          nome: "Ispirazione Bardica",
          breve: "tutte",
          breve_dal: 5,
          quante: "carisma",
          dado: bb.map((l) => l.dado_bardico),
        },
      ]
    : []),
];
/** Quello che cresce col livello, in poco spazio: una voce per livello, gli slot separati da spazi. */
function crescita(c) {
  const bb = c.tabella_progressione.benefici,
    slot = bb.map((l) => {
      const n = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => l.slot_incantesimo?.[`livello${i}`] ?? 0);
      while (n.length && !n.at(-1)) n.pop();
      return n.join(" ");
    });
  const di = (p) => bb.filter((l) => l.privilegi?.some((x) => x.startsWith(p))).map((l) => l.livello);
  return {
    aumenti: di("aumento-punteggi"),
    ...(risorse(bb).length && { risorse: risorse(bb) }),
    ...(slot.some(Boolean) && {
      slot,
      trucchetti: bb.map((l) => l.trucchetti_conosciuti ?? 0),
      preparati: bb.map((l) => l.incantesimi_preparati ?? 0),
    }),
  };
}
export function classe(c) {
  const dove = {};
  for (const l of c.tabella_progressione.benefici) for (const p of l.privilegi ?? []) dove[p] ??= l.livello;
  const dati = righe([
    ["Caratteristica primaria", c.caratteristica_primaria.map(parole).join(", ")],
    ["Dado vita", `1d${c.dado_vita}`],
    ["Tiri salvezza", c.tiri_salvezza.map(parole).join(", ")],
    ["Abilità", scelte(c.competenze_abilita)],
    ["Armi", competenze(c.competenze_armi)],
    ["Armature", competenze(c.competenze_armature)],
    ["Strumenti", scelte(c.competenze_strumenti)],
  ]);
  const altre = [
    ["Metamagia", c.opzioni_metamagia],
    ["Suppliche occulte", c.suppliche_occulte],
  ].flatMap(([t, v]) =>
    v
      ? [
          `### ${t}`,
          ...v.map(
            (o) =>
              `**${o.nome}${o.costo_punti_stregoneria ? ` (${o.costo_punti_stregoneria} PS)` : ""}.** ${prosa(o.descrizione)}`,
          ),
        ]
      : [],
  );
  return {
    id: c.id,
    nome: c.nome,
    genere: "Classi",
    riga: `d${c.dado_vita}`,
    gioco: { progressione: crescita(c) },
    testo: [
      dati,
      prosa(c.descrizione),
      "### Privilegi",
      ...privilegi(c.privilegi, (p) => dove[p.id] ?? p.livello ?? p.Livello),
      ...altre,
    ].join("\n\n"),
  };
}
export const sottoclasse = (s) => ({
  id: s.id,
  nome: s.nome,
  genere: "Classi",
  riga: `sottoclasse, ${nome(s.classe)}`,
  testo: [
    s.citazione && `*${s.citazione}*`,
    prosa(s.descrizione),
    ...privilegi(s.privilegi),
    s.incantesimi &&
      `### Incantesimi\n\n${s.incantesimi.map((l) => `**${l.livello}º livello** ${l.incantesimi_preparati.map(nome).join(", ")}`).join("\n")}`,
  ]
    .filter(Boolean)
    .join("\n\n"),
});
/** Quello che i tratti dicono di sensi e resistenze, e i tratti come voci. */
function daiTratti(tratti, { scurovisione, resistenze } = {}) {
  const vede =
      scurovisione ??
      /gittata di (\d+) metri/.exec(tratti.find((t) => t.nome === "Scurovisione")?.descrizione ?? "")?.[1],
    resiste =
      resistenze ?? tratti.map((t) => /resistenza ai danni da (\p{L}+)/u.exec(t.descrizione)?.[1]).find(Boolean);
  return {
    ...(vede && { sensi: `scurovisione ${vede} m` }),
    ...(resiste && { resistenze: resiste }),
    tratti: tratti.map((t) => ({ nome: t.nome, testo: prosa(t.descrizione) })),
  };
}
/** Una specie nel mondo è un popolo, coi suoi valori di gioco. Ogni variante è una voce sua: cambia sensi, passo e resistenze. */
export const specie = (s) => {
  const voce = (x, riga, tratti, suo = {}, testo = "") => ({
    id: x.id,
    nome: x.nome,
    genere: "Origini",
    tipo: "popolo",
    riga,
    gioco: {
      creatura: parole(s.tipo),
      taglia: [s.taglia].flat().map(parole).join(" o "),
      velocita: metri((suo.velocita ?? s.velocita).camminata),
      ...daiTratti(tratti, suo),
    },
    testo,
  });
  const varianti = s.varianti ?? [];
  if (varianti.length && !s.tratti.some((t) => t.nome === s.tratto_scelto))
    throw new Error(`${s.id}: il tratto «${s.tratto_scelto}» non c'è`);
  return [
    voce(s, "specie", s.tratti, {}, varianti.map((v) => `**${v.nome}** ${v.breve}`).join("\n")),
    ...varianti.map((v) =>
      voce(
        v,
        `specie, ${s.nome}`,
        s.tratti.map((t) => (t.nome === s.tratto_scelto ? { ...t, descrizione: v.descrizione } : t)),
        v,
      ),
    ),
  ];
};
export const background = (b) => ({
  id: b.id,
  nome: b.nome,
  genere: "Origini",
  riga: "background",
  testo: righe([
    ["Caratteristiche", b.punteggi_caratteristica.map(parole).join(", ")],
    ["Talento", nome(b.talento_origine)],
    ["Abilità", b.competenze.abilita.map(parole).join(", ")],
    ["Strumenti", b.competenze.strumenti.map(nome).join(", ")],
    ["Equipaggiamento alternativo", dotazione(b.equipaggiamento_alternativo.scelte)],
  ]),
});
export const talento = (t) => ({
  id: t.id,
  nome: t.nome,
  genere: "Talenti",
  riga: parole(t.categoria),
  testo: [
    righe([
      ["Prerequisito", t.prerequisito],
      ["Ripetibile", t.ripetibile && "sì"],
    ]),
    prosa(t.corpo || t.descrizione),
  ]
    .filter(Boolean)
    .join("\n\n"),
});
