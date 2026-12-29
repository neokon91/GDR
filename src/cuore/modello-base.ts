// IL MODELLO DI SERIE: i file di `dati/modello/`, rimessi insieme nella forma che ha anche `_gdr/tipi.yaml`.
import ASSI from "../../dati/modello/assi.yaml";
import CAMPI from "../../dati/modello/campi.yaml";
import PROFILI from "../../dati/modello/profili.yaml";
import RELAZIONI from "../../dati/modello/relazioni.yaml";
import AVVENTURA from "../../dati/modello/tipi/avventura.yaml";
import CAMPAGNA from "../../dati/modello/tipi/campagna.yaml";
import CREATURA from "../../dati/modello/tipi/creatura.yaml";
import EVENTO from "../../dati/modello/tipi/evento.yaml";
import FAZIONE from "../../dati/modello/tipi/fazione.yaml";
import INDIZIO from "../../dati/modello/tipi/indizio.yaml";
import LUOGO from "../../dati/modello/tipi/luogo.yaml";
import MISSIONE from "../../dati/modello/tipi/missione.yaml";
import MONDO from "../../dati/modello/tipi/mondo.yaml";
import OGGETTO from "../../dati/modello/tipi/oggetto.yaml";
import PERICOLO from "../../dati/modello/tipi/pericolo.yaml";
import PERSONAGGIO from "../../dati/modello/tipi/personaggio.yaml";
import SCONTRO from "../../dati/modello/tipi/scontro.yaml";
import SEGRETO from "../../dati/modello/tipi/segreto.yaml";
import SESSIONE from "../../dati/modello/tipi/sessione.yaml";
import TABELLA from "../../dati/modello/tipi/tabella.yaml";

/** L'ordine è quello in cui compaiono in «Crea» e nella Home. */
const TIPI: Record<string, string> = {
  mondo: MONDO,
  luogo: LUOGO,
  personaggio: PERSONAGGIO,
  creatura: CREATURA,
  fazione: FAZIONE,
  evento: EVENTO,
  avventura: AVVENTURA,
  missione: MISSIONE,
  oggetto: OGGETTO,
  pericolo: PERICOLO,
  indizio: INDIZIO,
  segreto: SEGRETO,
  campagna: CAMPAGNA,
  sessione: SESSIONE,
  scontro: SCONTRO,
  tabella: TABELLA,
};
const dentro = (t: string) => t.replace(/^(?=.)/gm, "    ");
export const BASE = [
  CAMPI,
  ASSI,
  PROFILI,
  RELAZIONI,
  "tipi:",
  ...Object.entries(TIPI).map(([id, t]) => `  ${id}:\n${dentro(t)}`),
].join("\n");
