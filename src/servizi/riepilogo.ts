// RIEPILOGO DEL MASTER: raccoglie quello che serve a una sessione e scrive la pagina da stampare.
import { Notice } from "obsidian";
import { salienti } from "../cuore/assi";
import { leggiBlocco } from "../cuore/blocchi";
import { leggiGioco } from "../cuore/gioco";
import { inCorsoOra, leggiRighe, prossimaRitorsione } from "../cuore/meccaniche";
import { rendi } from "../cuore/modelli";
import { leggibile, nomeFile } from "../cuore/modello";
import { riepilogo, type Persona } from "../cuore/riepilogo";
import { combattenti } from "../cuore/scontro";
import { voci } from "../cuore/sessione";
import { prossimo } from "../cuore/tempo";
import { numero, pieno, testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "./indice";

const CARTELLA = "Riepiloghi";
/** Quello che si cerca di una nota mentre si gioca. */
const DI_CHI = [
  "in_breve",
  "modi",
  "istinto",
  "frase",
  "vuole",
  "sa",
  "convince",
  "irrita",
  "comportamento",
  "tattica",
];
const DI_TUTTI = [...DI_CHI, "saldezza", "debolezza", "obiettivo", "metodi"];
const DEL_LUOGO = ["in_breve", "atmosfera", "tensione", "minaccia", "reazione", "servizi"];
const DEL_GRUPPO = ["giocatore", "sospeso", "interessi", "affetti"];

export class Riepiloghi {
  constructor(private p: Nucleo) {}

  async genera(sessione: Nota | null = this.p.indice.ultimaSessione(), apri = true): Promise<string | null> {
    const { app, dati, indice, tempo, scontri } = this.p;
    if (!sessione) {
      new Notice("Prepara prima una sessione: il riepilogo parte da lì.");
      return null;
    }
    const d = await this.blocco(sessione, "sessione");
    if (!d) return null;
    const inGioco = indice
      .legami(sessione)
      .flatMap((l) => (l.relazione.id === "in_gioco" && !l.inversa && l.altra ? [l.altra] : []));
    const pronti = scontri.pronti(sessione);
    const nelloScontro = new Map<Nota, string>();
    for (const n of pronti) {
      const chi = combattenti((await this.blocco(n, "scontro")) ?? {});
      nelloScontro.set(n, chi.map((c) => (c.quanti === "1" ? c.nome : `${c.nome} ×${c.quanti}`)).join(", "));
    }
    // Chi combatte serve quanto chi è stato messo fra le note utili.
    const combattono = pronti
      .filter((n) => inGioco.includes(n))
      .flatMap((n) => indice.legami(n).flatMap((l) => (l.relazione.id === "partecipa" && l.altra ? [l.altra] : [])));
    const inScena = [...new Set([...inGioco, ...combattono])].filter(
      (n) => ["personaggio", "creatura", "fazione"].includes(n.tipo) && n.fm.genere !== "giocante",
    );
    const attive = indice.alTavolo("missione").filter((n) => n.fm.status === "active");
    const muove = [
      ...tempo.daSeguire().flatMap(({ nota, orologio: o }) => {
        const poi = prossimo(o, nota.fm);
        return [{ nome: nota.nome, cosa: `${o.passi} di ${o.totali}${poi && `, poi: ${poi}`}` }];
      }),
      ...indice.tutte().flatMap((n) => {
        const colpo = prossimaRitorsione(n.fm);
        return colpo && this.p.sessioni.contro(n) ? [{ nome: n.nome, cosa: `se provocata: ${colpo}` }] : [];
      }),
      ...inGioco.flatMap((n) => {
        const cosa = n.tipo === "fazione" && inCorsoOra(n.fm);
        return cosa ? [{ nome: n.nome, cosa: `lavora a: ${cosa}` }] : [];
      }),
    ];
    const pagina = riepilogo({
      titolo: sessione.nome,
      mondo: dati.mondo,
      quando: testo(sessione.fm.quando) || dati.oggi,
      apertura: testo(d.apertura),
      scene: voci(d.scene, "fatta").flatMap((v) => (v.si ? [] : [v.testo])),
      segreti: voci(d.segreti, "svelato").flatMap((v) => (v.si ? [] : [v.testo])),
      indizi: inGioco
        .filter((n) => n.tipo === "indizio" && n.fm.svelato !== true)
        .map((n) => ({ nome: n.nome, dice: testo(n.fm.in_breve), dove: testo(n.fm.dove) })),
      missioni: attive.map((n) => ({
        nome: n.nome,
        righe: [
          testo(n.fm.obiettivo),
          ...leggiRighe(n.fm.rivelazioni).flatMap((r) => (r.fatta ? [] : [this.rivelazione(r.testo, n)])),
          ...leggiRighe(n.fm.domande).flatMap((r) => (r.fatta ? [] : [r.testo])),
        ].filter(Boolean),
      })),
      muove,
      scontri: pronti.map((n) => ({ nome: n.nome, chi: nelloScontro.get(n) ?? "" })),
      luoghi: inGioco.filter((n) => n.tipo === "luogo").map((n) => this.persona(n, DEL_LUOGO)),
      inScena: inScena.map((n) => this.persona(n, DI_TUTTI)),
      gruppo: indice.gruppo().map((n) => this.persona(n, DEL_GRUPPO)),
    });
    await this.p.note.cartella(CARTELLA);
    const path = `${CARTELLA}/${nomeFile(sessione.nome)} - per il master.html`;
    await app.vault.adapter.write(path, pagina);
    new Notice(
      `Riepilogo pronto: «${path}», nella cartella del vault. Contiene i segreti: non mandarlo ai giocatori.`,
      8000,
    );
    if (apri) (app as unknown as { openWithDefaultApp?: (p: string) => void }).openWithDefaultApp?.(path);
    return path;
  }

  /** La conclusione, e a parte gli indizi che ci portano. */
  private rivelazione(frase: string, n: Nota): string {
    const indizi = this.p.indice.indiziIn(frase, n.file.path).map((x) => x.nome);
    const sola = frase.replace(/\s*\[\[[^\]]+\]\]/g, (l) => (this.p.indice.indiziIn(l, n.file.path).length ? "" : l));
    return `Da capire: ${sola.trim()}${indizi.length ? ` (${indizi.join(", ")})` : " (nessun indizio)"}`;
  }
  private async blocco(n: Nota, nome: string): Promise<Dati | null> {
    try {
      return leggiBlocco(await this.p.app.vault.cachedRead(n.file), nome) ?? {};
    } catch {
      new Notice(`Non riesco a leggere «${n.nome}»: il suo blocco ha un errore di scrittura.`);
      return null;
    }
  }
  private persona(n: Nota, chiavi: string[]): Persona {
    const { modulo } = this.p.config,
      tipo = this.p.config.tipo(n.tipo),
      scheda = modulo?.schede[n.tipo],
      valori = modulo ? leggiGioco(n.fm, modulo, n.tipo) : {};
    return {
      nome: n.nome,
      che: [testo(n.fm.ruolo) || testo(n.fm.genere) || tipo?.nome].filter(Boolean).join(""),
      tratti: salienti(tipo?.campi ?? [], n.fm).join(", "),
      righe: chiavi.flatMap((k): [string, string][] => {
        const c = tipo?.campi.find((c) => c.chiave === k),
          v = c && (c.tipo === "numero" ? String(numero(n.fm[k]) ?? "") : leggibile(c, n.fm[k]));
        return c && v ? [[c.etichetta, v]] : [];
      }),
      numeri: scheda && Object.values(valori).some(pieno) ? rendi(scheda, valori) : "",
    };
  }
}
