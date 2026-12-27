// LA SCHEDA DA STAMPARE di un personaggio dei giocatori: un foglio A4 coi numeri in alto, quello che sa fare, quello che
// porta con sé e le righe per scrivere. Vale per ogni gioco: che cosa c'è lo dicono i campi del suo modulo.
import { conSegno, modificatore, righeGiocante } from "./giocante";
import type { Campo, Modulo } from "./modello";
import { esc, html } from "./sito";
import { lista, numero, oggetto, testo, type Dati } from "./valori";

export type Foglio = {
  nome: string;
  /** Il mondo o la campagna, in piccolo. */
  dove: string;
  immagine: string;
  frase: string;
  numeri: Dati;
  /** Chi è: credenze, legami e quello che si è scelto di dire. */
  carattere: [string, string][];
  oggetti: { nome: string; testo: string }[];
  /** Quello che i giocatori sanno già di lui: la sezione «Per i giocatori». */
  storia: string;
  fonti: string[];
  /** Ira, punti stregoneria: il nome e quante caselle. */
  risorse?: [string, number][];
  /** La CD, gli slot e gli incantesimi pronti, per livello. */
  magia: { cd: string; slot: [string, number][]; pronti: [string, string[]][] } | null;
};

/** I valori che si aggiungono a un tiro si leggono col segno. */
const SI_SOMMANO = ["iniziativa", "bc"];
/** Stanno in una parte tutta loro. */
const DELLA_MAGIA = ["slot", "slot_usati", "preparati", "risorse", "risorse_usate"];
const niente = () => null;
function valore(c: Campo, v: unknown): string {
  if (c.tipo === "coppie")
    return Object.entries(oggetto(v))
      .map(([k, n]) => `${k} ${numero(n) === undefined ? testo(n) : conSegno(numero(n)!)}`)
      .join(", ");
  if (c.tipo === "si_no") return v === true ? "sì" : "";
  return Array.isArray(v) ? v.map(testo).filter(Boolean).join(", ") : testo(v);
}

/** I pezzi che servono sia al foglio da stampare sia alla pagina del giocatore. `schermo`: senza caselle vuote, che lì
 * non si riempiono a matita, e senza i punti ferita, che hanno il loro contatore. */
export function pezziScheda(f: Foglio, m: Modulo | null, schermo = false) {
  const campi = m?.campi.personaggio ?? [],
    righe = m ? righeGiocante(m.regole) : [],
    di = (k: string) => campi.find((c) => c.chiave === k);
  // La prima riga, se non sono numeri, dice chi è: sta sotto il nome.
  const chi = righe[0]?.some((x) => di(x.chiave)?.tipo === "testo") ? righe[0] : [],
    caselle = righe.slice(chi.length ? 1 : 0),
    dette = new Set(righe.flat().map((x) => x.chiave));
  const sotto = chi.flatMap((x) => {
    const c = di(x.chiave),
      v = c ? valore(c, f.numeri[x.chiave]) : "";
    return c && v ? [c.tipo === "numero" ? `${c.etichetta.toLowerCase()} ${v}` : v] : [];
  });
  const casella = (x: (typeof righe)[number][number]) => {
    const c = di(x.chiave);
    if (!c) return "";
    const n = x.mod ? modificatore(f.numeri[x.chiave]) : undefined;
    // I punti ferita di adesso si scrivono a matita: la casella resta vuota.
    const quanto = numero(f.numeri[x.chiave]),
      v =
        x.chiave === "pf"
          ? ""
          : SI_SOMMANO.includes(x.chiave) && quanto !== undefined
            ? conSegno(quanto)
            : valore(c, f.numeri[x.chiave]);
    if (schermo && (!v || (x.chiave === "pf_max" && quanto))) return "";
    return `<div class="${x.mod ? "mod" : ""}"><small>${esc(x.sigla || c.etichetta)}</small><b>${esc(n === undefined ? v : conSegno(n))}</b>${x.mod ? `<i>${esc(v)}</i>` : ""}</div>`;
  };
  const altri = campi.filter((c) => !dette.has(c.chiave) && !c.segreto && !DELLA_MAGIA.includes(c.chiave)),
    brevi = altri.flatMap((c) => {
      const v = c.tipo === "voci" ? "" : valore(c, f.numeri[c.chiave]);
      return v ? [`<p><b>${esc(c.etichetta)}</b> ${esc(v)}</p>`] : [];
    }),
    voci = altri.flatMap((c): [string, string][] => {
      const vv =
        c.tipo === "voci"
          ? lista(f.numeri[c.chiave])
              .map(oggetto)
              .filter((x) => testo(x.nome))
          : [];
      return vv.length
        ? [[c.etichetta, vv.map((x) => html(`**${testo(x.nome)}.** ${testo(x.testo)}`, niente)).join("")]]
        : [];
    });
  return {
    sotto: sotto.join(", "),
    caselle: caselle.map((r) => `<div class="caselle">${r.map(casella).join("")}</div>`).join(""),
    brevi: brevi.join(""),
    voci,
  };
}

export function paginaScheda(f: Foglio, m: Modulo | null): string {
  const { sotto, caselle, brevi, voci } = pezziScheda(f, m);
  const oggetti = f.oggetti.length
    ? `<h2>Equipaggiamento</h2>${f.oggetti.map((x) => html(`**${x.nome}${x.testo ? ".**" : "**"} ${x.testo}`, niente)).join("")}`
    : "";
  const risorse = f.risorse?.length
    ? `<h2>Risorse</h2><p class="slot">${f.risorse.map(([n, q]) => `<span>${esc(n)} ${"<i></i>".repeat(q)}</span>`).join("")}</p>`
    : "";
  const m2 = f.magia,
    magia = m2
      ? `<h2>Incantesimi</h2>${m2.cd ? `<p>${esc(m2.cd)}</p>` : ""}${m2.slot.length ? `<p class="slot">${m2.slot.map(([l, n]) => `<span>${esc(l)} ${"<i></i>".repeat(n)}</span>`).join("")}</p>` : ""}${m2.pronti.map(([l, nn]) => `<p><b>${esc(l)}</b> ${esc(nn.join(", "))}</p>`).join("")}`
      : "";
  return `<!DOCTYPE html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(f.nome)}</title>
<style>@page{size:A4;margin:12mm}*{box-sizing:border-box}body{margin:0;color:#1d1a16;background:#fff;font:9.6pt/1.38 Georgia,"Iowan Old Style",serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}main{display:flex;flex-direction:column}header{display:flex;gap:6mm;align-items:flex-end;margin-bottom:4mm;padding-bottom:3mm;border-bottom:.5mm solid #8c2f1b}header img{width:26mm;height:26mm;object-fit:cover;border-radius:2mm}header div{flex:1}h1{margin:0;font-size:22pt;line-height:1.1}header p{margin:1mm 0 0}header .dove{color:#77716a;font-size:8.5pt}.caselle{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:2.5mm;margin-bottom:3mm}.caselle div{display:grid;justify-items:center;align-content:space-between;min-height:15mm;padding:1.2mm;border:.25mm solid #8a8172;border-radius:1.5mm;text-align:center}.caselle small{color:#6b655c;font:6.6pt/1.2 system-ui;text-transform:uppercase;letter-spacing:.03em}.caselle b{font-size:14pt;line-height:1.15;font-variant-numeric:tabular-nums}.caselle i{color:#6b655c;font-size:8pt}.testo{columns:2;column-gap:8mm}h2{margin:3mm 0 1mm;color:#8c2f1b;font-size:11.5pt;line-height:1.15;break-after:avoid}.testo>h2:first-child{margin-top:0}.slot span{display:inline-block;margin-right:4mm}.slot i{display:inline-block;width:3.2mm;height:3.2mm;margin-left:.8mm;border:.3mm solid #6b655c;border-radius:50%;vertical-align:-.4mm}p{margin:0 0 1.2mm;orphans:2;widows:2}.appunti{flex:1;min-height:45mm;background:repeating-linear-gradient(transparent 0 calc(8mm - .3mm),#c9c1b2 calc(8mm - .3mm) 8mm)}footer{margin-top:3mm;color:#77716a;font:5.5pt/1.3 system-ui}button{position:fixed;right:1rem;top:1rem;font:1rem system-ui;padding:.5rem 1rem}@media screen{body{padding:1rem;background:#77736c}main{max-width:210mm;margin:auto;padding:12mm;background:#fff}}@media screen and (max-width:700px){main{padding:1rem}.testo{columns:1}.caselle{grid-auto-flow:row;grid-template-columns:repeat(3,1fr)}}@media print{main{min-height:272mm}button{display:none}}</style></head>
<body><button onclick="print()">Stampa</button><main><header>${f.immagine ? `<img src="${esc(f.immagine)}" alt="">` : ""}<div><h1>${esc(f.nome)}</h1>${sotto ? `<p>${esc(sotto)}</p>` : ""}${f.frase ? `<p><i>${esc(f.frase)}</i></p>` : ""}</div>${f.dove ? `<p class="dove">${esc(f.dove)}</p>` : ""}</header>${caselle}<div class="testo">${brevi}${risorse}${magia}${voci.map(([k, h]) => `<h2>${esc(k)}</h2>${h}`).join("")}${f.carattere.length ? `<h2>Carattere</h2>${f.carattere.map(([k, v]) => `<p><b>${esc(k)}.</b> ${esc(v)}</p>`).join("")}` : ""}${oggetti}${f.storia ? `<h2>Storia</h2>${html(f.storia, niente)}` : ""}</div><h2>Appunti</h2><div class="appunti"></div>${f.fonti.length ? `<footer>${f.fonti.map(esc).join(" ")}</footer>` : ""}</main></body></html>`;
}
