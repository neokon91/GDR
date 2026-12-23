// IMPORTA le note del vault GDR precedente (`categoria:`). Puro: decide, non scrive.
// Niente si perde: ciò che non ha un posto resta in `vecchio_gdr`, e i legami senza un equivalente
// diventano citazioni nel testo, così la nota nuova propone come collegarli.
import { stringify } from "yaml";
import { destinazione, nomeFile, type Modello } from "./modello";
import { lista, numero, testo, type Dati } from "./motore";

export type Vecchia = { path: string; nome: string; fm: Dati; corpo: string };
export type Convertita = { da: string; a: string; testo: string };
export type Esito = { note: Convertita[]; saltate: { path: string; perche: string }[]; mondo: string; profondo: boolean };

type Regola = { tipo: string; genere?: string; sotto?: string };
const CATEGORIE: Record<string, Regola> = {
  luogo: { tipo: "luogo" }, bioma: { tipo: "luogo", genere: "natura" }, ecosistema: { tipo: "luogo", genere: "natura" }, piano: { tipo: "luogo", genere: "regione" }, rotta: { tipo: "luogo", genere: "regione" },
  personaggio: { tipo: "personaggio" }, creatura: { tipo: "personaggio" },
  fazione: { tipo: "fazione" }, regno: { tipo: "fazione", genere: "regno" }, culto: { tipo: "fazione", genere: "culto" }, esercito: { tipo: "fazione", genere: "esercito" },
  evento: { tipo: "evento" }, calamita: { tipo: "evento" }, mito: { tipo: "evento" }, profezia: { tipo: "evento" }, missione: { tipo: "evento" }, editto: { tipo: "evento" },
  oggetto: { tipo: "oggetto" }, risorsa: { tipo: "oggetto" }, incontro: { tipo: "scontro" }, indizio: { tipo: "indizio" }, tabella: { tipo: "tabella" },
  cultura: { tipo: "cultura" }, specie: { tipo: "popolo" }, divinita: { tipo: "divinita" }, entita_primordiale: { tipo: "divinita" }, epoca: { tipo: "epoca" },
};
const PROFONDI = new Set(["cultura", "popolo", "divinita", "epoca"]);
const GENERI: Record<string, Record<string, string>> = {
  luogo: { insediamento: "insediamento", struttura: "edificio", dungeon: "dungeon", rovina: "rovina", "landmark naturale": "natura", regione: "regione", continente: "regione" },
  fazione: { gilda: "gilda", ordine: "gilda", accademia: "gilda", casata: "famiglia", banda: "banda" },
};
/** Vecchio campo -> campo nuovo, per tipo. */
const CAMPI: Record<string, Record<string, string>> = {
  luogo: { gancio: "tensione", clima: "atmosfera" }, personaggio: { ruolo: "ruolo", voce: "modi", obiettivo: "vuole", movente: "vuole" }, fazione: { obiettivo: "obiettivo", racket: "mezzi" },
  evento: { quando: "quando", prossima_mossa: "mossa", conseguenza: "conseguenza" }, oggetto: { aspetto: "aspetto" }, indizio: { gancio: "dove" }, divinita: { simbolo: "simbolo" },
};
/** Vecchia relazione -> nuova. `-` davanti: la scrive l'altra nota. */
const LEGAMI: Record<string, Record<string, string>> = {
  "*": { luogo: "si_trova_in", dove: "si_trova_in", sede: "si_trova_in", schierato_in: "si_trova_in", luogo_sacro: "si_trova_in", alleati: "alleato_di", rivali: "nemico_di", nemici: "nemico_di", cultura: "appartiene_a", divinita: "venera" },
  luogo: { regione: "si_trova_in", controllata_da: "-controlla", figure: "-si_trova_in", confina_con: "vicino_a", rotta_con: "vicino_a" },
  personaggio: { fazione: "fa_parte_di", culti_guidati: "fa_parte_di", governa: "fa_parte_di", comanda: "fa_parte_di", possiede: "possiede" },
  fazione: { figure: "-fa_parte_di", fondatori: "-fa_parte_di", capi: "-fa_parte_di", dinastia: "-fa_parte_di", comandante: "-fa_parte_di", regno: "fa_parte_di", fazione: "fa_parte_di", capitale: "controlla", territori: "controlla" },
  evento: { luogo: "coinvolge", luoghi: "coinvolge", coinvolti: "coinvolge", fazioni: "coinvolge", regni: "coinvolge", figure: "coinvolge", riguarda: "coinvolge", png: "coinvolge", fazione: "coinvolge", epoca: "accade_in" },
  oggetto: { proprietario: "-possiede", controllata_da: "-possiede", prodotta_in: "si_trova_in" },
  indizio: { png: "porta_a" },
  scontro: { creature: "partecipa", alleati: "partecipa" },
};
/** I numeri della scheda 5.5e vanno nel modulo di gioco. */
const DND: Record<string, string> = { livello: "livello", ca: "ca", pf: "pf", pf_max: "pf_max", competenza: "bc", forza: "forza", destrezza: "destrezza", costituzione: "costituzione", intelligenza: "intelligenza", saggezza: "saggezza", carisma: "carisma" };
const SUPERFLUI = new Set(["id", "nome", "categoria", "tipo", "mondo", "stato", "tags", "cssclasses", "connessioni", "sessioni", "coord", "ritratto", "banner", "immagine", "mappa", "player_safe", "uso_al_tavolo", "clock", "clock_dim", "visibilita", "rivelazione", "canonico", "pubblico", "pressione"]);

/** La prosa scritta dall'utente: fra i segni `%%prosa%%`, senza i suggerimenti e i titoli rimasti vuoti. */
export function prosa(corpo: string): string {
  const m = /%%prosa%%\n?([\s\S]*?)%%\/prosa%%/.exec(corpo);
  const righe = (m?.[1] ?? "").split("\n").filter((r) => !/^>\s*\[!question\]-?\s*💡/.test(r)), out: string[] = [];
  // Un segreto ancora col solo suggerimento non è testo.
  const t = righe.join("\n").replace(/^>\s*\[!rivela[^\n]*\n(?:>\s*(?:💡[^\n]*)?\n?)+(?!>)/gm, "");
  const sezioni = t.split(/^(?=#{1,6}\s)/m);
  for (const s of sezioni) { const [prima = "", ...resto] = s.split("\n"); if (!/^#{1,6}\s/.test(prima) || resto.join("").trim()) out.push(s.trim()); }
  return out.filter(Boolean).join("\n\n");
}

export function importa(vecchie: Vecchia[], modello: Modello): Esito {
  const saltate: Esito["saltate"] = [], bozze = new Map<string, { v: Vecchia; tipo: string; props: Dati; testo: string[]; blocco: string }>(), perNome = new Map<string, string>();
  let mondo = "", profondo = false;
  for (const v of vecchie) {
    const cat = testo(v.fm.categoria), r = CATEGORIE[cat];
    if (cat === "mondo") { mondo ||= testo(v.fm.nome) || v.nome; }
    if (!r) { saltate.push({ path: v.path, perche: cat === "mondo" ? "il mondo ora è nelle impostazioni" : `«${cat || "senza categoria"}» non ha un posto nel nucleo` }); continue; }
    profondo ||= PROFONDI.has(r.tipo);
    bozze.set(v.path, { v, tipo: r.tipo, props: {}, testo: [], blocco: "" });
    perNome.set(v.nome.toLowerCase(), v.path);
  }
  const link = (x: unknown) => destinazione(x).split("/").pop()!;
  const metti = (props: Dati, rel: string, nome: string) => { const l = `[[${nome}]]`, ora = lista(props[rel]); if (!ora.includes(l)) props[rel] = [...ora, l]; };
  const extra: Convertita[] = [], relazioni = new Map(modello.relazioni.map((r) => [r.id, r]));
  const cartella = (tipo: string) => modello.tipi.find((t) => t.id === tipo)?.cartella ?? tipo;
  for (const b of bozze.values()) {
    const { v, tipo, props } = b, fm = v.fm, cat = CATEGORIE[testo(fm.categoria)]!, resto: Dati = {}, daRivedere = new Set<string>();
    const genere = cat.genere ?? GENERI[tipo]?.[testo(fm.tipo).toLowerCase()];
    if (genere) props.genere = genere; else if (testo(fm.tipo)) resto.tipo = fm.tipo;
    if (tipo === "personaggio" && testo(fm.tipo).toLowerCase() === "pg") props.giocante = true;
    const img = testo(fm.ritratto) || testo(fm.immagine) || testo(fm.banner); if (img) props.immagine = img;
    if (testo(fm.mappa)) props.mappa = testo(fm.mappa);
    for (const [k, val] of Object.entries(fm)) {
      if (SUPERFLUI.has(k) && k !== "connessioni") continue;
      const valori = lista(val).filter((x) => testo(x)), sonoLink = valori.length > 0 && valori.every((x) => /^\[\[.+\]\]$/.test(testo(x)));
      if (!sonoLink) {
        const c = CAMPI[tipo]?.[k];
        if (c && !testo(props[c]) && testo(val)) props[c] = testo(val); else if (val !== null && val !== "" && !(Array.isArray(val) && !val.length)) resto[k] = val;
        continue;
      }
      const reg = LEGAMI[tipo]?.[k] ?? LEGAMI["*"]![k], inversa = reg?.startsWith("-") ?? false, rel = reg ? relazioni.get(reg.replace("-", "")) : undefined;
      for (const x of valori) {
        const nome = link(x), altra = bozze.get(perNome.get(nome.toLowerCase()) ?? ""), [da, a] = inversa ? [altra?.tipo, tipo] : [tipo, altra?.tipo];
        const valida = rel && (!da || rel.da.includes(da)) && (!a || rel.a.includes(a)) && (!inversa || altra);
        if (!valida) daRivedere.add(nome); else if (inversa) metti(altra!.props, rel.id, v.nome); else metti(props, rel.id, nome);
      }
    }
    if (tipo === "personaggio" && numero(fm.forza) !== undefined) {
      const g: Dati = {};
      for (const [k, c] of Object.entries(DND)) if (numero(fm[k]) !== undefined) { g[c] = numero(fm[k]); delete resto[k]; }
      props.gioco = { dnd55: g };
    }
    if (Object.keys(resto).length) props.vecchio_gdr = resto;
    const p = prosa(v.corpo);
    if (p) b.testo.push(p);
    if (testo(fm.uso_al_tavolo)) b.testo.push(`## Al tavolo\n\n${testo(fm.uso_al_tavolo)}`);
    if (daRivedere.size) b.testo.push(`Da ricollegare: ${[...daRivedere].map((n) => `[[${n}]]`).join(", ")}.`);
    if (testo(fm.player_safe)) b.testo.push(`## Per i giocatori\n\n${testo(fm.player_safe)}`);
    const totali = numero(fm.clock_dim);
    if (totali) {
      const passi = { passi: numero(fm.clock) ?? 0, passi_totali: totali };
      if (tipo === "evento") Object.assign(props, passi);
      else {
        // Nel nucleo una minaccia è un evento: il Fronte di una fazione o di un luogo diventa il suo.
        const nome = nomeFile(`La mossa di ${v.nome}`), fmE: Dati = { tipo: "evento" };
        if (testo(fm.prossima_mossa)) fmE.mossa = testo(fm.prossima_mossa);
        if (testo(fm.conseguenza)) fmE.conseguenza = testo(fm.conseguenza);
        extra.push({ da: "", a: `${cartella("evento")}/${nome}.md`, testo: nota(fmE, { ...passi, coinvolge: [`[[${v.nome}]]`] }, "") });
        for (const k of ["prossima_mossa", "conseguenza"]) delete (props.vecchio_gdr as Dati | undefined)?.[k];
      }
    }
    if (tipo === "tabella") { b.blocco = testo(fm.voci) && `${testo(fm.voci)}\n`; delete (props.vecchio_gdr as Dati | undefined)?.voci; }
    if (tipo === "scontro") {
      const conta = new Map<string, number>(), quanti = new Map<string, number>(), lati: [string, boolean][] = [...lista(fm.creature).map((x): [string, boolean] => [link(x), false]), ...lista(fm.alleati).map((x): [string, boolean] => [link(x), true])].filter(([n]) => n);
      for (const [n] of lati) quanti.set(n, (quanti.get(n) ?? 0) + 1);
      if (lati.length) b.blocco = stringify({ combattenti: lati.map(([n, gruppo], i) => { const k = (conta.get(n) ?? 0) + 1; conta.set(n, k); return { id: `c${i + 1}`, nome: quanti.get(n)! > 1 ? `${n} ${k}` : n, nota: `[[${n}]]`, gruppo }; }) }, { lineWidth: 0 });
    }
    if (props.vecchio_gdr && !Object.keys(props.vecchio_gdr as Dati).length) delete props.vecchio_gdr;
  }
  const note = [...bozze.values()].map((b) => ({ da: b.v.path, a: `${cartella(b.tipo)}/${b.v.nome}.md`, testo: nota({ tipo: b.tipo }, b.props, b.testo.join("\n\n"), b.blocco) }));
  return { note: [...note, ...extra], saltate, mondo, profondo };
}

function nota(base: Dati, props: Dati, corpo: string, blocco = ""): string {
  const fm = stringify({ ...base, ...props }, { lineWidth: 0 });
  if (base.tipo === "scontro" || base.tipo === "tabella") return `---\n${fm}---\n\n\`\`\`gdr-${base.tipo}\n${blocco}\`\`\`\n\n${corpo}\n`;
  return `---\n${fm}---\n\n\`\`\`gdr-scheda\n\`\`\`\n\n${corpo}\n\n\`\`\`gdr-legami\n\`\`\`\n`;
}
