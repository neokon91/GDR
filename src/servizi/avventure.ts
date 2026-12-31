/** @file Gestione delle avventure: selezione, contenuto e conclusione. */
import { aChePunto, CHIUSE, FINITE, nomeDaFrase } from "../cuore/avventure";
import { leggiRighe, scriviRiga } from "../cuore/meccaniche";
import { numero, testo } from "../cuore/valori";
import type Nucleo from "../main";
import { citati } from "../cuore/meccaniche";
import { conIndizio, conNota, eLibera, senzaNota, trama, type Nodo, type Trama } from "../cuore/trama";
import type { Nota } from "./indice";

/** Scena dello schema: testo, nota di origine e note citate. */
export type Scena = Nodo & { testo: string; di: Nota; note: Nota[] };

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
    return aChePunto(
      this.missioni(n)
        .filter((x) => this.p.missioni.sorte(x) !== "persa")
        .map((x) => x.fm.status),
    );
  }
  /** Indica se tutte le missioni sono concluse. */
  daChiudere(n: Nota): boolean {
    // Le missioni non più raggiungibili non impediscono la conclusione.
    const sue = this.missioni(n).filter((x) => this.p.missioni.sorte(x) !== "persa");
    return n.fm.stato === "in corso" && sue.length > 0 && sue.every((x) => CHIUSE.includes(testo(x.fm.status)));
  }
  /** Indica se tutte le scene sono state giocate, anche con missioni aperte. */
  giocata(n: Nota): boolean {
    const sue = leggiRighe(n.fm.scene);
    return this.daChiudere(n) || (n.fm.stato === "in corso" && sue.length > 0 && sue.every((r) => r.fatta));
  }
  /** Avventure pronte e non iniziate, in ordine di creazione. */
  prossime = (): Nota[] =>
    this.p.indice
      .alTavolo("avventura")
      // Indica se l'avventura ha scene o missioni.
      .filter(
        (n) =>
          this.daCominciare(n) &&
          (leggiRighe(n.fm.scene).length > 0 || this.p.indice.legami(n).some((l) => l.altra?.tipo === "missione")),
      )
      .sort((a, b) => a.file.stat.ctime - b.file.stat.ctime);
  finita = (n: Nota | null): boolean => !!n && FINITE.includes(testo(n.fm.stato));

  daCominciare = (n: Nota | null): n is Nota => !!n && ["", "in preparazione"].includes(testo(n.fm.stato));

  comincia(n: Nota) {
    return this.p.note.cambiaFm(n.file, (fm) => void (fm.stato = "in corso"));
  }
  /** L'esito è scritto nell'avventura e negli appunti dell'ultima sessione. */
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

  // --- Schema delle scene e degli indizi ---
  /** Scene dell'avventura seguite da quelle delle missioni. Una missione priva di scene è considerata una scena. */
  scene(n: Nota): Scena[] {
    const { note, indice, qui } = this.p;
    const di = (x: Nota): Scena[] =>
      leggiRighe(x.fm.scene).map((r, i) => {
        const nomina = [
          ...new Set(
            citati(r.testo).flatMap((l) => {
              const f = note.risolvi(l, x.file.path),
                y = f && indice.nota(f.path);
              return y && y.fm.genere !== "giocante" ? [y] : [];
            }),
          ),
        ];
        return {
          id: `${x.file.path}#${i}`,
          testo: senzaNota(r.testo),
          di: x,
          note: nomina.filter((y) => y.tipo !== "indizio"),
          tappe: nomina.filter((y) => y.tipo !== "indizio").map((y) => y.file.path),
          indizi: nomina.filter((y) => y.tipo === "indizio").map((y) => y.file.path),
          fatta: r.fatta,
          libera: eLibera(r.testo),
        };
      });
    if (n.tipo !== "avventura") return di(n);
    const proprie = di(n);
    return [
      ...proprie,
      ...this.missioni(n).flatMap((m): Scena[] => {
        const sue = di(m);
        // Un indizio sulla missione conduce alla sua prima scena.
        if (sue.length) return sue.map((s, i) => (i ? s : { ...s, tappe: [...s.tappe, m.file.path] }));
        // Se l'avventura ha scene proprie, una missione è inclusa solo se raggiunta da un indizio.
        if (proprie.length && !qui.verso(m, "porta_a", true).length) return [];
        const dove = qui.verso(m, "si_trova_in");
        return [
          {
            id: m.file.path,
            testo: note.link(m.file, n.file.path),
            di: m,
            note: [m, ...dove],
            tappe: [m, ...dove].map((x) => x.file.path),
            indizi: [],
            fatta: CHIUSE.includes(testo(m.fm.status)),
            libera: false,
          },
        ];
      }),
    ];
  }
  schema(n: Nota): Trama & { scene: Scena[] } {
    const { indice, note, qui } = this.p,
      scene = this.scene(n),
      vie: [string, string][] = [];
    for (const l of new Map(scene.flatMap((s) => s.note).map((x) => [x.file.path, x])).values()) {
      if (l.tipo !== "luogo") continue;
      for (const x of qui.verso(l, "collega")) vie.push([l.file.path, x.file.path]);
      for (const x of qui.verso(l, "si_trova_in")) vie.push([x.file.path, l.file.path]);
    }
    const fili = indice.alTavolo("indizio").map((x) => {
      const porta = qui.verso(x, "porta_a");
      return {
        id: x.file.path,
        svelato: x.fm.svelato === true,
        // Il campo «Dove» può indicare anche un personaggio.
        trovato: [
          ...qui.verso(x, "si_trova_in").map((y) => y.file.path),
          ...citati(testo(x.fm.dove)).flatMap((l) => note.risolvi(l, x.file.path)?.path ?? []),
        ],
        // Un indizio che rimanda a un altro conduce alla posizione di quest'ultimo.
        porta: porta.flatMap((y) => [
          y.file.path,
          ...(y.tipo === "indizio" ? qui.verso(y, "si_trova_in").map((z) => z.file.path) : []),
        ]),
      };
    });
    return { ...trama(scene, fili, vie), scene };
  }
  /** Numero di scene irraggiungibili. */
  isolate(n: Nota): number {
    if (n.tipo !== "avventura" || this.finita(n)) return 0;
    const s = this.schema(n);
    return s.isolate.length + s.lontane.length;
  }
  /** Modifica il testo di una scena nella nota di origine. */
  async cambiaScena(s: Scena, nuovo: (t: string) => string) {
    await this.p.note.cambiaFm(s.di.file, (fm) => {
      fm.scene = leggiRighe(fm.scene).map((r) =>
        scriviRiga(senzaNota(r.testo) === s.testo ? { ...r, testo: nuovo(r.testo) } : r),
      );
    });
    await this.p.scene.rinomina(s.di.file, s.testo, nuovo(s.testo));
  }
  succedeComunque = (s: Scena, si: boolean) => this.cambiaScena(s, (t) => conNota(t, si));
  /** Crea un indizio che conduce a una scena, tramite la prima nota citata. */
  async portaA(indizio: Nota, s: Scena) {
    const relazione = this.p.config.modello.relazioni.find((r) => r.id === "porta_a"),
      meta = s.note.find((x) => relazione?.a.includes(x.tipo));
    if (meta && relazione) await this.p.legami.lega(indizio, meta, { relazione, inversa: false });
  }
  /** Posizione dell'indizio: luogo della scena o scena stessa. */
  async siTrova(indizio: Nota, s: Scena) {
    const relazione = this.p.config.modello.relazioni.find((r) => r.id === "si_trova_in"),
      luogo = s.note.find((x) => x.tipo === "luogo"),
      soloQui = luogo && this.scene(s.di).filter((x) => x.tappe.includes(luogo.file.path)).length === 1;
    if (relazione && luogo) await this.p.legami.lega(indizio, luogo, { relazione, inversa: false });
    // Con più scene nello stesso luogo, l'annotazione identifica quella corretta.
    if (!soloQui && s.id !== s.di.file.path)
      await this.cambiaScena(s, (t) => conIndizio(t, this.p.note.link(indizio.file, s.di.file.path)));
  }

  /** Converte le conseguenze di una missione o avventura in un evento del mondo. */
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
