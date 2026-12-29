// GIOCO: dove stanno in una nota i valori del regolamento. Un posto solo per ogni valore.
// Di solito sotto `gioco.<id>`. Se il tipo è anche uno statblock di Atlas, fra le proprietà della nota:
// Atlas legge solo quelle, e una seconda copia finirebbe per dire il contrario della prima.
import { destinazione, type Modulo } from "./modello";
import { oggetto, pieno, testo, type Dati } from "./valori";

const suoi = (fm: Dati, m: Modulo) => oggetto(oggetto(fm.gioco)[m.id]);

/** I modelli di statblock dei moduli di serie finiscono così. */
const DI_SERIE = /-it-gdr[a-z0-9]{3}$/;

/** Il modello di statblock di questa nota per questo gioco. Vuoto se non ne ha, o se la nota è già lo statblock di un
 * altro gioco: PF è una parola di molti, e i valori di uno finirebbero sopra quelli dell'altro. */
export function modelloAtlas(fm: Dati, m: Modulo, tipo: string): string {
  const nostro = m.statblock[tipo] ?? "";
  const suo = testo(fm["atlas-template"]);
  return suo !== nostro && DI_SERIE.test(suo) ? "" : nostro;
}

/** I valori di una nota per questo gioco, per chiave. Quelli che mancano non ci sono. */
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

/** Scrive dei valori nella nota chiamata `nome` (cambia `fm`). Quelli scritti in un posto precedente si spostano. */
export function scriviGioco(fm: Dati, m: Modulo, tipo: string, valori: Dati, nome: string): void {
  const modello = modelloAtlas(fm, m, tipo);
  if (!modello) {
    fm.gioco = { ...oggetto(fm.gioco), [m.id]: { ...suoi(fm, m), ...valori } };
    return;
  }
  const tutti = { ...leggiGioco(fm, m, tipo), ...valori };
  fm.statblock = true;
  // Chi in Atlas ha scelto un altro modello lo tiene.
  if (!pieno(fm["atlas-template"])) fm["atlas-template"] = modello;
  // Il nome e il ritratto Atlas li cerca solo con queste due parole.
  if (!pieno(fm.name)) fm.name = nome;
  if (!pieno(fm.image) && pieno(fm.immagine)) fm.image = destinazione(fm.immagine);
  for (const { chiave, gruppo } of m.campi[tipo] ?? []) {
    if (!(chiave in tutti)) continue;
    const dove = gruppo ? (fm[gruppo] = { ...oggetto(fm[gruppo]) }) : fm;
    if (pieno(tutti[chiave])) (dove as Dati)[chiave] = tutti[chiave];
    else delete (dove as Dati)[chiave];
  }
  for (const c of m.campi[tipo] ?? []) if (c.da) segueIlMondo(fm, m, tipo, c.da.split(".")[1] ?? "", undefined);
  const { [m.id]: _spostati, ...altri } = oggetto(fm.gioco);
  if (Object.keys(altri).length) fm.gioco = altri;
  else delete fm.gioco;
}

/** Un valore dello statblock che ripete un campo del mondo (`da: creatura.genere`) lo segue quando cambia. Se nel
 * frattempo qualcuno lo ha scritto a modo suo, resta com'è. */
export function segueIlMondo(fm: Dati, m: Modulo, tipo: string, campo: string, prima: unknown): void {
  if (!modelloAtlas(fm, m, tipo) || fm.statblock !== true) return;
  for (const c of m.campi[tipo] ?? [])
    if (c.da === `${tipo}.${campo}` && pieno(fm[campo]) && (!pieno(fm[c.chiave]) || fm[c.chiave] === prima))
      fm[c.chiave] = fm[campo];
}
/** Nell'elenco dei giochi, chi non gioca. */
export const SOLO_MONDO = "solo-mondo";
