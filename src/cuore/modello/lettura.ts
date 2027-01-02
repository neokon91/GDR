/** @file Lettura e validazione del modello: nucleo, pacchetti ed estensioni dell'utente. */
import { leggiCorpo, leggiFonte, type Fonte } from "../blocchi";
import type { IdRelazione } from "../entita";
import { nomeAttuale, nomiAttuali } from "../migrazioni";
import { lista, oggetto, testo, type Dati } from "../valori";
import { ID, RISERVATE } from "./chiavi";
import { fondi } from "./fusione";
import { leggiTipo } from "./lettura-tipi";
import type { Modello, Relazione, Tipo } from "./tipi";

function leggiRelazione(id: string, r: Dati, tipi: ReadonlySet<string>, guai: string[]): Relazione {
  const etichetta = testo(r.etichetta) || id,
    inversa = testo(r.inversa) || etichetta,
    estremi = (v: unknown) =>
      lista(v)
        .map(testo)
        .filter((t) => tipi.has(t) || (guai.push(`Relazione «${id}»: il tipo «${t}» non esiste`), false));
  return {
    id: id as IdRelazione,
    etichetta,
    inversa,
    da: estremi(r.da),
    a: estremi(r.a),
    svelabile: r.svelabile === true,
    unico: lista(r.unico).map(testo),
    esclude: lista(r.esclude).map(testo),
    catena: r.catena === true,
    tono: r.tono === "ostile" || r.tono === "amico" ? r.tono : "",
    per: Object.fromEntries(
      Object.entries(oggetto(r.per)).map(([t, x]) => {
        const suo = oggetto(x);
        return [t, { etichetta: testo(suo.etichetta) || etichetta, inversa: testo(suo.inversa) || inversa }];
      }),
    ),
  };
}

/** Distingue campi e relazioni nelle sezioni e verifica i riferimenti di un tipo alle relazioni. */
function collegaRelazioni(t: Tipo, relazioni: Relazione[], tipi: ReadonlySet<string>, guai: string[]) {
  const sua = (k: string) => {
    const r = relazioni.find((x) => x.id === k.replace(/^-/, ""));
    return !!r && (k.startsWith("-") ? r.a : r.da).includes(t.id);
  };
  t.scheda.legami = t.scheda.legami.filter(
    (k) => sua(k) || (guai.push(`${t.id}, scheda, legami: «${k}» non è una sua relazione`), false),
  );
  t.scheda.vista = t.scheda.vista.filter(sua);
  for (const a of t.aggiungi) {
    // Le note create dal mondo non richiedono una relazione; i tipi dei pacchetti disattivati sono ignorati.
    if ((t.uno && !a.relazione) || !tipi.has(a.tipo)) continue;
    const r = relazioni.find((x) => x.id === a.relazione),
      [da, verso] = a.inversa ? [a.tipo, t.id] : [t.id, a.tipo];
    if (!r?.da.includes(da) || !r.a.includes(verso))
      guai.push(`${t.id}, aggiungi, «${a.nome}»: «${a.relazione}» non va da ${da} a ${verso}`);
  }
  // Le relazioni dei pacchetti disattivati sono ignorate.
  const suoi = new Set(t.campi.map((c) => c.chiave));
  for (const sezione of t.sezioni) {
    const voci = sezione.campi;
    sezione.campi = voci.filter((k) => suoi.has(k));
    sezione.relazioni = voci.filter((k) => !suoi.has(k) && sua(k));
  }
}

/** Estensione dell'utente, con i campi rinominati dalle versioni successive riportati al nome attuale. */
function leggiEstensione(yaml: string): Dati {
  const d = leggiCorpo(yaml),
    nomi = (v: unknown) => (Array.isArray(v) ? v.map((x: unknown) => (typeof x === "string" ? nomeAttuale(x) : x)) : v),
    inOgni = (v: unknown, f: (x: unknown) => unknown) =>
      Object.fromEntries(Object.entries(oggetto(v)).map(([k, x]) => [k, f(x)])),
    se = (t: Dati, chiave: string, f: (x: unknown) => unknown) => (chiave in t ? { [chiave]: f(t[chiave]) } : {});
  const tipo = (x: unknown): Dati => {
    const t = oggetto(x);
    return {
      ...t,
      ...se(t, "campi", (v) => nomiAttuali(oggetto(v))),
      ...se(t, "sezioni", (v) => inOgni(v, nomi)),
      ...se(t, "scheda", (v) => inOgni(v, nomi)),
      ...se(t, "voce", (v) => ({
        ...oggetto(v),
        ...se(oggetto(v), "domande", (q) => nomiAttuali(oggetto(q))),
      })),
    };
  };
  return {
    ...d,
    ...se(d, "campi", (v) => nomiAttuali(oggetto(v))),
    ...se(d, "tipi", (v) => inOgni(v, tipo)),
  };
}

/**
 * Modello completo: nucleo, pacchetti attivi ed estensioni dell'utente. Gli errori sono raccolti senza interrompere la
 * lettura.
 */
export function leggiModello(base: Fonte, utente: string | null, guai: string[], pacchetti: Fonte[] = []): Modello {
  let estensione: Dati = {};
  try {
    if (utente) estensione = leggiEstensione(utente);
  } catch (e) {
    guai.push(`_gdr/tipi.yaml: ${(e as Error).message}`);
  }
  const grezzo = [...pacchetti.map(leggiFonte), estensione].reduce(fondi, leggiFonte(base));
  const tipi = Object.entries(oggetto(grezzo.tipi)).flatMap(([id, t]) => {
    if (ID.test(id)) return [leggiTipo(id, oggetto(t), grezzo, guai)];
    guai.push(`Tipo «${id}»: usa minuscole, numeri e _`);
    return [];
  });
  const noti = new Set<string>(tipi.map((t) => t.id));
  const relazioni = Object.entries(oggetto(grezzo.relazioni)).flatMap(([id, r]) => {
    if (ID.test(id) && !RISERVATE.has(id)) return [leggiRelazione(id, oggetto(r), noti, guai)];
    guai.push(`Relazione «${id}»: nome non valido o riservato`);
    return [];
  });
  for (const t of tipi) collegaRelazioni(t, relazioni, noti, guai);
  return { tipi, relazioni };
}
