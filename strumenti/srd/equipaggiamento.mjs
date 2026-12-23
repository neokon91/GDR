// Armi, armature, strumenti, veicoli e il resto che si compra.
import { nome, numero, parole, prosa, righe } from "./fonte.mjs";

const costo = (c) =>
  c?.valore === undefined
    ? undefined
    : `${numero(c.valore)} ${{ oro: "mo", argento: "ma", rame: "mr" }[(c.valuta ?? c.unita).replace("moneta-", "")]}`;
const classeArmatura = (o) => {
  const e = o.attivita?.[0]?.effetti?.[0],
    f = e?.formula;
  return !e
    ? undefined
    : !f
      ? `+${e.valore?.piatto ?? e.valore}`
      : `${f.base}${f.caratteristiche ? ` + mod DES${f.max_modificatore ? ` (max ${f.max_modificatore})` : ""}` : ""}`;
};

export function equipaggiamento(o) {
  const genere =
    {
      "mischia-semplice": "arma semplice da mischia",
      "mischia-da-guerra": "arma da guerra da mischia",
      "distanza-semplice": "arma semplice a distanza",
      "distanza-da-guerra": "arma da guerra a distanza",
    }[o.categoria] ?? parole(o.tipo ?? o.categoria ?? "cavalcatura");
  const proprieta = [
    ...(o.proprieta ?? []).map((p) =>
      typeof p === "string"
        ? parole(p)
        : Object.entries(p)
            .map(([k, v]) => `${parole(k)} ${typeof v === "object" ? Object.values(v).join("") : v}`)
            .join(", "),
    ),
  ].join(", ");
  // Quello che la nota avrà come valore di gioco non si ripete nel testo.
  const ca = o.categoria === "armature" ? classeArmatura(o) : o.classe_armatura;
  const veicolo = o.velocita || o.equipaggio || o.capacita_trasporto;
  const dati = righe([
    ["Gittata", o.gittata && `${numero(o.gittata.normale)}/${numero(o.gittata.lunga)} m`],
    ["Forza richiesta", o.requisito_forza],
    ["Furtività", o.svantaggio_furtivita && "svantaggio"],
    ["Caratteristica", o.caratteristica && parole(o.caratteristica)],
    ["Usi", o.utilizzo?.map((u) => `${u.azione} (CD ${u.cd})`).join("; ")],
    ["Crea", o.creazione?.map(nome).join(", ")],
    ["Varianti", o.varianti],
    ["Velocità di viaggio", o.velocita?.viaggio && `${numero(o.velocita.viaggio)} km/h`],
    ["Equipaggio", o.equipaggio],
    ["Passeggeri", o.passeggeri],
    ["Carico", o.carico === "-" ? undefined : o.carico],
    ["Capacità di trasporto", o.capacita_trasporto?.valore && `${numero(o.capacita_trasporto.valore)} kg`],
  ]);
  return {
    id: o.id,
    nome: o.nome,
    genere: "Equipaggiamento",
    tipo: "oggetto",
    campi: { genere: o.danno ? "arma" : veicolo ? "veicolo" : ca ? "protezione" : "strumento" },
    gioco: Object.fromEntries(
      Object.entries({
        danno: o.danno && `${/^\d/.test(o.danno.dado) ? "" : "1"}${o.danno.dado} ${parole(o.danno.tipo_danno)}`,
        ca,
        proprieta,
        padronanza: o.padronanza && parole(o.padronanza),
        costo: costo(o.costo),
        peso: o.peso?.valore && `${numero(o.peso.valore)} kg`,
      }).filter(([, v]) => v),
    ),
    riga: [genere, costo(o.costo)].filter(Boolean).join(", "),
    testo: [dati, prosa(o.descrizione)].filter(Boolean).join("\n\n"),
  };
}
