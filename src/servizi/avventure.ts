// AVVENTURE: quale si gioca, che cosa ne fa parte, e come si chiude.
import { aChePunto, CHIUSE, FINITE, nomeDaFrase } from "../cuore/avventure";
import { leggiRighe, scriviRiga } from "../cuore/meccaniche";
import { numero, testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "./indice";

export class Avventure {
  constructor(private p: Nucleo) {}

  inCorso(): Nota[] {
    return this.p.indice.alTavolo("avventura").filter((n) => n.fm.stato === "in corso");
  }
  di(n: Nota): Nota | null {
    return this.p.qui.verso(n, "avventura")[0] ?? null;
  }
  missioni(n: Nota): Nota[] {
    return this.p.qui
      .verso(n, "avventura", true)
      .filter((x) => x.tipo === "missione")
      .sort((a, b) => a.file.stat.ctime - b.file.stat.ctime);
  }
  sessioni(n: Nota): Nota[] {
    return this.p.qui
      .verso(n, "avventura", true)
      .filter((x) => x.tipo === "sessione")
      .sort((a, b) => (numero(a.fm.numero) ?? 0) - (numero(b.fm.numero) ?? 0));
  }
  punto(n: Nota): string {
    return aChePunto(this.missioni(n).map((x) => x.fm.status));
  }
  /** Tutte le sue missioni sono chiuse: è il momento di dire com'è finita. */
  daChiudere(n: Nota): boolean {
    const sue = this.missioni(n);
    return n.fm.stato === "in corso" && sue.length > 0 && sue.every((x) => CHIUSE.includes(testo(x.fm.status)));
  }
  finita = (n: Nota | null): boolean => !!n && FINITE.includes(testo(n.fm.stato));

  comincia(n: Nota) {
    return this.p.note.cambiaFm(n.file, (fm) => void (fm.stato = "in corso"));
  }
  /** Com'è andata resta scritto nell'avventura e, se ci si è giocato, negli appunti dell'ultima sessione. */
  concludi(n: Nota, esito: string, stato: "conclusa" | "abbandonata" = "conclusa") {
    const ultima = this.sessioni(n).at(-1);
    return this.p.annulla.insieme(async () => {
      await this.p.note.cambiaFm(n.file, (fm) => {
        fm.stato = stato;
        if (esito) fm.esito = esito;
        const finali = leggiRighe(fm.finali);
        if (finali.some((r) => r.testo === esito))
          fm.finali = finali.map((r) => scriviRiga({ ...r, fatta: r.fatta || r.testo === esito }));
      });
      if (ultima && stato === "conclusa")
        await this.p.sessioni.annota(ultima, `Si conclude [[${n.nome}]]${esito && `: ${esito}`}`);
    });
  }

  /** Quello che una missione o un'avventura lascia dietro di sé diventa un evento del mondo, coi suoi legami. */
  async neNasce(da: Nota, frase: string): Promise<Nota | null> {
    const { note, legami, config, dati, annulla } = this.p,
      relazione = config.modello.relazioni.find((r) => r.id === "causa");
    let nato: Nota | null = null;
    await annulla.insieme(async () => {
      const f = await note.crea("evento", nomeDaFrase(frase), {
        genere: "fatto",
        in_breve: frase,
        ...(dati.oggi && { quando: dati.oggi }),
        ...(da.fm.si_trova_in ? { si_trova_in: da.fm.si_trova_in } : {}),
      });
      if (!f || !relazione) return;
      nato = { file: f, nome: f.basename, tipo: "evento", fm: {} };
      await legami.lega(da, nato, { relazione, inversa: false });
    });
    return nato;
  }
  nati = (n: Nota): Nota[] => this.p.qui.verso(n, "causa").filter((x) => x.tipo === "evento");
}
