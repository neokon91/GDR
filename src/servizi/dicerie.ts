/** @file Creazione di una diceria a partire da una missione, con la scelta di chi la racconta. */
import { parse } from "yaml";
import { Notice } from "obsidian";
import DICERIE from "../../dati/dicerie.yaml";
import { adatte } from "../cuore/assi";
import { voci } from "../cuore/dicerie";
import { senzaLink } from "../cuore/modello";
import { finitoDavvero } from "../cuore/conseguenze";
import { lista, testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "./indice";

const MODELLI = lista(parse(DICERIE)).map(testo);

export class Dicerie {
  constructor(private p: Nucleo) {}

  voci(m: Nota): string[] {
    const { qui, note } = this.p,
      primo = (id: "affidata_da" | "si_trova_in" | "contro") => {
        const n = qui.verso(m, id)[0];
        return n && note.link(n.file, "");
      },
      noto = {
        committente: primo("affidata_da"),
        luogo: primo("si_trova_in"),
        avversario: primo("contro"),
        ricompensa: testo(m.fm.rewards),
      };
    return [...new Set(voci(adatte(MODELLI, this.p.qui.tono()), noto))];
  }
  /** Possibili fonti: personaggi vicini al gruppo o al luogo, esclusi committenti e avversari. */
  bocche(m: Nota): Nota[] {
    const { qui, indice } = this.p,
      fuori = new Set([...qui.verso(m, "affidata_da"), ...qui.verso(m, "contro")]),
      vicini = qui.intorno("personaggio"),
      la = qui.verso(m, "si_trova_in").flatMap((l) => qui.verso(l, "si_trova_in", true)),
      tutti = vicini.length + la.length ? [...vicini, ...la] : indice.diTipo("personaggio");
    return [...new Set(tutti)].filter(
      (n) =>
        n.tipo === "personaggio" &&
        n.fm.genere !== "giocante" &&
        !n.altrui &&
        !fuori.has(n) &&
        !finitoDavvero(n.fm.stato),
    );
  }
  async crea(m: Nota, che: string, chi: Nota | null) {
    const { note, annulla, qui, indice } = this.p,
      dove = (chi && qui.verso(chi, "si_trova_in")[0]) ?? qui.luogo(),
      detta = che.trim();
    if (!detta) return;
    // Il nome della missione è omesso, perché può rivelarne lo sviluppo.
    const libero = (nome: string, i = 1): string => {
      const x = i === 1 ? nome : `${nome} ${i}`;
      return indice.tutte().some((n) => n.nome === x) ? libero(nome, i + 1) : x;
    };
    const nome = libero(chi ? `Si dice, da ${chi.nome}` : "Si dice in giro");
    await annulla.insieme(async () => {
      const f = await note.crea("indizio", nome, {
        genere: "voce",
        contenuto: detta,
        in_breve: senzaLink(detta),
        porta_a: [note.link(m.file, "")],
        ...(dove && { si_trova_in: [note.link(dove.file, "")] }),
      });
      if (f && chi)
        await note.cambiaFm(chi.file, (fm) => {
          fm.conosce = [...lista(fm.conosce), note.link(f, chi.file.path)];
        });
    });
    new Notice(`Diceria aggiunta${chi ? `, nota a ${chi.nome}` : ""}.`);
  }
}
