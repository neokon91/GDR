// Incantesimi e oggetti magici.
import { elenco, metri, parole, prosa } from "./fonte.mjs";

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
    testo: [testa.map(([k, v]) => `**${k}** ${v}`).join("\n"), prosa(s.descrizione), s.scaling && prosa(s.scaling)]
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
