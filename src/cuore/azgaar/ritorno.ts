// DALLE NOTE ALLA MAPPA: nomi e descrizioni cambiati nel mondo tornano nel file `.map`. Il resto del file esce com'era, riga
// per riga: confini, strade e terreno sono di Azgaar.
import { lista, numero, oggetto, testo, type Dati } from "../valori";
import { eMap, inRighe, RIGHE } from "./mappa";

/** Che cosa cambia di una cosa della mappa: il nome, la frase che la descrive, o tutt'e due. */
export type Ritocco = { nome?: string; frase?: string };

export const esc = (t: string) =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** La nostra frase sta in un paragrafo suo, in testa: la volta dopo si riscrive quello, e il resto della nota non si tocca. */
const conFrase = (nota: string, frase: string, che: string): string =>
  (frase ? `<p data-gdr="${che}">${esc(frase)}</p>` : "") +
  nota.replace(new RegExp(`<p data-gdr="${che}">[\\s\\S]*?</p>`), "");

/** Dove sta ognuna delle nostre cose, e come la chiamano le note nelle versioni vecchie. */
const POSTO: Record<string, { riga: number; id: string }> = {
  terra: { riga: RIGHE.regni, id: "state" },
  regno: { riga: RIGHE.regni, id: "state" },
  citta: { riga: RIGHE.citta, id: "burg" },
  provincia: { riga: RIGHE.province, id: "province" },
  cultura: { riga: RIGHE.culture, id: "culture" },
  culto: { riga: RIGHE.fedi, id: "religion" },
  dio: { riga: RIGHE.fedi, id: "religion" },
  segno: { riga: RIGHE.segni, id: "marker" },
};

/** Il file coi ritocchi, e quanti ne sono entrati; `null` se non è un salvataggio che si può riscrivere. */
export function ritocca(contenuto: string, ritocchi: Map<string, Ritocco>): { file: string; quanti: number } | null {
  if (!eMap(contenuto)) return null;
  const aCapo = contenuto.includes("\r\n") ? "\r\n" : "\n",
    righe = inRighe(contenuto),
    lette = new Map<number, unknown[]>();
  const elenco = (r: number): unknown[] => {
    if (!lette.has(r)) lette.set(r, lista(JSON.parse(righe[r] || "[]")));
    return lette.get(r)!;
  };
  // Le versioni vecchie tengono tutte le note in una riga; le nuove, ognuna sulla cosa che descrive.
  const aParte = !!righe[RIGHE.note]?.startsWith("[");
  let quanti = 0,
    disegno = righe[RIGHE.disegno] ?? "";
  for (const [id, { nome, frase }] of ritocchi) {
    const [che = "", n = ""] = id.split(":"),
      posto = POSTO[che];
    if (!posto) continue;
    const x = elenco(posto.riga).find((v) => numero(oggetto(v).i) === Number(n) && oggetto(v).removed !== true) as
      Dati | undefined;
    if (!x) continue;
    quanti++;
    if (che === "dio") {
      // Più fedi possono venerarlo: cambia per tutte. Quello che viene dopo la virgola lo descrive.
      const [prima = "", ...detto] = testo(x.deity).split(", "),
        poi = [nome ?? prima, frase ?? detto.join(", ")].filter(Boolean).join(", ");
      for (const f of elenco(posto.riga).map(oggetto)) if (testo(f.deity).split(", ")[0] === prima) f.deity = poi;
      continue;
    }
    const etichetta = oggetto(x.label);
    if (nome) {
      if (che === "regno") {
        x.fullName = nome;
        // L'etichetta sulla mappa va a capo dove c'è una sbarra.
        if (testo(etichetta.text)) x.label = { ...etichetta, text: nome };
      } else {
        const prima = testo(x.name);
        // «Anor (Human)»: la gente fra parentesi resta.
        x.name = nome + (che === "cultura" || che === "culto" ? (/ \([^)]*\)/.exec(prima)?.[0] ?? "") : "");
        // «Duchy of Crystormia»: dentro il nome intero c'è quello breve.
        if (prima && testo(x.fullName).includes(prima)) x.fullName = testo(x.fullName).replace(prima, () => nome);
        if (prima && testo(etichetta.text).includes(prima))
          x.label = { ...etichetta, text: testo(etichetta.text).replace(prima, () => nome) };
        // Nelle versioni che salvano anche il disegno, il nome di una città è scritto pure lì.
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
