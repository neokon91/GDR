// GLI ELENCHI PRONTI: quello che i file in `dati/` danno a generatori e suggerimenti, letto una volta sola.
import { parse } from "yaml";
import LUOGHI from "../../dati/generatori/luoghi.yaml";
import MONDO from "../../dati/generatori/mondo.yaml";
import NOMI from "../../dati/generatori/nomi.yaml";
import TAVOLO from "../../dati/generatori/tavolo.yaml";
import TRAMA from "../../dati/generatori/trama.yaml";
import SPUNTI from "../../dati/spunti.yaml";
import { leggiGeneratori, type Generatore, type Spunti } from "../cuore/generatori";
import { lista, oggetto, testo } from "../cuore/valori";

export const PRONTI: Spunti = Object.fromEntries(
  Object.entries(oggetto(parse(SPUNTI))).map(([t, x]) => [
    t,
    Object.fromEntries(Object.entries(oggetto(x)).map(([k, v]) => [k, lista(v).map(testo)])),
  ]),
);
const TUTTI = [TAVOLO, LUOGHI, TRAMA, MONDO, NOMI].flatMap((y) => leggiGeneratori(y, PRONTI));
export const GENERATORI: Generatore[] = TUTTI.filter((g) => g.nome);
/** Nomi di persona, per quando nessuna cultura ne ha di suoi. */
export const NOMI_PRONTI: string[] = TUTTI.find((g) => g.id === "nomi")!.colonne.nome!;
