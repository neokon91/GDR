// CONSEGUENZE: quando qualcuno muore, un posto cade o una fazione si scioglie, a chi importa e perché. Si legge dai legami.
import { testo } from "./valori";

/** Non c'è più, e da sola non torna: non ha piani, non si fa viva, non è da finire di scrivere. */
const SPENTI = new Set(["morto", "morta", "distrutto", "sciolta", "abolita", "sventata", "debellato"]);
export const nonCePiu = (stato: unknown): boolean => SPENTI.has(testo(stato));
/** Gli stati dopo i quali il mondo si riassesta. */
const FINE = new Set([...SPENTI, "scomparso", "scomparsa", "prigioniero", "prigioniera", "perduto"]);
export const finitoDavvero = (stato: unknown): boolean => FINE.has(testo(stato));

/** Che cosa ne segue per l'altra nota. `-` davanti: è l'altra che ha scritto il legame. */
const FRASI: Record<string, string> = {
  guida: "resta senza una guida",
  "-guida": "non ha più nulla da guidare",
  fa_parte_di: "perde uno dei suoi",
  "-fa_parte_di": "si trova senza appartenenza",
  serve: "perde chi lo serviva",
  "-serve": "si trova senza padrone",
  genitore_di: "perde un genitore",
  "-genitore_di": "perde un figlio",
  parente_di: "perde un parente",
  ama: "perde chi l'amava",
  "-ama": "perde la persona amata",
  maestro_di: "perde il maestro",
  "-maestro_di": "perde l'allievo",
  deve_a: "non rivedrà quello che gli era dovuto",
  "-deve_a": "si trova libero da un debito",
  alleato_di: "perde un alleato",
  nemico_di: "ha un nemico in meno",
  "-contro": "resta senza chi la ostacolava",
  "-caccia": "vede finire la sua caccia",
  controlla: "resta senza chi lo controlla",
  "-controlla": "perde quello che controllava",
  rivendica: "ha un pretendente in meno",
  "-rivendica": "perde quello che rivendicava",
  possiede: "passa in altre mani",
  finanzia: "perde chi lo finanziava",
  "-finanzia": "perde il suo investimento",
  ha_sede_in: "resta vuoto",
  "-ha_sede_in": "perde la sua sede",
  "-si_trova_in": "deve decidere se restare",
  "-viene_da": "perde la sua terra",
  "-affidata_da": "resta senza chi l'aveva affidata",
  "-cerca": "cercava proprio questo",
  "-dipende_da": "ne dipendeva",
  produce: "scarseggia",
  "-vale_in": "non ha più dove valere",
  "-emana": "perde chi l'aveva voluta",
};
/** Le cose che non reagiscono: di loro si dice che fine fanno. */
export const frase = (relazione: string, inversa: boolean, reciproca = false): string =>
  FRASI[(inversa && !reciproca ? "-" : "") + relazione] ?? "";
/** Prima chi perde qualcosa di grosso. */
const PRIMA = ["guida", "ama", "-ama", "genitore_di", "-genitore_di", "-ha_sede_in", "alleato_di", "-dipende_da"];
export const peso = (relazione: string, inversa: boolean): number => {
  const i = PRIMA.indexOf((inversa ? "-" : "") + relazione);
  return i < 0 ? PRIMA.length : i;
};
