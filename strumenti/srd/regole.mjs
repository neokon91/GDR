// Regole, glossario, condizioni e lingue.
import { nome, nomiDi, prosa, righe } from "./fonte.mjs";

const vedi = (r) => (r.vedi_anche?.length ? `**Vedi anche** ${r.vedi_anche.map(nome).join(", ")}` : "");
export const regola = (genere) => (r) => ({
  id: r.id,
  nome: r.nome,
  genere,
  riga: r.categoria && genere === "Regole" ? r.categoria : "",
  testo: [prosa(r.corpo || r.descrizione), nomiDi(r.tipi ?? r.tipo_danno), vedi(r)].filter(Boolean).join("\n\n"),
});
export const lingue = (l) => ({
  id: l.id,
  nome: l.nome,
  genere: "Regole",
  riga: "Lingue",
  testo: righe([
    ["Standard", nomiDi(l.lingue_standard)],
    ["Rare", nomiDi(l.lingue_rare)],
  ]),
});
