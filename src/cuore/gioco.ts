/**
 * @file Posizione dei valori del regolamento in una nota: `gioco.<id>`, oppure le proprietà della nota per gli
 * statblock, che Atlas legge solo in quella forma.
 */
import { destinazione, type Modulo } from "./modello";
import { oggetto, pieno, testo, type Dati } from "./valori";

const suoi = (fm: Dati, m: Modulo) => oggetto(oggetto(fm.gioco)[m.id]);

/** Suffisso dei modelli di statblock inclusi. */
const DI_SERIE = /-it-gdr[a-z0-9]{3}$/;

/**
 * Modello di statblock della nota per il gioco indicato. Vuoto se assente o se la nota usa già lo statblock di un altro
 * gioco, per evitare la sovrascrittura di valori omonimi.
 */
export function modelloAtlas(fm: Dati, m: Modulo, tipo: string): string {
  const nostro = m.statblock[tipo] ?? "";
  const suo = testo(fm["atlas-template"]);
  return suo !== nostro && DI_SERIE.test(suo) ? "" : nostro;
}

/** Valori della nota per il gioco indicato; quelli mancanti sono omessi. */
export function leggiGioco(fm: Dati, m: Modulo, tipo: string): Dati {
  const vecchi = suoi(fm, m);
  if (!modelloAtlas(fm, m, tipo)) return vecchi;
  const out: Dati = {};
  for (const { chiave, gruppo } of m.campi[tipo] ?? []) {
    const v = gruppo ? oggetto(fm[gruppo])[chiave] : fm[chiave];
    const valore = pieno(v) ? v : vecchi[chiave];
    if (pieno(valore)) out[chiave] = valore;
  }
  return out;
}

/** Scrive i valori nella nota `nome`, modificando `fm`. I valori in posizioni precedenti sono trasferiti. */
export function scriviGioco(fm: Dati, m: Modulo, tipo: string, valori: Dati, nome: string): void {
  const modello = modelloAtlas(fm, m, tipo);
  if (!modello) {
    fm.gioco = { ...oggetto(fm.gioco), [m.id]: { ...suoi(fm, m), ...valori } };
    return;
  }
  const tutti = { ...leggiGioco(fm, m, tipo), ...valori };
  fm.statblock = true;
  // Un modello scelto in Atlas viene conservato.
  if (!pieno(fm["atlas-template"])) fm["atlas-template"] = modello;
  // Atlas riconosce nome e ritratto solo con queste chiavi.
  if (!pieno(fm.name)) fm.name = nome;
  if (!pieno(fm.image) && pieno(fm.immagine)) fm.image = destinazione(fm.immagine);
  for (const { chiave, gruppo } of m.campi[tipo] ?? []) {
    if (!(chiave in tutti)) continue;
    const dove = gruppo ? (fm[gruppo] = { ...oggetto(fm[gruppo]) }) : fm;
    if (pieno(tutti[chiave])) dove[chiave] = tutti[chiave];
    else delete dove[chiave];
  }
  for (const c of m.campi[tipo] ?? []) if (c.da) segueIlMondo(fm, m, tipo, c.da.split(".")[1] ?? "", undefined);
  const { [m.id]: _spostati, ...altri } = oggetto(fm.gioco);
  if (Object.keys(altri).length) fm.gioco = altri;
  else delete fm.gioco;
}

/** I valori dello statblock collegati al mondo (`da: creatura.genere`) sono aggiornati, salvo modifica manuale. */
export function segueIlMondo(fm: Dati, m: Modulo, tipo: string, campo: string, prima: unknown): void {
  if (!modelloAtlas(fm, m, tipo) || fm.statblock !== true) return;
  for (const c of m.campi[tipo] ?? [])
    if (c.da === `${tipo}.${campo}` && pieno(fm[campo]) && (!pieno(fm[c.chiave]) || fm[c.chiave] === prima))
      fm[c.chiave] = fm[campo];
}
/** Voce dell'elenco dei giochi per il solo worldbuilding. */
export const SOLO_MONDO = "solo-mondo";
