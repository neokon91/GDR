// LA PAGINA DI UN GIOCATORE: la sua scheda da tenere sul telefono, quello che sa solo lui, e sotto il sito di tutti. È un file
// solo. I segni che fa (punti ferita, slot, risorse) restano nel suo telefono: nel vault non torna niente.
import type { Modulo } from "./modello";
import { pezziScheda, type Foglio } from "./scheda-stampa";
import { esc, html } from "./sito";
import { numero } from "./valori";

export type Conta = { nome: string; quante: number; usate: number; breve: number };
export type Personale = {
  foglio: Foglio;
  slot: Conta[];
  risorse: Conta[];
  incantesimi: { livello: string; voci: { nome: string; riga: string; testo: string }[] }[];
  /** Quello che i compagni non leggono: da che nota viene, e il testo. */
  soloLui: { titolo: string; testo: string }[];
  /** Le sessioni in cui è cresciuto, dalla più recente. */
  percorso: { sessione: string; cambi: string[] }[];
};

const STILE = `.io{margin-bottom:2rem}.io .chi{display:flex;gap:1rem;align-items:center}.io .chi img{width:6rem;height:6rem;object-fit:cover;object-position:top;border-radius:8px}.io .chi h1{margin:0}.io .chi p{margin:.2rem 0 0;color:var(--m)}.io .caselle{display:grid;grid-template-columns:repeat(auto-fit,minmax(5.6rem,1fr));gap:.5rem;margin:.8rem 0}.io .caselle div{display:grid;justify-items:center;align-content:space-between;min-height:4rem;padding:.35rem;border:1px solid var(--b);border-radius:8px;text-align:center}.io .caselle small{color:var(--m);font:.68rem/1.2 system-ui}.io .caselle b{font-size:1.35rem;line-height:1.2;font-variant-numeric:tabular-nums}.io .caselle i{color:var(--m);font-size:.85rem}.io details{border-top:1px solid var(--b);padding:.2rem 0}.io summary{padding:.55rem 0;font-weight:bold;cursor:pointer}.io summary small{color:var(--m);font-weight:normal}.io details details{margin-left:1rem}.io .solo{margin:1.2rem 0;padding:.2rem 1.1rem;border:1px solid var(--a);border-radius:8px}.io .solo h2{margin-top:.7rem;font-size:1.3rem;color:var(--a)}.conta{display:flex;flex-wrap:wrap;gap:.35rem;align-items:center;margin:.55rem 0}.conta>span{flex:0 0 9rem}.conta button,.riposi button{min-width:2.3rem;height:2.3rem;font:inherit;color:inherit;background:transparent;border:1px solid var(--m);border-radius:8px;cursor:pointer}.conta button.p{min-width:0;width:1.9rem;height:1.9rem;border-radius:50%;border-width:2px}.conta button.p.s{background:var(--a);border-color:var(--a)}.conta output{min-width:4.2rem;text-align:center;font-size:1.2rem;font-variant-numeric:tabular-nums}.riposi{display:flex;flex-wrap:wrap;gap:.5rem;margin:.8rem 0}.riposi button{padding:0 .9rem}.fonti{color:var(--m);font:.7rem/1.4 system-ui}.js .nota .io{display:none}`;

// Lo stato è quanto si è speso. La chiave cambia quando cambiano i massimi: dopo un livello si riparte da quelli nuovi.
const SCRIPT = `{const d=document,b=d.querySelector(".io"),cc=[...b.querySelectorAll(".conta")];const K="gdr "+b.dataset.k;let s={};try{s=JSON.parse(localStorage.getItem(K))||{}}catch{}const di=c=>{const v=s[c.dataset.n];return Math.max(0,Math.min(+c.dataset.q,v===undefined?+c.dataset.u:v))};const mostra=()=>cc.forEach(c=>{const u=di(c),q=+c.dataset.q;c.querySelectorAll(".p").forEach((x,i)=>{const libera=i<q-u;x.classList.toggle("s",libera);x.setAttribute("aria-pressed",libera)});const o=c.querySelector("output");if(o)o.textContent=(q-u)+" / "+q});const metti=(c,u)=>{s[c.dataset.n]=Math.max(0,Math.min(+c.dataset.q,u))};const fatto=()=>{try{localStorage.setItem(K,JSON.stringify(s))}catch{}mostra()};cc.forEach(c=>{c.querySelectorAll(".p").forEach((x,i)=>x.onclick=()=>{metti(c,di(c)+(x.classList.contains("s")?1:-1));fatto()});c.querySelectorAll("[data-d]").forEach(x=>x.onclick=()=>{metti(c,di(c)-+x.dataset.d);fatto()})});b.querySelectorAll("[data-r]").forEach(x=>x.onclick=()=>{cc.forEach(c=>metti(c,x.dataset.r==="lungo"?0:di(c)-+c.dataset.b));fatto()});mostra()}`;

const niente = () => null;
const conta = (c: Conta): string => {
  const dati = `data-n="${esc(c.nome)}" data-q="${c.quante}" data-u="${c.usate}" data-b="${c.breve}"`;
  // Oltre otto, i pallini non si contano a occhio.
  return `<div class="conta" ${dati}><span>${esc(c.nome)}</span>${
    c.quante > 8
      ? `<button data-d="-1" aria-label="${esc(c.nome)}: meno 1">−</button><output></output><button data-d="1" aria-label="${esc(c.nome)}: più 1">+</button>`
      : Array.from({ length: c.quante }, () => `<button class="p" aria-label="${esc(c.nome)}"></button>`).join("")
  }</div>`;
};
const piega = (titolo: string, dentro: string, aperto = false): string =>
  dentro ? `<details${aperto ? " open" : ""}><summary>${titolo}</summary>${dentro}</details>` : "";

/** Quello che va davanti al sito. `trova` fa dei nomi pubblicati un link alla loro pagina. */
export function personale(x: Personale, m: Modulo | null, trova: (link: string) => string | null) {
  const f = x.foglio,
    { sotto, caselle, brevi, voci } = pezziScheda(f, m, true),
    max = numero(f.numeri.pf_max) ?? 0,
    pf = max ? [{ nome: "Punti ferita", quante: max, usate: max - (numero(f.numeri.pf) ?? max), breve: 0 }] : [],
    conti = [...pf, ...x.slot, ...x.risorse];
  const alTavolo = conti.length
    ? `<h2>Al tavolo</h2>${conti.map(conta).join("")}<div class="riposi">${conti.some((c) => c.breve) ? '<button data-r="breve">Riposo breve</button>' : ""}<button data-r="lungo">Riposo lungo</button></div>`
    : "";
  const incantesimi = x.incantesimi
    .map(
      (g) =>
        `<h3>${esc(g.livello)}</h3>${g.voci
          .map((v) =>
            v.testo
              ? piega(`${esc(v.nome)} <small>${esc(v.riga)}</small>`, html(v.testo, niente))
              : `<p>${esc(v.nome)}</p>`,
          )
          .join("")}`,
    )
    .join("");
  const corpo = `<section class="io" data-k="${esc([f.dove, f.nome, ...conti.map((c) => c.quante)].join("|"))}"><div class="chi">${f.immagine ? `<img src="${esc(f.immagine)}" alt="">` : ""}<div><h1>${esc(f.nome)}</h1>${sotto ? `<p>${esc(sotto)}</p>` : ""}${f.frase ? `<p><i>${esc(f.frase)}</i></p>` : ""}</div></div>${
    x.soloLui.length
      ? `<div class="solo"><h2>Solo per te</h2>${x.soloLui.map((s) => `<h3>${esc(s.titolo)}</h3>${html(s.testo, trova)}`).join("")}</div>`
      : ""
  }${caselle}${alTavolo}${piega("Abilità e competenze", brevi)}${piega(`Incantesimi${f.magia?.cd ? ` <small>${esc(f.magia.cd)}</small>` : ""}`, incantesimi)}${voci
    .map(([k, h]) => piega(esc(k), h))
    .join("")}${piega(
    "Equipaggiamento",
    f.oggetti.map((o) => html(`**${o.nome}${o.testo ? ".**" : "**"} ${o.testo}`, niente)).join(""),
  )}${piega("Carattere", f.carattere.map(([k, v]) => `<p><b>${esc(k)}.</b> ${esc(v)}</p>`).join(""))}${piega("Percorso", x.percorso.map((t) => `<h3>${esc(t.sessione)}</h3><ul>${t.cambi.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>`).join(""))}${piega("Storia", f.storia ? html(f.storia, trova) : "")}${
    f.fonti.length ? `<p class="fonti">${f.fonti.map(esc).join(" ")}</p>` : ""
  }</section>`;
  return { titolo: f.nome, html: corpo, stile: STILE, script: SCRIPT };
}
