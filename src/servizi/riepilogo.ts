// RIEPILOGO DEL MASTER: raccoglie quello che serve a una sessione e scrive la pagina da stampare.
import type { IdRelazione } from "../cuore/entita";
import { Notice } from "obsidian";
import { salienti } from "../cuore/assi";
import { leggiBlocco } from "../cuore/blocchi";
import { inCorsoOra, leggiRighe, prossimaRitorsione } from "../cuore/meccaniche";
import { rendi } from "../cuore/modelli";
import { leggibile, nomeFile } from "../cuore/modello";
import { copione, riepilogo, type Persona } from "../cuore/riepilogo";
import { combattenti } from "../cuore/scontro";
import { voci } from "../cuore/sessione";
import { stanze } from "../cuore/stanze";
import { diScena } from "../cuore/scene";
import { senzaIndizi } from "../cuore/trama";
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

const schierati = (d: Dati) =>
  combattenti(d)
    .map((c) => (c.quanti === "1" ? c.nome : `${c.nome} ×${c.quanti}`))
    .join(", ");

export class Riepiloghi {
  constructor(private p: Nucleo) {}

  async genera(sessione: Nota | null = this.p.indice.ultimaSessione(), apri = true): Promise<string | null> {
    const { dati, indice, tempo, scontri } = this.p;
    if (!sessione) {
      new Notice("Prepara prima una sessione: la stampa parte da lì.");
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
      nelloScontro.set(n, schierati((await this.blocco(n, "scontro")) ?? {}));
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
    return this.scrivi(sessione.nome, pagina, apri);
  }

  /** Un'avventura coi suoi: missioni, chi le ostacola, dove si svolgono, e quello che c'è da scoprire. */
  async avventura(a: Nota, apri = true): Promise<string | null> {
    const { avventure, qui, dati, config } = this.p,
      missioni = avventure.missioni(a),
      schema = avventure.schema(a),
      tutte = [a, ...missioni];
    const legate = (id: IdRelazione, inversa = false) => [...new Set(tutte.flatMap((n) => qui.verso(n, id, inversa)))];
    const campo = (n: Nota, k: string): [string, string][] => {
      const c = config.tipo(n.tipo)?.campi.find((c) => c.chiave === k),
        v = c && leggibile(c, n.fm[k]);
      return v ? [[c.etichetta, v]] : [];
    };
    const nomi = (nn: Nota[]) => nn.map((n) => n.nome).join(", ");
    const aperte = (n: Nota, k: string) => leggiRighe(n.fm[k]).flatMap((r) => (r.fatta ? [] : [r.testo]));

    const contro = legate("contro"),
      luoghi = legate("si_trova_in").filter((n) => n.tipo === "luogo");
    const conStanze = [];
    for (const n of luoghi) {
      const b = await this.blocco(n, "stanze");
      if (!b) return null;
      conStanze.push({
        ...this.persona(n, DEL_LUOGO),
        stanze: stanze(b).map((s) => ({
          nome: s.numero && !s.nome.endsWith(` ${s.numero}`) ? `${s.numero}. ${s.nome}` : s.nome,
          righe: (
            [
              ["Pianta", s.pianta],
              ["Si vede", s.vista],
              ["Nasconde", s.nasconde],
              ["Bottino", s.bottino],
            ] as [string, string][]
          ).filter(([, v]) => v),
        })),
      });
    }
    // Gli scontri preparati in quei luoghi: chi ci combatte serve quanto chi si oppone.
    const scontri = [...new Set(luoghi.flatMap((l) => qui.verso(l, "si_trova_in", true)))].filter(
      (n) => n.tipo === "scontro",
    );
    const chi: { nome: string; chi: string }[] = [],
      combattono: Nota[] = [];
    for (const n of scontri) {
      const b = await this.blocco(n, "scontro");
      if (!b) return null;
      chi.push({ nome: n.nome, chi: schierati(b) });
      combattono.push(...qui.verso(n, "partecipa"));
    }
    const gente = (n: Nota) => ["personaggio", "creatura", "fazione"].includes(n.tipo) && n.fm.genere !== "giocante";
    const nemici = [...new Set([...contro, ...combattono])].filter(gente),
      altri = [...legate("affidata_da"), ...legate("coinvolge")].filter((n) => gente(n) && !nemici.includes(n));

    const scritte = await this.p.scene.di(a);
    const pagina = copione({
      titolo: a.nome,
      mondo: dati.mondo,
      premessa: testo(a.fm.in_breve),
      trama: ["gancio", "posta", "verita", "conseguenza"].flatMap((k) => campo(a, k)),
      // Accanto a ogni scena, gli indizi che ci portano.
      scene: schema.scene
        .filter((s) => s.di.file === a.file && !s.fatta)
        .map((s) => {
          const fili = new Set(schema.passi.filter((x) => x.b === s.id && x.filo).map((x) => x.filo)),
            come = s.libera ? "succede comunque" : nomi([...fili].flatMap((f) => this.p.indice.nota(f) ?? []));
          const nudo = senzaIndizi(s.testo),
            d = diScena(scritte, s.testo),
            righe: [string, string][] = d
              ? [
                  ["Da leggere", d.leggi],
                  ["Per il master", d.master],
                  ["Avversari", d.avversari],
                  ["Tesoro", d.bottino],
                ]
              : [];
          return {
            titolo: come ? `${nudo} (${s.libera ? come : `ci porta: ${come}`})` : nudo,
            righe: righe.filter(([, v]) => v),
          };
        }),
      domande: tutte.flatMap((n) => aperte(n, "domande")),
      missioni: missioni.map((n) => ({
        nome: n.nome,
        che: [
          nomi(qui.verso(n, "affidata_da")) && `per ${nomi(qui.verso(n, "affidata_da"))}`,
          ["done", "failed"].includes(testo(n.fm.status)) && campo(n, "status")[0]?.[1],
        ]
          .filter(Boolean)
          .join(", "),
        righe: [
          ...["obiettivo", "ostacoli", "verita", "successo", "conseguenza", "rewards"].flatMap((k) => campo(n, k)),
          ...(qui.verso(n, "contro").length ? ([["Contro", nomi(qui.verso(n, "contro"))]] as [string, string][]) : []),
        ],
        daFare: [
          ...aperte(n, "scene"),
          ...leggiRighe(n.fm.rivelazioni).flatMap((r) => (r.fatta ? [] : [this.rivelazione(r.testo, n)])),
        ],
      })),
      indizi: legate("porta_a", true)
        .filter((n) => n.tipo === "indizio")
        .map((n) => ({ nome: n.nome, dice: testo(n.fm.in_breve), dove: testo(n.fm.dove) })),
      segreti: legate("riguarda", true)
        .filter((n) => n.tipo === "segreto" && n.fm.svelato !== true)
        .map((n) => ({ nome: n.nome, dice: testo(n.fm.in_breve) || testo(n.fm.verita) })),
      contro: nemici.map((n) => this.persona(n, DI_TUTTI)),
      altri: [...new Set(altri)].map((n) => this.persona(n, DI_CHI)),
      luoghi: conStanze,
      scontri: chi,
      finali: aperte(a, "finali"),
    });
    return this.scrivi(a.nome, pagina, apri);
  }

  private async scrivi(nome: string, pagina: string, apri: boolean): Promise<string> {
    const { app } = this.p;
    await this.p.note.cartella(CARTELLA);
    const path = `${CARTELLA}/${nomeFile(nome)} - per il master.html`;
    await app.vault.adapter.write(path, pagina);
    new Notice(
      `Pagina da stampare pronta: «${path}», nella cartella del vault. Contiene i segreti: non mandarla ai giocatori.`,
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
      valori = this.p.agganci.valori(n);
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
