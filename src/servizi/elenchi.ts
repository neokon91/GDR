// ELENCHI: le note che rispondono a un filtro. Lo stesso filtro sta nella gestione del mondo, fra quelli salvati, o in un
// blocco `gdr-elenco` dentro una nota.
import { Notice, type TFile } from "obsidian";
import { stringify } from "yaml";
import {
  COMUNI,
  criteri,
  INVERSA,
  leggiFiltro,
  passa,
  QUESTA,
  scriviFiltro,
  soddisfa,
  type Criterio,
  type Filtro,
  type Guardata,
} from "../cuore/filtro";
import { leggibile, senzaLink } from "../cuore/modello";
import { cambiaLink } from "../cuore/rinomina";
import { numero, perNome, testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "./indice";

export type FiltroSalvato = { nome: string; filtro: Filtro };

export class Elenchi {
  constructor(private p: Nucleo) {}

  /** Su che cosa si può filtrare: senza un tipo, solo ciò che hanno tutte le note. */
  criteri(tipo: string): Criterio[] {
    const { modello, modulo } = this.p.config,
      t = this.p.config.tipo(tipo);
    return criteri(
      t?.id ?? "",
      t?.campi ?? [],
      (t && modulo?.campi[t.id]) || [],
      modello.relazioni,
      t ? t.profili.map((x) => x.nome) : [],
    );
  }
  private guardata(n: Nota): Guardata {
    const { indice, profili, qui, config } = this.p,
      legami: Record<string, string[]> = {};
    for (const l of indice.legami(n)) {
      if (l.finito || !l.altra) continue;
      (legami[(l.inversa ? INVERSA : "") + l.relazione.id] ??= []).push(l.altra.file.path);
    }
    return {
      dati: { ...qui.numeri(n), ...n.fm },
      etichette: profili.di(n).map((e) => e.nome),
      legami,
      catene: (id) => {
        const r = config.modello.relazioni.find((x) => x.id === id);
        return r ? indice.catena(n, r).map((x) => x.file.path) : [];
      },
    };
  }
  /** Le risposte già date, finché il mondo non cambia: la gestione le chiede tutte a ogni disegno. */
  private date = new Map<string, Nota[]>();
  private lettura = -1;
  /** Le note che passano, in ordine. `da`: la nota in cui sta il blocco. */
  note(f: Filtro, da = ""): Nota[] {
    const { lettura } = this.p.indice;
    if (lettura !== this.lettura) this.date.clear();
    this.lettura = lettura;
    const chiave = JSON.stringify([f, da]),
      gia = this.date.get(chiave);
    if (gia) return gia;
    const trovate = this.trova(f, da);
    this.date.set(chiave, trovate);
    return trovate;
  }
  private trova(f: Filtro, da: string): Nota[] {
    const { indice, note } = this.p,
      cc = new Map(this.criteri(f.tipo).map((c) => [c.chiave, c]));
    const altroCapo = (v: string) => (v === QUESTA ? da : (note.risolvi(v, da)?.path ?? ""));
    // Di un campo che non c'è più non si sa niente: la condizione non passa, e si vede che qualcosa non torna.
    const mete = new Map(f.dove.map((x) => [x, cc.get(x.campo)?.specie === "legame" ? altroCapo(x.valore) : ""]));
    const passate = indice.tutte().filter((n) => {
      if (n.altrui || (f.tipo ? n.tipo !== f.tipo : n.tipo === "mondo")) return false;
      const g = this.guardata(n);
      return passa(f.dove, (x) => {
        const c = cc.get(x.campo);
        return !!c && soddisfa(g, c, x, mete.get(x));
      });
    });
    const c = cc.get(f.ordina),
      verso = f.rovescia ? -1 : 1;
    if (!c) return passate.sort((a, b) => verso * perNome(a, b));
    const vale = new Map(passate.map((n) => [n, this.peso(n, c)]));
    // Chi non ha il valore sta in fondo, in un verso e nell'altro.
    return passate.sort((a, b) => {
      const x = vale.get(a)!,
        y = vale.get(b)!;
      if (x === "" || y === "") return x === y ? perNome(a, b) : x === "" ? 1 : -1;
      const n =
        typeof x === "number" && typeof y === "number"
          ? x - y
          : String(x).localeCompare(String(y), "it", { numeric: true });
      return verso * n || perNome(a, b);
    });
  }
  private peso(n: Nota, c: Criterio): number | string {
    const v = c.campo ? { ...this.p.qui.numeri(n), ...n.fm }[c.chiave] : undefined;
    if (c.specie === "numero") return numero(v) ?? "";
    if (c.specie === "grado") {
      const i = c.opzioni.findIndex((o) => o.valore === testo(v));
      return i < 0 ? "" : i;
    }
    return senzaLink(this.valore(n, c));
  }
  /** Quello che si legge in una colonna, coi collegamenti fra parentesi quadre. */
  valore(n: Nota, c: Criterio): string {
    const { indice, profili, qui, note } = this.p;
    if (c.specie === "legame")
      return indice
        .legami(n)
        .flatMap((l) =>
          l.altra &&
          !l.finito &&
          (c.chiave === COMUNI.legame || (l.inversa ? INVERSA : "") + l.relazione.id === c.chiave)
            ? [note.link(l.altra.file, n.file.path)]
            : [],
        )
        .join(", ");
    if (c.chiave === COMUNI.etichetta)
      return profili
        .di(n)
        .map((e) => e.nome)
        .join(", ");
    if (c.chiave === COMUNI.svelata) return n.fm.svelata === true ? "sì" : "";
    return c.campo ? leggibile(c.campo, { ...qui.numeri(n), ...n.fm }[c.chiave]) : "";
  }

  // --- Salvati ---
  get salvati(): FiltroSalvato[] {
    return this.p.dati.filtri.map((x) => ({
      nome: x.nome,
      filtro: leggiFiltro(x.filtro as unknown as Record<string, unknown>),
    }));
  }
  /** Con lo stesso nome prende il posto di quello di prima. */
  async salva(nome: string, filtro: Filtro) {
    const altri = this.p.dati.filtri.filter((x) => x.nome !== nome);
    this.p.dati.filtri = [...altri, { nome, filtro }].sort(perNome);
    await this.p.salva();
  }
  async togli(nome: string) {
    this.p.dati.filtri = this.p.dati.filtri.filter((x) => x.nome !== nome);
    await this.p.salva();
  }
  /** Quello che si mostra di solito per un tipo: che cos'è e, se si può, dove sta. */
  nuovo(tipo = ""): Filtro {
    const chiavi = new Set(this.criteri(tipo).map((c) => c.chiave));
    return {
      tipo,
      dove: [],
      mostra: [tipo === "personaggio" ? "ruolo" : "genere", "si_trova_in", "ha_sede_in"]
        .filter((k) => chiavi.has(k))
        .slice(0, 2),
      ordina: "",
      rovescia: false,
    };
  }

  /** Il punto di partenza dentro una nota: chi è legato a lei. */
  legateA(nota: Nota): Filtro {
    const f = this.nuovo("personaggio"),
      qui = { luogo: "si_trova_in", fazione: "fa_parte_di" }[nota.tipo as string];
    return {
      ...f,
      dove: [{ campo: qui ?? COMUNI.legame, come: qui === "si_trova_in" ? "dentro" : "uguale", valore: QUESTA }],
      mostra: f.mostra.filter((k) => k !== qui),
    };
  }

  // --- Nelle note ---
  blocco = (f: Filtro): string => `\`\`\`gdr-elenco\n${stringify(scriviFiltro(f), { lineWidth: 0 })}\`\`\`\n`;
  /** Al posto del blocco che contiene `corpo`: una nota può averne più d'uno. */
  async riscrivi(path: string, corpo: string, f: Filtro) {
    const file = this.p.note.file(path);
    if (!file) return;
    let prima = "",
      dopo = "";
    await this.p.app.vault.process(file, (t) => {
      const vecchio = ["\n", ""].map((x) => `\`\`\`gdr-elenco\n${corpo}${x}\`\`\``).find((x) => t.includes(x));
      prima = dopo = t;
      if (vecchio) dopo = t.replace(vecchio, () => this.blocco(f).trimEnd());
      return dopo;
    });
    if (prima === dopo) return;
    this.p.annulla.testo(file, prima, dopo);
  }
  /** Una nota rinominata lo è anche nei filtri salvati. Lo dice la manutenzione, che fa lo stesso coi blocchi. */
  async rinominate(cambia: (dove: string) => string | null) {
    let cambiato = false;
    for (const { filtro } of this.p.dati.filtri)
      for (const x of filtro.dove) {
        const nuovo = cambiaLink(x.valore, cambia);
        if (nuovo === x.valore) continue;
        x.valore = nuovo;
        cambiato = true;
      }
    if (cambiato) await this.p.salva();
  }
  /** In fondo al testo della nota, prima dei legami. */
  async inserisci(file: TFile, f: Filtro) {
    const nuovo = this.blocco(f);
    await this.p.note.cambiaTesto(file.path, (t) => {
      const i = t.lastIndexOf("```gdr-legami");
      return i < 0 ? `${t.trimEnd()}\n\n${nuovo}` : `${t.slice(0, i).trimEnd()}\n\n${nuovo}\n${t.slice(i)}`;
    });
    new Notice(`Elenco aggiunto a «${file.basename}».`);
  }
}
