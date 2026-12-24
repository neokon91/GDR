// IMPORTA le note del vault GDR precedente (`categoria:`). Puro: decide, non scrive.
// Niente si perde: ciò che non ha un posto resta in `vecchio_gdr`, e i legami senza un equivalente
// diventano citazioni nel testo, così la nota nuova propone come collegarli.
import { stringify } from "yaml";
import { CAMPI, CATEGORIE, DND, GENERI, LEGAMI, PROFONDI, SUPERFLUI, VALORI } from "./importa-regole";
import { allaNascita, destinazione, leggibile, nomeFile, type Modello } from "./modello";
import { lista, numero, pieno, testo, type Dati } from "./valori";

export type Vecchia = { path: string; nome: string; fm: Dati; corpo: string };
export type Convertita = { da: string; a: string; testo: string };
export type Esito = {
  note: Convertita[];
  saltate: { path: string; perche: string }[];
  mondo: string;
  profondo: boolean;
};

/** La prosa scritta dall'utente: fra i segni `%%prosa%%`, senza i suggerimenti e i titoli rimasti vuoti. */
function prosa(corpo: string): string {
  const m = /%%prosa%%\n?([\s\S]*?)%%\/prosa%%/.exec(corpo);
  const righe = (m?.[1] ?? "").split("\n").filter((r) => !/^>\s*\[!question\]-?\s*💡/.test(r)),
    out: string[] = [];
  // Un segreto ancora col solo suggerimento non è testo.
  const t = righe.join("\n").replace(/^>\s*\[!rivela[^\n]*\n(?:>\s*(?:💡[^\n]*)?\n?)+(?!>)/gm, "");
  const sezioni = t.split(/^(?=#{1,6}\s)/m);
  for (const s of sezioni) {
    const [prima = "", ...resto] = s.split("\n");
    if (!/^#{1,6}\s/.test(prima) || resto.join("").trim()) out.push(s.trim());
  }
  return out.filter(Boolean).join("\n\n");
}

/** Una nota mentre la si converte. */
type Bozza = {
  vecchia: Vecchia;
  tipo: string;
  props: Dati;
  /** Campi senza un posto: finiscono in `vecchio_gdr`. */
  resto: Dati;
  /** Nomi collegati in un modo che qui non esiste. */
  daRivedere: Set<string>;
  testo: string[];
  blocco: string;
};
const nomeLink = (x: unknown) => destinazione(x).split("/").pop()!;
const eLink = (x: unknown) => /^\[\[.+\]\]$/.test(testo(x));

export function importa(vecchie: Vecchia[], modello: Modello, gia = ""): Esito {
  const { bozze, saltate, mondo } = smista(vecchie, gia);
  const cartella = (tipo: string) => modello.tipi.find((t) => t.id === tipo)?.cartella ?? tipo;
  const nascita = (id: string) => {
    const t = modello.tipi.find((x) => x.id === id);
    return t ? allaNascita(t, mondo) : {};
  };
  const extra: Convertita[] = [];
  for (const b of bozze) {
    identita(b);
    campiELegami(b, bozze, modello);
    if (b.tipo === "personaggio" || b.tipo === "creatura") numeriDiGioco(b);
    testi(b);
    const mossa = minaccia(b);
    if (mossa) extra.push({ da: "", a: `${cartella("evento")}/${mossa.nome}.md`, testo: mossa.testo });
    if (b.tipo === "tabella") tabella(b);
    if (b.tipo === "scontro") b.blocco = schieramento(b.vecchia.fm);
    if (Object.keys(b.resto).length) b.props.vecchio_gdr = b.resto;
  }
  const note = bozze.map((b) => ({
    da: b.vecchia.path,
    a: `${cartella(b.tipo)}/${b.vecchia.nome}.md`,
    testo: nota({ tipo: b.tipo, ...nascita(b.tipo) }, b.props, b.testo.join("\n\n"), b.blocco),
  }));
  return { note: [...note, ...extra], saltate, mondo, profondo: bozze.some((b) => PROFONDI.has(b.tipo)) };
}

/** Che cosa diventa ogni nota, e che cosa resta dov'è. */
function smista(vecchie: Vecchia[], gia: string) {
  const saltate: Esito["saltate"] = [];
  const bozze: Bozza[] = [];
  let mondo = gia;
  for (const v of vecchie) {
    const categoria = testo(v.fm.categoria);
    const regola = CATEGORIE[categoria];
    if (categoria === "mondo") {
      // Un vault, un mondo: il primo.
      if (mondo) {
        saltate.push({ path: v.path, perche: `in un vault sta un mondo solo, e c'è già «${mondo}»` });
        continue;
      }
      mondo = testo(v.fm.nome) || v.nome;
    }
    if (regola) {
      const vuota = { props: {}, resto: {}, daRivedere: new Set<string>(), testo: [], blocco: "" };
      bozze.push({ vecchia: v, tipo: regola.tipo, ...vuota });
    } else saltate.push({ path: v.path, perche: `«${categoria || "senza categoria"}» non ha un posto nel nucleo` });
  }
  return { bozze, saltate, mondo };
}

/** Genere, immagine e mappa. */
function identita({ vecchia: { fm }, tipo, props, resto }: Bozza) {
  const vecchioTipo = testo(fm.tipo).toLowerCase();
  const genere = CATEGORIE[testo(fm.categoria)]!.genere ?? GENERI[tipo]?.[vecchioTipo];
  if (genere) props.genere = genere;
  else if (vecchioTipo && vecchioTipo !== tipo) resto.tipo = fm.tipo;
  if (tipo === "personaggio" && vecchioTipo === "pg") props.genere = "giocante";
  const immagine = testo(fm.ritratto) || testo(fm.immagine) || testo(fm.banner);
  if (immagine) props.immagine = immagine;
  if (testo(fm.mappa)) props.mappa = testo(fm.mappa);
}

function campiELegami(b: Bozza, bozze: Bozza[], modello: Modello) {
  for (const [chiave, v] of Object.entries(b.vecchia.fm)) {
    if (SUPERFLUI.has(chiave) && chiave !== "connessioni") continue;
    const valori = lista(v).filter((x) => testo(x));
    if (valori.length && valori.every(eLink)) {
      for (const x of valori) legame(b, chiave, nomeLink(x), bozze, modello);
      continue;
    }
    const nome = CAMPI[b.tipo]?.[chiave] ?? CAMPI["*"]![chiave] ?? chiave;
    const tradotto = VALORI[nome]?.[testo(v)] ?? v;
    if (accetta(nome, tradotto, b, modello)) b.props[nome] = tradotto;
    else if (pieno(v) && !(Array.isArray(v) && !v.length)) b.resto[chiave] = v;
  }
}
/** Se il campo esiste per questo tipo, è libero e può tenere quel valore. */
function accetta(nome: string, v: unknown, b: Bozza, modello: Modello): boolean {
  const c = modello.tipi.find((t) => t.id === b.tipo)?.campi.find((x) => x.chiave === nome);
  if (!c || !leggibile(c, v) || pieno(b.props[nome])) return false;
  if (c.tipo === "scelta" && !c.opzioni.some((o) => o.valore === testo(v))) return false;
  return c.tipo !== "numero" || numero(v) !== undefined;
}
/** Scrive il legame dal lato giusto; se fra questi due tipi non esiste, il nome resta da rivedere. */
function legame(b: Bozza, chiave: string, nome: string, bozze: Bozza[], modello: Modello) {
  const regola = LEGAMI[b.tipo]?.[chiave] ?? LEGAMI["*"]![chiave];
  const inversa = regola?.startsWith("-") ?? false;
  const relazione = modello.relazioni.find((r) => r.id === regola?.replace("-", ""));
  const altra = bozze.filter((x) => x.vecchia.nome.toLowerCase() === nome.toLowerCase()).at(-1);
  const [da, a] = inversa ? [altra?.tipo, b.tipo] : [b.tipo, altra?.tipo];
  const valida = relazione && (!da || relazione.da.includes(da)) && (!a || relazione.a.includes(a));
  if (!valida || (inversa && !altra)) {
    b.daRivedere.add(nome);
    return;
  }
  const [props, verso] = inversa ? [altra!.props, b.vecchia.nome] : [b.props, nome];
  const ora = lista(props[relazione.id]);
  if (!ora.includes(`[[${verso}]]`)) props[relazione.id] = [...ora, `[[${verso}]]`];
}

function numeriDiGioco({ vecchia: { fm }, props, resto }: Bozza) {
  if (numero(fm.forza) === undefined) return;
  const valori: Dati = {};
  for (const [vecchio, campo] of Object.entries(DND)) {
    const n = numero(fm[vecchio]);
    if (n === undefined) continue;
    valori[campo] = n;
    delete resto[vecchio];
  }
  props.gioco = { dnd55: valori };
}

function testi(b: Bozza) {
  const { fm, corpo } = b.vecchia;
  const parti = [
    prosa(corpo),
    testo(fm.uso_al_tavolo) && `## Al tavolo\n\n${testo(fm.uso_al_tavolo)}`,
    b.daRivedere.size &&
      `${b.tipo === "mondo" ? "Ne fanno parte" : "Da ricollegare"}: ${[...b.daRivedere].map((n) => `[[${n}]]`).join(", ")}.`,
    testo(fm.player_safe) && `## Per i giocatori\n\n${testo(fm.player_safe)}`,
  ];
  b.testo = parti.filter((p) => typeof p === "string" && p !== "") as string[];
}

/** Qui una minaccia è un evento: il Fronte di una fazione o di un luogo diventa una nota sua. */
function minaccia({ vecchia: { fm, nome }, tipo, props, resto }: Bozza): { nome: string; testo: string } | null {
  const totali = numero(fm.clock_dim);
  if (!totali) return null;
  const passi = { passi: numero(fm.clock) ?? 0, passi_totali: totali };
  if (tipo === "evento" || tipo === "missione") {
    Object.assign(props, passi);
    return null;
  }
  const evento: Dati = { tipo: "evento" };
  if (testo(fm.prossima_mossa)) evento.mossa = testo(fm.prossima_mossa);
  if (testo(fm.conseguenza)) evento.conseguenza = testo(fm.conseguenza);
  delete resto.prossima_mossa;
  delete resto.conseguenza;
  return {
    nome: nomeFile(`La mossa di ${nome}`),
    testo: nota(evento, { ...passi, ...(tipo !== "mondo" && { coinvolge: [`[[${nome}]]`] }) }, ""),
  };
}

function tabella(b: Bozza) {
  const voci = testo(b.vecchia.fm.voci);
  b.blocco = voci && `${voci}\n`;
  delete b.resto.voci;
}

/** Creature e alleati di un incontro: chi compare più volte è una riga sola, con quanti sono. */
function schieramento(fm: Dati): string {
  const quanti = new Map<string, number>();
  for (const x of [...lista(fm.creature), ...lista(fm.alleati)]) {
    const nome = nomeLink(x);
    if (nome) quanti.set(nome, (quanti.get(nome) ?? 0) + 1);
  }
  if (!quanti.size) return "";
  const combattenti = [...quanti].map(([nome, n]) => ({ nome, quanti: String(n), nota: `[[${nome}]]` }));
  return stringify({ combattenti }, { lineWidth: 0 });
}

function nota(base: Dati, props: Dati, corpo: string, blocco = ""): string {
  const fm = stringify({ ...base, ...props }, { lineWidth: 0 });
  if (base.tipo === "scontro" || base.tipo === "tabella")
    return `---\n${fm}---\n\n\`\`\`gdr-${base.tipo}\n${blocco}\`\`\`\n\n${corpo}\n`;
  return `---\n${fm}---\n\n\`\`\`gdr-scheda\n\`\`\`\n\n${corpo}\n${base.tipo === "mondo" ? "" : "\n```gdr-legami\n```\n"}`;
}
