// Il catalogo SRD 5.2.1 in italiano: un file di contenuti A PARTE, che chi vuole aggiunge al vault.
// Fonte: contenuti/srd (CC-BY-4.0). Un dato che manca o che varia resta fuori: mai un numero inventato.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));
const SRD = "contenuti/srd";
const leggi = (dir, est) => readdirSync(join(SRD, dir), { recursive: true }).filter((f) => f.endsWith(est) && basename(f) !== "README.md").sort().map((f) => {
  const t = readFileSync(join(SRD, dir, f), "utf8"), m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(t);
  return m ? { ...parse(m[1]), corpo: m[2] } : est === ".yaml" ? parse(t) : null;
}).filter((x) => x?.id && x?.nome);

// Ogni voce per nome: i collegamenti e gli id dentro i testi diventano parole.
const nomi = new Map();
for (const est of [".yaml", ".md"]) for (const v of leggi(".", est)) { nomi.set(v.id, v.nome); nomi.set(v.id.split(".").slice(1).join("."), v.nome); nomi.set(v.id.split(".").pop(), v.nome); }
// Nella fonte qualche parola ha perso l'accento: queste non hanno un'altra lettura.
const SENZA = /(?<!\p{L})(puo|piu|gia|cosi|perche|poiche|finche|(?:veloc|capac|abil|divin|furtiv|oscur|opportun|quant|ent|modal|profond|invisibil|immun|vulnerabil|affin|rapid|penal|possibil|qual|prior|attiv|inferm|mostruos|probabil|personal|miscibil|ident|rar|disponibil|ripetibil|grav|mobil|integr|agil|pluriabil)ita|difficolta)(?!\p{L})/giu;
const accenti = (t) => t.replace(SENZA, (p) => p.slice(0, -1) + { a: "à", e: "é", i: "ì", o: "ò", u: "ù" }[p.at(-1)]);
const maiuscola = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const parole = (v) => String(v).replace(/^dnd\.[\w-]+\./, "").replace(/[_-]/g, " ").trim();
const prosa = (t) => String(t ?? "").replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, id, alias) => alias ?? (nomi.get(id) ?? nomi.get(id.split("/").pop()) ?? parole(id.split("/").pop())).toLowerCase())
  .replace(/^\w+:[ \t]*$/gm, "").replace(/ \|$/gm, (m, i, s) => (s.slice(s.lastIndexOf("\n", i) + 1).startsWith("|") ? m : "")).replace(/[ \t]{2,}/g, " ").replace(/([a-zà-ù])-\n?\s?pol/g, "$1pol").trim();
const metri = (n) => (typeof n === "number" ? `${String(n).replace(".", ",")} m` : parole(n));
const segno = (n) => (n >= 0 ? `+${n}` : `${n}`);
const elenco = (v) => (Array.isArray(v) ? v : [v]).map((x) => (typeof x !== "object" ? parole(x) : x.scelta ? `a scelta (${parole(x.scelta)})` : x.tipo && x.condizione ? `${parole(x.tipo)} (${x.condizione})` : `${x}`)).join(", ");

const CAR = [["forza", "FOR"], ["destrezza", "DES"], ["costituzione", "COS"], ["intelligenza", "INT"], ["saggezza", "SAG"], ["carisma", "CAR"]];
const FACCE = { minuscola: 4, piccola: 6, media: 8, grande: 10, enorme: 12, mastodontica: 20 };
const { abilita: ABILITA, pe_per_gs: PE } = parse(readFileSync("contenuti/tabelle.yaml", "utf8"));
const bonus = (gs) => (/^\d+$/.test(gs) ? 2 + Math.floor(Math.max(0, gs - 1) / 4) : /^1\/\d$/.test(gs) ? 2 : undefined);

function mostro(m) {
  const val = Object.fromEntries(CAR.map(([c]) => [c, m.caratteristiche[c].valore])), mod = Object.fromEntries(CAR.map(([c]) => [c, Math.floor((val[c] - 10) / 2)]));
  const gs = String(m.gs ?? ""), bc = bonus(gs), taglie = [m.taglia].flat(), facce = FACCE[taglie[0]], dv = Number.isInteger(m.dadi_vita) ? m.dadi_vita : undefined;
  const extra = dv && dv * mod.costituzione, pf = dv && facce ? Math.max(1, Math.floor((dv * (facce + 1)) / 2) + extra) : undefined, ca = m.ca?.variabile ? undefined : m.ca?.valore;
  const iniziativa = !m.iniziativa ? mod.destrezza : bc === undefined ? undefined : mod.destrezza + bc * (m.iniziativa === "maestria" ? 2 : 1);
  const vel = Object.entries(m.velocita).map(([k, v]) => (k === "camminata" ? metri(v) : `${parole(k)} ${metri(v)}`)).join(", ");
  const righe = [
    [["CA", ca], ["Iniziativa", iniziativa === undefined ? undefined : segno(iniziativa)], ["PF", pf && `${pf} (${dv}d${facce}${extra ? ` ${extra > 0 ? "+" : "-"} ${Math.abs(extra)}` : ""})`], ["Velocità", vel]].filter(([, v]) => v !== undefined).map(([k, v]) => `**${k}** ${v}`).join(" · "),
    `| ${CAR.map(([, s]) => s).join(" | ")} |\n|${CAR.map(() => ":-:").join("|")}|\n| ${CAR.map(([c]) => `${val[c]} (${segno(mod[c])})`).join(" | ")} |`,
  ];
  const dati = [
    ["Tiri salvezza", bc !== undefined && CAR.filter(([c]) => m.caratteristiche[c].competenza).map(([c, s]) => `${s} ${segno(mod[c] + bc)}`).join(", ")],
    ["Abilità", bc !== undefined && (m.abilita ?? []).flatMap((x) => Object.entries(x)).map(([a, g]) => { const d = ABILITA[a.replace(/-/g, "_")]; return `${d.label} ${segno(mod[d.caratteristica] + bc * (g === "maestria" ? 2 : 1))}`; }).join(", ")],
    ["Vulnerabilità", m.vulnerabilita && elenco(m.vulnerabilita)], ["Resistenze", m.resistenze && elenco(m.resistenze)],
    ["Immunità", [m.immunita_danni && elenco(m.immunita_danni), m.immunita_condizioni && elenco(m.immunita_condizioni)].filter(Boolean).join("; ")],
    ["Sensi", [...Object.entries(m.sensi ?? {}).map(([k, v]) => `${parole(k)} ${metri(v)}`), m.percezione_passiva !== undefined && `percezione passiva ${m.percezione_passiva}`].filter(Boolean).join(", ")],
    ["Lingue", (m.lingue ?? []).map((l) => (typeof l === "string" ? parole(l) : Object.entries(l).map(([k, v]) => `${k} ${metri(v)}`).join(", "))).join(", ")],
    ["GS", bc !== undefined && `${gs} (PE ${String(PE[gs]).replace(/\B(?=(\d{3})+$)/g, ".")}; BC ${segno(bc)})`],
  ].filter(([, v]) => v);
  righe.push(dati.map(([k, v]) => `**${k}** ${v}`).join("\n"));
  for (const [k, titolo] of [["tratti", "Tratti"], ["azioni", "Azioni"], ["azioni_bonus", "Azioni bonus"], ["reazioni", "Reazioni"], ["azioni_leggendarie", "Azioni leggendarie"]])
    if (m[k]?.length) righe.push(`### ${titolo}`, ...m[k].map((a) => `**${a.nome}.** ${prosa(a.descrizione)}`));
  const gioco = { livello: bc === undefined ? undefined : `GS ${gs}`, ca, pf, pf_max: pf, bc, iniziativa, ...val };
  return { id: m.id, nome: m.nome, genere: "Mostri", tipo: "personaggio", riga: [parole(m.tipo), taglie.join(" o "), bc !== undefined && `GS ${gs}`].filter(Boolean).join(", "), gioco: Object.fromEntries(Object.entries(gioco).filter(([, v]) => v !== undefined)), testo: righe.join("\n\n") };
}
function incantesimo(s) {
  const riga = s.livello ? `${s.scuola}, livello ${s.livello}` : `trucchetto di ${s.scuola}`;
  const testa = [["Lancio", `${parole(s.tempo_lancio)}${s.innesco ? `, ${prosa(s.innesco)}` : ""}${s.rituale ? " o rituale" : ""}`], ["Gittata", metri(s.gittata)], ["Componenti", s.componenti.join(", ")], ["Durata", `${s.concentrazione ? "concentrazione, " : ""}${s.durata}`], ["Classi", elenco(s.classi)]];
  return { id: s.id, nome: s.nome, genere: "Incantesimi", riga, testo: [testa.map(([k, v]) => `**${k}** ${v}`).join("\n"), prosa(s.descrizione), s.scaling && prosa(s.scaling)].filter(Boolean).join("\n\n") };
}
const RARITA = { comune: "comune", "non-comune": "non comune", rara: "raro", "molto-rara": "molto raro", leggendaria: "leggendario" };
const magico = (o) => ({ id: o.id, nome: o.nome, genere: "Oggetti magici", tipo: "oggetto", riga: `${parole(o.categoria)}, ${RARITA[o.rarita] ?? parole(o.rarita ?? "")}${o.richiede_sintonia ? ", richiede sintonia" : ""}`, gioco: { ...(RARITA[o.rarita] ? { rarita: RARITA[o.rarita] } : {}), ...(o.richiede_sintonia ? { sintonia: true } : {}) }, testo: prosa(o.descrizione ?? o.corpo) });
const nome = (id) => nomi.get(id) ?? nomi.get(String(id).split(".").pop()) ?? parole(id);
const vedi = (r) => (r.vedi_anche?.length ? `**Vedi anche** ${r.vedi_anche.map(nome).join(", ")}` : "");
const nomiDi = (v) => (v ?? []).map((x) => x.nome).join(", ");
const regola = (genere) => (r) => ({ id: r.id, nome: r.nome, genere, riga: r.categoria && genere === "Regole" ? r.categoria : "", testo: [prosa(r.corpo || r.descrizione), nomiDi(r.tipi ?? r.tipo_danno), vedi(r)].filter(Boolean).join("\n\n") });

const righe = (coppie) => coppie.filter(([, v]) => v !== undefined && v !== "" && v !== false && v !== null).map(([k, v]) => `**${k}** ${v}`).join("\n");
const numero = (n) => String(n).replace(".", ",").replace(/\B(?=(\d{3})+$)/g, ".");
const costo = (c) => (c?.valore === undefined ? undefined : `${numero(c.valore)} ${{ oro: "mo", argento: "ma", rame: "mr" }[(c.valuta ?? c.unita).replace("moneta-", "")]}`);
const classeArmatura = (o) => { const e = o.attivita?.[0]?.effetti?.[0], f = e?.formula; return !e ? undefined : !f ? `+${e.valore?.piatto ?? e.valore}` : `${f.base}${f.caratteristiche ? ` + mod DES${f.max_modificatore ? ` (max ${f.max_modificatore})` : ""}` : ""}`; };
function equipaggiamento(o) {
  const genere = { "mischia-semplice": "arma semplice da mischia", "mischia-da-guerra": "arma da guerra da mischia", "distanza-semplice": "arma semplice a distanza", "distanza-da-guerra": "arma da guerra a distanza" }[o.categoria] ?? parole(o.tipo ?? o.categoria ?? "cavalcatura");
  const proprieta = [...(o.proprieta ?? []).map((p) => (typeof p === "string" ? parole(p) : Object.entries(p).map(([k, v]) => `${parole(k)} ${typeof v === "object" ? Object.values(v).join("") : v}`).join(", ")))].join(", ");
  const dati = righe([
    ["Danno", o.danno && `${/^\d/.test(o.danno.dado) ? "" : "1"}${o.danno.dado} ${parole(o.danno.tipo_danno)}`], ["CA", o.categoria === "armature" ? classeArmatura(o) : o.classe_armatura],
    ["Proprietà", proprieta], ["Padronanza", o.padronanza && parole(o.padronanza)], ["Gittata", o.gittata && `${numero(o.gittata.normale)}/${numero(o.gittata.lunga)} m`],
    ["Forza richiesta", o.requisito_forza], ["Furtività", o.svantaggio_furtivita && "svantaggio"], ["Caratteristica", o.caratteristica && parole(o.caratteristica)],
    ["Usi", o.utilizzo?.map((u) => `${u.azione} (CD ${u.cd})`).join("; ")], ["Crea", o.creazione?.map(nome).join(", ")], ["Varianti", o.varianti],
    ["Velocità di viaggio", o.velocita?.viaggio && `${numero(o.velocita.viaggio)} km/h`], ["Equipaggio", o.equipaggio], ["Passeggeri", o.passeggeri], ["Carico", o.carico === "-" ? undefined : o.carico],
    ["Capacità di trasporto", o.capacita_trasporto?.valore && `${numero(o.capacita_trasporto.valore)} kg`], ["Peso", o.peso?.valore && `${numero(o.peso.valore)} kg`], ["Costo", costo(o.costo)],
  ]);
  return { id: o.id, nome: o.nome, genere: "Equipaggiamento", tipo: "oggetto", riga: [genere, costo(o.costo)].filter(Boolean).join(", "), testo: [dati, prosa(o.descrizione)].filter(Boolean).join("\n\n") };
}

const scelte = (c) => c && `${c.quantita} a scelta${c.scelte.includes("tutte") ? "" : ` fra ${c.scelte.map(nome).join(", ")}`}`;
const competenze = (v) => v?.map((x) => (typeof x === "string" ? parole(x) : `${parole(x.categoria)} (${x.proprieta.map(parole).join(" o ")})`)).join(", ");
const dotazione = (e) => e?.map((s) => `(${s.nome}) ${s.oggetti.map((o) => (o.scelta ? "a scelta" : o.articolo === "dnd.valuta.moneta-oro" ? `${o.quantita} mo` : `${o.quantita ? `${o.quantita} ` : ""}${nome(o.articolo).toLowerCase()}`)).join(", ")}`).join("; ");
const privilegi = (ps, livello = (p) => p.livello ?? p.Livello) => [...ps].map((p) => [livello(p), p]).sort((a, b) => (a[0] ?? 0) - (b[0] ?? 0)).map(([l, p]) => `**${l ? `${l}º livello: ` : ""}${p.nome}.** ${prosa(p.descrizione)}`);
function classe(c) {
  const dove = {}; for (const l of c.tabella_progressione.benefici) for (const p of l.privilegi ?? []) dove[p] ??= l.livello;
  const dati = righe([["Caratteristica primaria", c.caratteristica_primaria.map(parole).join(", ")], ["Dado vita", `1d${c.dado_vita}`], ["Tiri salvezza", c.tiri_salvezza.map(parole).join(", ")], ["Abilità", scelte(c.competenze_abilita)], ["Armi", competenze(c.competenze_armi)], ["Armature", competenze(c.competenze_armature)], ["Strumenti", scelte(c.competenze_strumenti)]]);
  const altre = [["Metamagia", c.opzioni_metamagia], ["Suppliche occulte", c.suppliche_occulte]].flatMap(([t, v]) => (v ? [`### ${t}`, ...v.map((o) => `**${o.nome}${o.costo_punti_stregoneria ? ` (${o.costo_punti_stregoneria} PS)` : ""}.** ${prosa(o.descrizione)}`)] : []));
  return { id: c.id, nome: c.nome, genere: "Classi", riga: `d${c.dado_vita}`, testo: [dati, prosa(c.descrizione), "### Privilegi", ...privilegi(c.privilegi, (p) => dove[p.id] ?? p.livello ?? p.Livello), ...altre].join("\n\n") };
}
const sottoclasse = (s) => ({ id: s.id, nome: s.nome, genere: "Classi", riga: `sottoclasse, ${nome(s.classe)}`, testo: [s.citazione && `*${s.citazione}*`, prosa(s.descrizione), ...privilegi(s.privilegi), s.incantesimi && `### Incantesimi\n\n${s.incantesimi.map((l) => `**${l.livello}º livello** ${l.incantesimi_preparati.map(nome).join(", ")}`).join("\n")}`].filter(Boolean).join("\n\n") });
const varianti = (s) => [s.antenati_draconici?.map((a) => `**${a.nome}** ${parole(a.tipo_danno)}`), [...(s.lignaggi_elfici ?? []), ...(s.retaggi_immondi ?? [])].map((l) => `**${l.nome}** ${[1, 3, 5].map((n) => l[`livello${n}`] && `${n}º: ${/^dnd\./.test(l[`livello${n}`]) ? nome(l[`livello${n}`]).toLowerCase() : l[`livello${n}`]}`).filter(Boolean).join("; ")}`)].flatMap((x) => x ?? []).join("\n");
const specie = (s) => ({ id: s.id, nome: s.nome, genere: "Origini", riga: "specie", testo: [righe([["Tipo", parole(s.tipo)], ["Taglia", [s.taglia].flat().map(parole).join(" o ")], ["Velocità", metri(s.velocita.camminata)], ["Tratti", s.tratti_sintesi?.replace(/([a-z])-([a-z])/g, "$1 $2")]]), ...(s.tratti ? privilegi(s.tratti) : []), varianti(s)].filter(Boolean).join("\n\n") });
const background = (b) => ({ id: b.id, nome: b.nome, genere: "Origini", riga: "background", testo: righe([["Caratteristiche", b.punteggi_caratteristica.map(parole).join(", ")], ["Talento", nome(b.talento_origine)], ["Abilità", b.competenze.abilita.map(parole).join(", ")], ["Strumenti", b.competenze.strumenti.map(nome).join(", ")], ["Equipaggiamento alternativo", dotazione(b.equipaggiamento_alternativo.scelte)]]) });
const talento = (t) => ({ id: t.id, nome: t.nome, genere: "Talenti", riga: parole(t.categoria), testo: [righe([["Prerequisito", t.prerequisito], ["Ripetibile", t.ripetibile && "sì"]]), prosa(t.corpo || t.descrizione)].filter(Boolean).join("\n\n") });
const lingue = (l) => ({ id: l.id, nome: l.nome, genere: "Regole", riga: "Lingue", testo: righe([["Standard", nomiDi(l.lingue_standard)], ["Rare", nomiDi(l.lingue_rare)]]) });
const tutti = (dir) => [...leggi(dir, ".yaml"), ...leggi(dir, ".md")];

const voci = [...tutti("mostro").map(mostro), ...tutti("spells").map(incantesimo), ...tutti("magic_items").map(magico), ...tutti("equipaggiamento").map(equipaggiamento),
  ...tutti("glossario/condizioni").filter((c) => !c.concessa_da).map(regola("Condizioni")), ...[...tutti("glossario").filter((g) => !g.id.startsWith("dnd.condizione.")), ...tutti("regole")].map(regola("Regole")), ...tutti("lingue").map(lingue),
  ...tutti("classi").map(classe), ...tutti("subclasses").map(sottoclasse), ...tutti("specie").map(specie), ...tutti("background").map(background), ...tutti("talenti").map(talento)].filter((v) => v.testo).map((v) => ({ ...v, nome: accenti(v.nome), riga: accenti(v.riga), testo: accenti(v.testo).replace(/\n{3,}/g, "\n\n") }));
for (const v of voci) if (/undefined|\bnull\b|NaN|\[object|\[\[|dnd\.\w/.test(v.riga + v.testo)) throw new Error(`${v.id}: ${/.{0,40}(undefined|\bnull\b|NaN|\[object|\[\[|dnd\.\w).{0,40}/.exec(v.riga + v.testo)[0]}`);
if (new Set(voci.map((v) => v.id)).size !== voci.length) throw new Error("id ripetuti");

mkdirSync("dist/contenuti", { recursive: true });
const file = "dist/contenuti/SRD 5.2.1 italiano.json";
writeFileSync(file, JSON.stringify({
  formato: "gdr-contenuti", versione: 1, id: "srd-521-it", nome: "SRD 5.2.1 in italiano", gioco: "dnd55", licenza: "CC-BY-4.0",
  attribuzione: "Quest'opera include materiale tratto dal System Reference Document 5.2.1 (\"SRD 5.2.1\") di Wizards of the Coast LLC, disponibile all'indirizzo https://www.dndbeyond.com/srd. Il SRD 5.2.1 è concesso in licenza ai sensi della licenza di attribuzione 4.0 Internazionale di Creative Commons, disponibile all'indirizzo https://creativecommons.org/licenses/by/4.0/legalcode. Traduzione italiana: massimobarbieri/DND-SRD-IT.",
  voci,
}));
const conta = {}; for (const v of voci) conta[v.genere] = (conta[v.genere] ?? 0) + 1;
console.log("Contenuti:", conta, `${Math.round(readFileSync(file).length / 1024)} KB`);
