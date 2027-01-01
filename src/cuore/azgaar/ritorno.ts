/** @file Riporta nel file `.map` i nomi e le descrizioni modificati nelle note. Il resto del file rimane invariato. */
import { lista, numero, oggetto, testo, type Dati } from "../valori";
import { eMap, inRighe, RIGHE } from "./mappa";

/** Modifiche a un elemento della mappa: nome, descrizione o entrambi. */
export type Ritocco = { nome?: string; frase?: string };

export const esc = (t: string) =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** La descrizione del plugin occupa un paragrafo iniziale distinto, l'unico riscritto agli aggiornamenti successivi. */
const conFrase = (nota: string, frase: string, che: string): string =>
  (frase ? `<p data-gdr="${che}">${esc(frase)}</p>` : "") +
  nota.replace(new RegExp(`<p data-gdr="${che}">[\\s\\S]*?</p>`), "");

/** Posizione degli elementi nel file e loro identificatore nelle versioni precedenti. */
const POSTO: Record<string, { riga: number; id: string }> = {
  terra: { riga: RIGHE.regni, id: "state" },
  regno: { riga: RIGHE.regni, id: "state" },
  citta: { riga: RIGHE.citta, id: "burg" },
  provincia: { riga: RIGHE.province, id: "province" },
  cultura: { riga: RIGHE.culture, id: "culture" },
  culto: { riga: RIGHE.fedi, id: "religion" },
  dio: { riga: RIGHE.fedi, id: "religion" },
  segno: { riga: RIGHE.segni, id: "marker" },
  evento: { riga: RIGHE.eventi, id: "event" },
};

/** File modificato e numero di modifiche applicate; `null` se il formato non è riscrivibile. */
export function ritocca(contenuto: string, ritocchi: Map<string, Ritocco>): { file: string; quanti: number } | null {
  if (!eMap(contenuto)) return null;
  const aCapo = contenuto.includes("\r\n") ? "\r\n" : "\n",
    righe = inRighe(contenuto),
    lette = new Map<number, unknown[]>();
  const elenco = (r: number): unknown[] => {
    if (!lette.has(r)) lette.set(r, lista(JSON.parse(righe[r] || "[]")));
    return lette.get(r)!;
  };
  // Le versioni precedenti conservano le note in un'unica riga, le recenti nell'elemento descritto.
  const aParte = !!righe[RIGHE.note]?.startsWith("[");
  let quanti = 0,
    disegno = righe[RIGHE.disegno] ?? "";
  for (const [id, { nome, frase }] of ritocchi) {
    const [che = "", n = ""] = id.split(":"),
      posto = POSTO[che];
    // Gli avvenimenti mancano nei file delle versioni precedenti.
    if (!posto || posto.riga >= righe.length) continue;
    const x = elenco(posto.riga).find((v) => numero(oggetto(v).i) === Number(n) && oggetto(v).removed !== true) as
      Dati | undefined;
    if (!x) continue;
    quanti++;
    if (che === "dio") {
      // Una divinità può essere condivisa da più fedi. Il testo dopo la virgola è la sua descrizione.
      const [prima = "", ...detto] = testo(x.deity).split(", "),
        poi = [nome ?? prima, frase ?? detto.join(", ")].filter(Boolean).join(", ");
      for (const f of elenco(posto.riga).map(oggetto)) if (testo(f.deity).split(", ")[0] === prima) f.deity = poi;
      continue;
    }
    const etichetta = oggetto(x.label);
    if (nome) {
      if (che === "regno") {
        x.fullName = nome;
        // La barra indica l'andata a capo nell'etichetta.
        if (testo(etichetta.text)) x.label = { ...etichetta, text: nome };
      } else {
        const prima = testo(x.name);
        // Etimologia e origine automatica descrivono il nome precedente.
        delete x.meaning;
        delete x.auto;
        // Conserva la popolazione tra parentesi: «Anor (Human)».
        x.name = nome + (che === "cultura" || che === "culto" ? (/ \([^)]*\)/.exec(prima)?.[0] ?? "") : "");
        // Il nome completo contiene quello breve: «Duchy of Crystormia».
        if (prima && testo(x.fullName).includes(prima)) x.fullName = testo(x.fullName).replace(prima, () => nome);
        if (prima && testo(etichetta.text).includes(prima))
          x.label = { ...etichetta, text: testo(etichetta.text).replace(prima, () => nome) };
        // Aggiorna anche il nome presente nel disegno, nelle versioni che lo salvano.
        if (che === "citta" && disegno)
          disegno = disegno.replace(
            new RegExp(`(<text[^>]*\\bid="burgLabel${n}"[^>]*>)[^<]*(</text>)`),
            (_, a: string, b: string) => a + esc(nome) + b,
          );
      }
    }
    if (nome || frase !== undefined) {
      if (aParte) {
        const note = elenco(RIGHE.note) as Dati[],
          sua = note.find((v) => testo(v.id) === `${posto.id}${n}`);
        if (sua) {
          if (nome) sua.name = nome;
          if (frase !== undefined) sua.legend = conFrase(testo(sua.legend), frase, che);
        } else if (frase)
          note.push({ id: `${posto.id}${n}`, name: nome || testo(x.name), legend: conFrase("", frase, che) });
      } else if (frase !== undefined) {
        const poi = conFrase(testo(x.note), frase, che);
        if (poi) x.note = poi;
        else delete x.note;
      }
    }
  }
  for (const [r, v] of lette) righe[r] = JSON.stringify(v);
  righe[RIGHE.disegno] = disegno;
  return { file: righe.join(aCapo), quanti };
}
