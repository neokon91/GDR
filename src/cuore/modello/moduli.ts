/** @file Lettura e validazione dei moduli di gioco. */
import { leggiCorpo, leggiFonte, type Fonte } from "../blocchi";
import { leggiGradi } from "../gradi";
import { controlla } from "../modelli";
import { forse, leggiRegole } from "../regole";
import { idStatblock } from "../statblock";
import { lista, numero, oggetto, testo, type Dati } from "../valori";
import { ID } from "./chiavi";
import { fondi } from "./fusione";
import { campi } from "./lettura-campi";
import type { Aggancio, Campo, Modulo } from "./tipi";

/** Legge un modulo di gioco; `null`, con il motivo tra gli errori, se non è valido. */
function aggancio(a: Dati, tipo: string, suoi: Campo[], tutti: string[], file: string, guai: string[]): Aggancio {
  const v = oggetto(a.voce),
    s = oggetto(a.somma),
    [campoSe, contiene] = Object.entries(oggetto(a.se))[0] ?? [];
  const prendi = Object.fromEntries(Object.entries(oggetto(a.prendi)).map(([k, x]) => [k, testo(x)]));
  for (const k of [...Object.keys(prendi), testo(v.in), testo(s.in), campoSe ?? ""])
    if (k && !suoi.some((c) => c.chiave === k)) guai.push(`${file}, agganci di ${tipo}: il campo «${k}» non c'è`);
  const noti = [...suoi.map((c) => c.chiave), "da.nome", ...tutti.map((k) => `da.${k}`)];
  for (const m of [v.nome, v.testo, v.altrimenti, s.valore, s.senza].map(testo))
    guai.push(...controlla(m, noti).map((x) => `${file}, agganci di ${tipo}: ${x}`));
  return {
    via: lista(a.via).map(testo),
    tipo: testo(a.tipo),
    serve: testo(a.serve),
    tranne: lista(a.tranne).map(testo),
    se: campoSe ? { campo: campoSe, contiene: testo(contiene) } : null,
    tutto: a.tutto === true,
    prendi,
    voce: v.in
      ? { campo: testo(v.in), nome: testo(v.nome), testo: testo(v.testo), altrimenti: testo(v.altrimenti) }
      : null,
    somma: s.in
      ? { campo: testo(s.in), valore: testo(s.valore), senza: testo(s.senza), massimo: numero(s.massimo) ?? null }
      : null,
  };
}

const DI_UN_MODULO = [
  "id",
  "nome",
  "dado",
  "campi",
  "tiri",
  "gradi",
  "schede",
  "statblock",
  "atlas",
  "agganci",
  "uniscono",
  "raccoglie",
  "generatori",
  "regole",
  "schermo",
];
/** Id del modulo modificato, da `modifica: dnd55`; vuoto se il modulo è autonomo. */
export function chiModifica(yaml: string): string {
  try {
    return testo(leggiCorpo(yaml).modifica);
  } catch {
    return "";
  }
}

/** Con `sopra`, applica le modifiche dell'utente ai soli elementi indicati. */
export function leggiModulo(fonte: Fonte, file: string, guai: string[], sopra = ""): Modulo | null {
  let g: Dati;
  try {
    g = leggiFonte(fonte);
    if (sopra) {
      const { modifica: _, ...suo } = leggiCorpo(sopra);
      // Una voce vuota non annulla i valori predefiniti.
      g = fondi(g, Object.fromEntries(Object.entries(suo).filter(([, v]) => v !== null)));
    }
  } catch (e) {
    guai.push(`${file}: ${(e as Error).message}`);
    return null;
  }
  for (const k of Object.keys(g))
    if (!DI_UN_MODULO.includes(k)) {
      const suo = forse(k, DI_UN_MODULO);
      guai.push(`${file}: «${k}» non è riconosciuto${suo && `. Forse «${suo}»?`}`);
    }
  const id = testo(g.id);
  if (!ID.test(id)) {
    guai.push(`${file}: manca un id valido, con lettere minuscole, numeri e _`);
    return null;
  }
  const perTipo = <T>(v: unknown, f: (x: unknown, tipo: string) => T): Record<string, T> =>
    Object.fromEntries(Object.entries(oggetto(v)).map(([t, x]) => [t, f(x, t)]));
  const campiPerTipo = perTipo(g.campi, (x, t) => campi(x, `${file} ${t}`, guai));
  /** Un modello non valido è escluso e segnalato; il resto del modulo resta attivo. */
  const buono = (modello: string, tipo: string, dove: string) => {
    const male = controlla(
      modello,
      (campiPerTipo[tipo] ?? []).map((c) => c.chiave),
    );
    guai.push(...male.map((m) => `${file}, ${dove}: ${m}`));
    return !male.length;
  };
  const tuttiICampi = [...new Set(Object.values(campiPerTipo).flatMap((cc) => cc.map((c) => c.chiave)))];
  const agganci = perTipo(g.agganci, (x, t) =>
    lista(x)
      .map(oggetto)
      .map((a) => aggancio(a, t, campiPerTipo[t] ?? [], tuttiICampi, file, guai)),
  );
  const daSe = g.statblock === true;
  return {
    id,
    nome: testo(g.nome) || id,
    agganci,
    uniscono: lista(g.uniscono).map(testo),
    raccoglie: perTipo(g.raccoglie, (x) => ({ campo: testo(oggetto(x).campo), genere: testo(oggetto(x).genere) })),
    generatori: perTipo(g.generatori, (x) => ({
      colonna: testo(oggetto(x).colonna),
      voci: Object.fromEntries(Object.entries(oggetto(oggetto(x).voci)).map(([k, v]) => [k, testo(v)])),
    })),
    dado: testo(g.dado) || "1d20",
    campi: campiPerTipo,
    tiri: perTipo(g.tiri, (x, t) =>
      lista(x)
        .map(oggetto)
        .map((p) => ({
          nome: testo(p.nome),
          formula: testo(p.formula),
          riesce: testo(p.riesce),
          gradi: p.gradi === true,
        }))
        .filter(
          (p) =>
            p.nome && p.formula && buono(p.formula, t, `tiro «${p.nome}»`) && buono(p.riesce, t, `tiro «${p.nome}»`),
        ),
    ),
    gradi: leggiGradi(g.gradi, file, guai),
    schede: perTipo(g.schede, (x, t) => (buono(testo(x), t, `scheda ${t}`) ? testo(x) : "")),
    statblock: daSe
      ? Object.fromEntries(
          ["personaggio", "creatura"].filter((t) => t in oggetto(g.campi)).map((t) => [t, idStatblock(id)]),
        )
      : perTipo(g.statblock, testo),
    statblockRicavato: daSe,
    atlas: oggetto(g.atlas),
    regole: leggiRegole(g.regole, file, guai),
    schermo: {
      gruppo: Object.fromEntries(
        Object.entries(oggetto(oggetto(g.schermo).gruppo))
          .map(([k, v]): [string, string] => [k, testo(v)])
          .filter(([k, v]) => v && buono(v, "personaggio", `schermo «${k}»`)),
      ),
      regole: lista(oggetto(g.schermo).regole).map(testo).filter(Boolean),
    },
  };
}
