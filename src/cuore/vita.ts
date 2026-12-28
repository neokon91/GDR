// VITA: quando qualcuno o qualcosa comincia e finisce, quanti anni ha, e quali date non possono stare insieme.
import { leggiData, type Calendario, type Data } from "./calendario";
import { numero, testo, type Dati } from "./valori";

export type Arco = { inizio: Data | null; fine: Data | null };
type Campi = { inizio: string; fine: string } | null;

export const leggiArco = (c: Calendario, fm: Dati, campi: Campi): Arco => ({
  inizio: campi ? leggiData(c, fm[campi.inizio]) : null,
  fine: campi?.fine ? leggiData(c, fm[campi.fine]) : null,
});

/** L'ultimo giorno di una data: «1021» è tutto l'anno, «marzo 1021» tutto il mese. */
function ultimo(c: Calendario, d: Data): number {
  if (d.precisione === "giorno") return d.giorno;
  if (d.precisione === "anno") return d.giorno + c.anno - 1;
  let n = ((d.giorno % c.anno) + c.anno) % c.anno;
  for (const m of c.mesi) {
    if (n < m.giorni) return d.giorno + m.giorni - 1;
    n -= m.giorni;
  }
  return d.giorno;
}
/** Se `a` è di sicuro prima di `b`: fra «1021» e «marzo 1021» non si può dire. */
const prima = (c: Calendario, a: Data | null, b: Data | null): boolean => !!a && !!b && ultimo(c, a) < b.giorno;

/** Gli anni compiuti a un certo giorno. Null prima dell'inizio, o se l'inizio non si sa. */
export function anni(c: Calendario, inizio: Data | null, al: Data | null): number | null {
  if (!inizio || !al || al.giorno < inizio.giorno) return null;
  // Con un anno intero non si sa se il compleanno è già passato: si contano gli anni.
  if (inizio.precisione === "anno" || al.precisione === "anno")
    return Math.floor(al.giorno / c.anno) - Math.floor(inizio.giorno / c.anno);
  return Math.floor((al.giorno - inizio.giorno) / c.anno);
}
/** Quanti anni ha adesso, o quanti ne aveva alla fine. */
export function eta(c: Calendario, { inizio, fine }: Arco, oggi: Data | null): number | null {
  return anni(c, inizio, fine && (!oggi || fine.giorno <= oggi.giorno) ? fine : oggi);
}
export const inAnni = (n: number): string => (n === 0 ? "meno di un anno" : n === 1 ? "1 anno" : `${n} anni`);

/** Da quando a quando vale un legame, scritto nel suo dettaglio: «capitano, dal 790 all'805», «990–1010», «ex capitano». */
export type Periodo = { dal: string; al: string; ruolo: string; ex: boolean };
const DA_ANNO_A_ANNO = /(?:^|[\s,(])(-?\d{2,6})\s*[–—-]\s*(\d{2,6})(?=[\s,;)]|$)/,
  ESTREMO =
    /(?:^|[\s,(])((?:fino\s+a|d?a)ll['’]\s*|(?:fino\s+al?|d?al?)\s+)((?:(?!\s(?:fino|dal|da|al|a)\s|\s(?:d?all)['’])[^,;()])*?-?\d{1,6})(?=\s*(?:[,;)]|$|fino\b|al\b|all['’]|a\b))/gi;
export function periodo(motivo: string): Periodo {
  let dal = "",
    al = "",
    resto = motivo;
  const anni = DA_ANNO_A_ANNO.exec(motivo);
  if (anni) {
    [, dal = "", al = ""] = anni;
    resto = motivo.replace(anni[0], " ");
  } else
    resto = motivo.replace(ESTREMO, (_, parola: string, data: string) => {
      if (/^d/i.test(parola)) dal ||= data.trim();
      else al ||= data.trim();
      return " ";
    });
  const pulito = resto
    .replace(/[()]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s,;]+|[\s,;]+$/g, "");
  return { dal, al, ruolo: pulito.replace(/^ex\s+/i, ""), ex: /^ex\b/i.test(pulito) };
}
/** «al 790», ma «all'811». */
const alla = (data: string): string => (/^(8\d*|11|11\d{3})\b/.test(data) ? `all'${data}` : `al ${data}`);
/** Il dettaglio di un legame che finisce, e quello di uno che comincia. */
export function chiudi(motivo: string, data: string): string {
  const { dal, al, ex } = periodo(motivo);
  if (al || ex) return motivo;
  if (!data) return motivo ? `ex ${motivo}` : "ex";
  return dal ? `${motivo} ${alla(data)}` : `${motivo && `${motivo}, `}fino ${alla(data)}`;
}
export const comincia = (data: string): string => (data ? `d${alla(data)}` : "");

/** Se c'era in quella data. «forse» quando non c'è scritto né quando comincia né quando finisce. */
export function esisteva(c: Calendario, a: Arco, d: Data): "si" | "no" | "forse" {
  if (prima(c, a.fine, d) || prima(c, d, a.inizio)) return "no";
  return a.inizio || a.fine ? "si" : "forse";
}
/** Chi aveva questo posto in quella data. Con qualcuno di certo, chi non ha un periodo non si nomina. */
export function inCarica<T extends { arco: Arco; periodo: Periodo }>(c: Calendario, chi: T[], d: Data): T[] {
  const come = chi.map((x) => {
    const suo = { inizio: leggiData(c, x.periodo.dal), fine: leggiData(c, x.periodo.al) },
      vale = esisteva(c, suo, d);
    if (vale === "no" || esisteva(c, x.arco, d) === "no" || (vale === "forse" && x.periodo.ex)) return "no";
    return vale;
  });
  const certi = chi
    .filter((_, i) => come[i] === "si")
    // Il giorno del passaggio è già di chi arriva.
    .filter(
      (x, _, tutti) =>
        d.precisione !== "giorno" ||
        !tutti.some(
          (y) => y !== x && x.periodo.al && leggiData(c, y.periodo.dal)?.giorno === leggiData(c, x.periodo.al)?.giorno,
        ),
    );
  return certi.length ? certi : chi.filter((_, i) => come[i] === "forse");
}

/** Una nota coi suoi legami scritti: le inverse sono già dall'altra parte. */
export type Datata = {
  nome: string;
  tipo: string;
  fm: Dati;
  arco: Arco;
  /** Il giorno di quello che accade una volta sola. */
  quando: Data | null;
  legami: { id: string; altra: Datata; durata?: Arco }[];
};
export type Dubbio<T> = { note: T[]; testo: string };

/** Relazioni che chiedono di essere vissuti nello stesso tempo. */
const INSIEME = ["guida", "fa_parte_di", "ama", "maestro_di", "alleato_di", "ha_tradito"];
/** Di quanto l'età scritta può scostarsi da quella calcolata. */
const SCARTO = 2;

/** Sotto questa età non si hanno figli. */
const BAMBINO = 10;

/** Le date che si contraddicono. Quelle che non si riconoscono, o troppo larghe per dirlo, non contano. */
export function dubbi<T extends Datata>(c: Calendario, note: T[], oggi: Data | null): Dubbio<T>[] {
  const out: Dubbio<T>[] = [];
  for (const n of note) {
    const { inizio, fine } = n.arco,
      dubbio = (testo: string, altra?: Datata) => out.push({ note: altra ? [n, altra as T] : [n], testo });
    if (prima(c, fine, inizio)) {
      dubbio("la data di fine precede quella di inizio");
      continue;
    }
    if (n.tipo === "personaggio") {
      const scritti = numero(/^\D{0,6}(\d+)/.exec(testo(n.fm.eta))?.[1]),
        veri = eta(c, n.arco, oggi);
      if (scritti !== undefined && veri !== null && Math.abs(scritti - veri) > SCARTO)
        dubbio(`l'età indicata è ${inAnni(scritti)}, quella calcolata dalla nascita ${inAnni(veri)}`);
      if (testo(n.fm.stato) === "vivo" && prima(c, fine, oggi))
        dubbio("risulta in vita, ma la data di morte è passata");
    }
    for (const { id, altra, durata } of n.legami) {
      const suo = altra.arco;
      if (durata && (durata.inizio || durata.fine)) {
        const fuori = (a: Arco) =>
          prima(c, durata.inizio, a.inizio) || prima(c, a.fine, durata.fine) || prima(c, a.fine, durata.inizio);
        if (prima(c, durata.fine, durata.inizio))
          dubbio("il periodo del collegamento finisce prima di cominciare", altra);
        else if (fuori(n.arco) || fuori(suo))
          dubbio("il periodo del collegamento non rientra nelle date delle due note", altra);
        continue;
      }
      let quanti: number | null;
      if (id === "genitore_di") {
        if (prima(c, suo.inizio, inizio)) dubbio("il figlio è nato prima del genitore", altra);
        else if ((quanti = anni(c, inizio, suo.inizio)) !== null && quanti < BAMBINO)
          dubbio(`alla nascita del figlio il genitore aveva ${inAnni(quanti)}`, altra);
        else if (fine && suo.inizio && suo.inizio.giorno - ultimo(c, fine) > c.anno)
          dubbio("il figlio è nato oltre un anno dopo la morte del genitore", altra);
      } else if (INSIEME.includes(id)) {
        if (prima(c, fine, suo.inizio) || prima(c, suo.fine, inizio))
          dubbio("non sono vissuti nello stesso periodo", altra);
      } else if (id === "ha_creato") {
        if (prima(c, suo.inizio, inizio) || prima(c, fine, suo.inizio))
          dubbio("la creazione non cade nel periodo di chi l'ha realizzata", altra);
      } else if (id === "coinvolge" && n.quando) {
        if (prima(c, n.quando, suo.inizio)) dubbio("l'evento precede l'inizio di chi vi è coinvolto", altra);
        else if (prima(c, suo.fine, n.quando)) dubbio("l'evento segue la fine di chi vi è coinvolto", altra);
      } else if (id === "accade_in" && n.quando) {
        if (prima(c, n.quando, suo.inizio) || prima(c, suo.fine, n.quando))
          dubbio("l'evento è fuori dalla sua epoca", altra);
      } else if (id === "causa" && n.quando && prima(c, altra.quando, n.quando))
        dubbio("l'effetto precede la causa", altra);
      else if (id === "segue" && prima(c, inizio, suo.inizio))
        dubbio("l'epoca comincia prima di quella che dovrebbe seguire", altra);
    }
  }
  return out;
}
