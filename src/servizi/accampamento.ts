/** @file Accampamento del gruppo: turni, evento notturno, domande ed effetti del riposo. */
import { parse } from "yaml";
import DATI from "../../dati/accampamento.yaml";
import { domande, notte, pertinenti, pescaDomanda, turni, type Rischio } from "../cuore/accampamento";
import { adatte } from "../cuore/assi";
import { leggibile } from "../cuore/modello";
import { lista, numero, oggetto, testo } from "../cuore/valori";
import { pesca, type Evento, NOMI } from "../cuore/viaggio";
import type Nucleo from "../main";
import type { Nota } from "./indice";
import { riposa } from "./riposo";
import { succede } from "./viaggio";

const dati = oggetto(parse(DATI)),
  DOMANDE = domande(dati.domande),
  AI_COMPAGNI = domande(dati.compagni),
  QUIETE = lista(dati.quiete).map(testo);
const EVENTI: Evento[] = ["incontro", "traccia", "luogo"];

/** `che` è assente se la notte è tranquilla. */
export type Notte = { turno: number; che: Evento | null; testo: string; nota: Nota | null };
export type Fuoco = { chiedi: string; contesto: string; risposta: string };

export class Accampamento {
  constructor(private p: Nucleo) {}

  guardia(): Record<string, number> {
    return turni(
      this.p.compagni.brigata().map((n) => n.file.path),
      this.p.schermo.guardia,
    );
  }
  /** Rischio predefinito, in base alla letalità della campagna. */
  rischio(): Rischio {
    const x = numero(this.p.qui.tono().letalita) ?? 3;
    return x > 3 ? "alto" : x < 3 ? "basso" : "medio";
  }
  notte(rischio: Rischio): Notte {
    const { turno, evento } = notte(rischio),
      che = EVENTI[evento - 1];
    if (!che) return { turno, che: null, testo: pesca(adatte(QUIETE, this.p.qui.tono())) ?? "", nota: null };
    const s = succede(this.p, che);
    return { turno, che, testo: s.testo, nota: s.nota ?? null };
  }
  /** Domanda per un membro del gruppo, con il valore del campo a cui si riferisce. */
  domanda(n: Nota, prima = ""): Omit<Fuoco, "risposta"> | null {
    const altri = this.p.compagni.brigata().filter((x) => x.file !== n.file),
      compagno = pesca(altri)?.nome ?? "";
    const d = pescaDomanda(pertinenti(n.fm.genere === "giocante" ? DOMANDE : AI_COMPAGNI, n.fm, compagno), prima);
    if (!d) return null;
    const c = this.p.config.tipo(n.tipo)?.campi.find((x) => x.chiave === d.se);
    return { chiedi: d.chiedi, contesto: c ? `${c.etichetta}: ${leggibile(c, n.fm[c.chiave])}` : "" };
  }
  /** Applica il riposo, annota la notte nella sessione e propone l'avanzamento di un giorno. */
  async concludi(x: {
    guardia: Record<string, number>;
    notte: Notte | null;
    fuochi: { nota: Nota; f: Fuoco }[];
    riposano: Nota[];
  }) {
    const { annulla, esagoni, indice, qui, sessioni, tempo } = this.p;
    const s = indice.ultimaSessione(),
      luogo = qui.luogo();
    const nomi = (t: number) =>
      this.p.compagni
        .brigata()
        .filter((n) => x.guardia[n.file.path] === t)
        .map((n) => n.nome)
        .join(", ");
    const { notte: n } = x;
    const fatto = !n
      ? ""
      : n.che
        ? ` ${NOMI[n.che]}, turno ${n.turno}${nomi(n.turno) ? ` (${nomi(n.turno)})` : ""}${n.nota ? `, [[${n.nota.nome}]]` : ""}: ${n.testo}`
        : ` ${n.testo}`;
    await annulla.insieme(async () => {
      for (const chi of x.riposano) await riposa(this.p, chi);
      if (s) {
        await sessioni.annota(s, `**Accampamento**${luogo ? ` a [[${luogo.nome}]]` : ""}.${fatto}`);
        for (const { nota, f } of x.fuochi)
          if (f.risposta.trim())
            await sessioni.annota(s, `[[${nota.nome}]]: intorno al fuoco, ${f.risposta.trim().replace(/\.$/, "")}.`);
      }
      await esagoni.riposo();
    });
    if (tempo.oggi() !== null) tempo.chiedi(1, "Il gruppo ha passato la notte nell'accampamento.");
  }
}
