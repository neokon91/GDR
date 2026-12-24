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
const varianti = (s) =>
  [
    s.antenati_draconici?.map((a) => `**${a.nome}** ${parole(a.tipo_danno)}`),
    [...(s.lignaggi_elfici ?? []), ...(s.retaggi_immondi ?? [])].map(
      (l) =>
        `**${l.nome}** ${[1, 3, 5]
          .map(
            (n) =>
              l[`livello${n}`] &&
              `${n}º: ${/^dnd\./.test(l[`livello${n}`]) ? nome(l[`livello${n}`]).toLowerCase() : l[`livello${n}`]}`,
          )
          .filter(Boolean)
          .join("; ")}`,
    ),
  ]
    .flatMap((x) => x ?? [])
    .join("\n");
/** I tratti di una specie come voci, e quello che dicono di sensi e resistenze. */
function daiTratti(s) {
  // «a, b e c»: l'ultimo «e» separa come una virgola.
  const nomi = (s.tratti_sintesi ?? "")
    .replace(/([a-z])-([a-z])/g, "$1 $2")
    .replace(/ e (?!.* e )/, ", ")
    .split(", ")
    .filter(Boolean)
    .map((n) => n.charAt(0).toUpperCase() + n.slice(1));
  const tratti = s.tratti
    ? s.tratti.map((t) => ({ nome: t.nome, testo: prosa(t.descrizione) }))
    : nomi.map((n) => ({ nome: n, testo: "" }));
  const vede = tratti.find((t) => /^scurovisione/i.test(t.nome)),
    quanto = /gittata di (\d+) metri/.exec(vede?.testo ?? "")?.[1] ?? (/superiore/.test(vede?.nome) ? 36 : 18),
    resiste = tratti.map((t) => /resistenza ai danni da (\p{L}+)/u.exec(t.testo)?.[1]).filter(Boolean);
  return {
    ...(vede && { sensi: `scurovisione ${quanto} m` }),
    ...(resiste.length && { resistenze: resiste.join(", ") }),
    tratti,
  };
}
export const specie = (s) => ({
  id: s.id,
  nome: s.nome,
  genere: "Origini",
  // Una specie nel mondo è un popolo, coi suoi valori di gioco.
  tipo: "popolo",
  riga: "specie",
  gioco: {
    creatura: parole(s.tipo),
    taglia: [s.taglia].flat().map(parole).join(" o "),
    velocita: metri(s.velocita.camminata),
    ...daiTratti(s),
  },
  testo: [varianti(s)].filter(Boolean).join("\n\n"),
});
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
