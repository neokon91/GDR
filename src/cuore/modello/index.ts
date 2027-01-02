/** @file Punto di accesso al modello dati. */
export {
  aElenco,
  ammette,
  aParte,
  campoFrase,
  campoLibero,
  cheCose,
  diBase,
  eElenco,
  inVista,
  leggibile,
  perGenere,
  pubblico,
  riguarda,
} from "./campi";
export { ID, RISERVATE } from "./chiavi";
export {
  conMotivo,
  daCreare,
  destinazione,
  eImmagine,
  eMappa,
  motivo,
  nomeFile,
  senzaLink,
  titolo,
} from "./collegamenti";
export { leggiModello } from "./lettura";
export { chiModifica, leggiModulo } from "./moduli";
export { allaNascita, conTipo, notaNuova, senzaScheda } from "./nota";
export { chiaveLegame, finito, nomeDa, perSezione, postoLegame, relazioniFra, type Verso } from "./relazioni";
export type {
  Aggancio,
  Campo,
  Domanda,
  Forma,
  Genere,
  Linguetta,
  Modello,
  Modulo,
  PaginaVoce,
  Parte,
  Partenza,
  Profilo,
  Prova,
  Relazione,
  Tipo,
} from "./tipi";
