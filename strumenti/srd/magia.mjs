// Incantesimi e oggetti magici.
import { elenco, metri, parole, prosa } from "./fonte.mjs";

const tutti = (x) => (Array.isArray(x) ? x : x ? [x] : []);
const dadi = (d) =>
  [d.numero_dadi && `${d.numero_dadi}${d.dado}`, typeof d.bonus === "number" && d.bonus].filter(Boolean).join("+");
/** Che cosa si tira lanciandolo, dalla prima delle sue attività che chiede un tiro. Il resto si legge nel testo. */
function lancio(s) {
  const a = tutti(s.attivita).find((x) => ["attacco", "tiro-salvezza", "cura"].includes(x.tipo));
  if (!a) return undefined;
  // Un attacco seguito da un tiro salvezza, come il coltello che esplode.
  const poi = a.tipo === "attacco" && s.attivita.find((x) => x.tipo === "tiro-salvezza" && !x.innesco);
  const cura = typeof a.cura === "object" ? a.cura : null,
    danni = cura
      ? [{ ...cura, tipo_danno: "" }]
      : [a, ...(poi ? [poi] : [])]
          .flatMap((x) => tutti(x.colpito ?? x.fallimento))
          .flatMap((x) => (x.danno && !x.innesco ? [x.danno] : [])),
    // «I danni aumentano di 1d6 per ogni slot…», «quando l'incantatore raggiunge il 5º livello».
    piu = /aumenta(?:no)? di (\d+d\d+|\d+) per ogni slot/.exec(s.a_livelli_superiori ?? "")?.[1],
    cresce = !s.livello && /aumentano di \d+d\d+/.test(s.a_livelli_superiori ?? "");
  const out = {
    come: a.tipo === "tiro-salvezza" ? "salvezza" : a.tipo,
    contro: (a.tiro_salvezza ?? poi?.tiro_salvezza) && parole((a.tiro_salvezza ?? poi.tiro_salvezza).caratteristica),
    meta: a.successo === "danno-dimezzato" || undefined,
    danni: danni
      .map((d) => ({
        dadi: dadi(d),
        tipo: typeof d.tipo_danno === "string" ? parole(d.tipo_danno) : d.tipo_danno ? "a scelta" : "",
      }))
      .filter((x) => x.dadi),
    mod: danni.some((d) => d.bonus?.caratteristica) || undefined,
    volte: a.attacco?.ripetizioni,
    piu,
    // «Un raggio aggiuntivo per ogni slot», «due raggi al 5º livello».
    raggi: /raggio aggiuntivo per ogni slot/.test(s.a_livelli_superiori ?? "")
      ? "slot"
      : /due raggi al 5º livello/.test(s.a_livelli_superiori ?? "")
        ? "livello"
        : undefined,
    cresce: cresce || undefined,
  };
  if (!out.danni.length) delete out.danni;
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined && v !== null));
}
export function incantesimo(s) {
  const riga = s.livello ? `${s.scuola}, livello ${s.livello}` : `trucchetto di ${s.scuola}`;
  const testa = [
    ["Lancio", `${parole(s.tempo_lancio)}${s.innesco ? `, ${prosa(s.innesco)}` : ""}${s.rituale ? " o rituale" : ""}`],
    ["Gittata", metri(s.gittata)],
    ["Componenti", s.componenti.join(", ")],
    ["Durata", `${s.concentrazione ? "concentrazione, " : ""}${s.durata}`],
    ["Classi", elenco(s.classi)],
  ];
  return {
    id: s.id,
    nome: s.nome,
    genere: "Incantesimi",
    riga,
    gioco: { lancio: lancio(s) },
    testo: [
      testa.map(([k, v]) => `**${k}** ${v}`).join("\n"),
      prosa(s.descrizione),
      s.a_livelli_superiori && prosa(s.a_livelli_superiori),
    ]
      .filter(Boolean)
      .join("\n\n"),
  };
}

const RARITA = {
  comune: "comune",
  "non-comune": "non comune",
  rara: "raro",
  "molto-rara": "molto raro",
  leggendaria: "leggendario",
};
const GENERI = { arma: "arma", armatura: "protezione", pozione: "sostanza", pergamena: "documento" };
export const magico = (o) => ({
  id: o.id,
  nome: o.nome,
  genere: "Oggetti magici",
  tipo: "oggetto",
  riga: `${parole(o.categoria)}, ${RARITA[o.rarita] ?? parole(o.rarita ?? "")}${o.richiede_sintonia ? ", richiede sintonia" : ""}`,
  campi: { genere: GENERI[o.categoria] ?? "strumento" },
  gioco: {
    ...(RARITA[o.rarita] ? { rarita: RARITA[o.rarita] } : {}),
    ...(o.richiede_sintonia ? { sintonia: true } : {}),
  },
  testo: prosa(o.descrizione ?? o.corpo),
});
