/** @file Gestione della reputazione. Ogni variazione è proposta e applicata solo dopo conferma. */
import type { IdRelazione } from "../cuore/entita";
import { ricorda } from "../cuore/meccaniche";
import { atteggiamento, muovi, riflesso, type Appartenenza, type Atteggiamento } from "../cuore/reputazione";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "./indice";

/** Relazioni che trasmettono l'atteggiamento, dalla più stretta. */
const VIE = [
  { id: "guida", peso: 5, come: "guida" },
  { id: "fa_parte_di", peso: 4, come: "fa parte di" },
  { id: "serve", peso: 3, come: "serve" },
  { id: "appartiene_a", peso: 2, come: "appartiene a" },
  { id: "si_trova_in", peso: 1, come: "vive a" },
] satisfies { id: IdRelazione; peso: number; come: string }[];
export type Proposta = { nota: Nota; da: string; a: string; perche: string };

export class Reputazioni {
  constructor(private p: Nucleo) {}

  /** Atteggiamento verso il gruppo, proprio o ereditato. */
  di(n: Nota): Atteggiamento<Nota> {
    return atteggiamento(testo(n.fm.atteggiamento), this.gruppi(n));
  }
  private gruppi(n: Nota): Appartenenza<Nota>[] {
    // Sono esclusi i personaggi giocanti; una città non eredita dalla regione.
    if (n.fm.genere === "giocante" || !["personaggio", "creatura", "fazione"].includes(n.tipo)) return [];
    return VIE.flatMap(({ id, peso, come }) =>
      n.tipo === "fazione" && id === "si_trova_in"
        ? []
        : this.p.qui.verso(n, id).flatMap((g) => {
            const valore = testo(g.fm.atteggiamento) || (g.tipo === "fazione" ? this.sopra(g) : "");
            return valore && g.fm.genere !== "giocante" ? [{ nota: g, peso, come, valore }] : [];
          }),
    );
  }
  /** Una divisione eredita dalla fazione superiore. */
  private sopra(n: Nota): string {
    const r = this.p.config.modello.relazioni.find((x) => x.id === "fa_parte_di");
    return r
      ? (this.p.indice
          .catena(n, r)
          .map((x) => testo(x.fm.atteggiamento))
          .find(Boolean) ?? "")
      : "";
  }

  /** Note influenzate da una variazione della reputazione. */
  onde(n: Nota, verso: 1 | -1): Proposta[] {
    const visti = new Set([n.file.path]);
    return this.p.indice.legami(n).flatMap((l) => {
      const x = l.altra,
        v = riflesso(l.relazione.id, verso);
      if (!x || l.finito || !v || visti.has(x.file.path) || x.fm.genere === "giocante") return [];
      // I membri privi di atteggiamento proprio seguono automaticamente quello del gruppo.
      const suo = testo(x.fm.atteggiamento);
      if (["fa_parte_di", "serve"].includes(l.relazione.id) && (l.inversa || !suo)) return [];
      if (!["fazione", "personaggio", "luogo"].includes(x.tipo)) return [];
      visti.add(x.file.path);
      const a = muovi(suo, v);
      return a === suo ? [] : [{ nota: x, da: suo || "neutrale", a, perche: `${l.etichetta.toLowerCase()} ${n.nome}` }];
    });
  }
  /** Aggiorna gli atteggiamenti e registra data e motivo. */
  async cambia(n: Nota, a: string, perche: string) {
    const { campagne, note, tempo, annulla } = this.p;
    const prima = testo(n.fm.atteggiamento) || "neutrale";
    if (prima === a) return;
    await annulla.insieme(async () => {
      await campagne.segna(n, "atteggiamento", a);
      const dove = campagne.attiva()?.file ?? n.file,
        chi = dove === n.file ? "" : `${note.link(n.file, dove.path)} `;
      await note.cambiaFm(dove, (fm) =>
        ricorda(fm, tempo.adesso(), `${chi}da ${prima} a ${a}${perche ? `, ${perche}` : ""}`),
      );
    });
  }
  muovi(n: Nota, verso: 1 | -1, perche: string) {
    return this.cambia(n, muovi(testo(n.fm.atteggiamento), verso), perche);
  }
}
