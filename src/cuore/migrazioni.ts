/**
 * @file Migrazioni del modello dati: ogni passo aggiorna le proprietà di una nota alla versione successiva e conserva
 * quelle non riconosciute.
 */
import { numero, type Dati } from "./valori";

/** `tranne`: campi definiti dai moduli di gioco, che possono avere lo stesso nome di un campo rinominato. */
type Passo = (fm: Dati, tranne: ReadonlySet<string>) => void;
/** Versione del modello alla prima release pubblicata, 0.1.0. */
const PRIMO = 6;
/**
 * Dalla 0.12 la chiave di un asse indica il valore crescente: `tradizione: 5` indicava la massima innovazione. Il
 * valore numerico resta invariato. Le proprietà omonime che non sono assi non vengono modificate.
 */
const ASSI: Record<string, string> = {
  segretezza: "notorieta",
  tradizione: "innovazione",
  selvaggio: "civilta",
  reversibile: "irreversibile",
};
const assiConcordi: Passo = (fm) => {
  for (const [prima, dopo] of Object.entries(ASSI)) {
    const v = numero(fm[prima]);
    if (v === undefined || !Number.isInteger(v) || v < 1 || v > 5 || fm[dopo] !== undefined) continue;
    fm[dopo] = v;
    delete fm[prima];
  }
};
/**
 * Dalla 0.17 la chiave di un campo corrisponde alla sua etichetta. `vuole` è confluito in `obiettivo`, che aveva lo
 * stesso significato.
 */
export const CAMPI: Record<string, string> = {
  addestrarla: "addestramento",
  addosso: "oggetti_personali",
  altrimenti: "fonte_alternativa",
  caduta: "causa_rovina",
  calmarla: "ammansimento",
  cambia: "crisi_in_corso",
  cambiato: "evoluzione",
  carattere: "natura_del_luogo",
  chiede: "richiesta",
  chiusura: "interruzione",
  cibo: "cucina",
  comanda: "potere_effettivo",
  contraddizione: "difetto",
  convince: "argomenti_efficaci",
  cosmo: "cosmologia",
  crede: "credenza",
  diverso: "particolarita",
  dote: "tratto_distintivo",
  dove: "collocazione",
  entro: "scadenza",
  era: "funzione_originaria",
  esce: "nota_da_creare",
  evitare: "persone_pericolose",
  fedeli: "promessa_ai_fedeli",
  filone: "genere_narrativo",
  fuga: "uscita_segreta",
  fuori: "argomenti_esclusi",
  gancio: "aggancio",
  gruppo: "ruolo_gruppo",
  interesse: "beneficiari",
  interessi: "preferenze",
  intoccata: "impunita",
  irrita: "motivi_irritazione",
  lavori: "progetti_personali",
  magico: "diffusione_magia",
  manca: "carenze",
  morti: "riti_funebri",
  mossa: "prossima_mossa",
  nomi: "nomi_tipici",
  non_esiste: "elementi_assenti",
  offre: "offerta",
  ordine: "ordine_ricevuto",
  orgoglio: "vanto",
  pace: "liberazione",
  parole: "vocaboli",
  perche: "causa_reale",
  pericolo: "pericolosita",
  posta: "posta_in_gioco",
  posto: "campo_di_battaglia",
  promessa: "impegni",
  ragione: "motivazione",
  resta: "resti",
  retro: "attivita_nascosta",
  richiamo: "evocazione",
  ritorno: "frequenza",
  sa: "informazioni",
  sapere: "conoscenze",
  silenzio: "argomento_taciuto",
  sospeso: "questioni_in_sospeso",
  stranieri: "accoglienza",
  suono: "pronuncia",
  svolta: "imprevisto",
  tecnica: "livello_tecnologico",
  teme: "paura",
  tiene: "legame_personale",
  trattiene: "legame_irrisolto",
  tutti_sanno: "conoscenze_comuni",
  usanza: "usanze",
  uscita: "via_di_ritorno",
  velati: "argomenti_fuori_scena",
  verita: "retroscena",
  verso_di_voi: "atteggiamento",
  vita: "longevita",
  volto: "immagine_pubblica",
  vuole: "obiettivo",
};
/** Nome attuale di un campo. Vale anche per i nomi presenti nei file dell'utente, che non vengono riscritti. */
export const nomeAttuale = (campo: string): string => (Object.hasOwn(CAMPI, campo) ? CAMPI[campo]! : campo);
/** Rinomina le chiavi conservandone l'ordine. Se il nome nuovo è già presente, la proprietà resta invariata. */
export const nomiAttuali = (d: Dati, tranne: ReadonlySet<string> = new Set()): Dati =>
  Object.fromEntries(Object.entries(d).map(([k, v]) => [tranne.has(k) || nomeAttuale(k) in d ? k : nomeAttuale(k), v]));
const chiaviComeEtichette: Passo = (fm, tranne) => {
  const nuovo = nomiAttuali(fm, tranne);
  for (const k of Object.keys(fm)) delete fm[k];
  Object.assign(fm, nuovo);
};
/** `PASSI[0]` aggiorna il modello della 0.1.0 al successivo. I passi non vanno rimossi né riordinati. */
const PASSI: Passo[] = [assiConcordi, chiaviComeEtichette];
/** Versione corrente del modello. */
export const MODELLO = PRIMO + PASSI.length;

/** Proprietà aggiornate alla versione corrente; `null` se già aggiornate. L'originale non viene modificato. */
export function migra(
  fm: Dati,
  da: number,
  tranne: ReadonlySet<string> = new Set(),
  passi: Passo[] = PASSI,
): Dati | null {
  const nuovo = structuredClone(fm);
  for (const passo of passi.slice(Math.max(0, da - PRIMO))) passo(nuovo, tranne);
  return JSON.stringify(nuovo) === JSON.stringify(fm) ? null : nuovo;
}
