import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { leggiBlocco, scriviBlocco } from "../src/cuore/blocco";
import { leggiRaccolta } from "../src/cuore/catalogo";

// Mostri inventati, scritti nei due modi dei manuali e con gli a capo di un PDF.
const DEL_2014 = `Granchio lanterna
Mostruosità Grande, senza allineamento
Classe Armatura 15 (armatura naturale)
Punti Ferita 45 (6d10 + 12)
Velocità 9 m, nuotare 9 m
FOR DES COS INT SAG CAR
16 (+3) 10 (+0) 14 (+2) 3 (-4) 12 (+1) 6 (−2)
Tiri salvezza Cos +4, Sag +3
Abilità Percezione +3, Furtività +2
Resistenze ai danni freddo
Immunità alle condizioni spaventato
Sensi scurovisione 18 m, Percezione passiva 13
Linguaggi —
Sfida 3 (700 PE)
Luce viva. Il granchio emette luce fioca
entro 6 metri. Può spegnerla con
un'azione.
Azioni
Multiattacco. Il granchio effettua due attacchi con le chele.
Chela. Attacco con arma da mischia: +5 per colpire, portata 1,5 m, un ber-
saglio. Colpito: 10 (2d6 + 3) danni contundenti.
Il bersaglio è afferrato. Finché dura, non può muoversi.
Reazioni
Guscio. Il granchio aggiunge 2 alla sua CA contro un attacco.`;
const DEL_2024 = `Custode di sale
Non Morto Medio, Neutrale
CA 13 Iniziativa +2 (12)
PF 22 (4d8 + 4)
Velocità 9 m
MOD TS MOD TS MOD TS
For 14 +2 +2 Des 14 +2 +4 Cos 12 +1 +1
Int 8 -1 -1 Sag 12 +1 +1 Car 10 +0 +0
Immunità Veleno; Avvelenato
Sensi Percezione passiva 11
Lingue Comune
GS 1/2 (PE 100; BC +2)
Azioni
Lama di sale (ricarica 5-6). Tiro per colpire in mischia: +4, portata 1,5 m. Colpito: 5 (1d6 + 2) danni taglienti.
Azioni bonus
Passo di nebbia. Il custode si sposta di 3 metri.`;

test("si legge un mostro come lo scrivono i manuali del 2014", () => {
  const { gioco: g, genere, resto } = leggiBlocco(DEL_2014);
  assert.equal(genere, "mostruosità");
  assert.equal(resto, "");
  const { tratti, azioni, reazioni, ...dati } = g as Record<string, any>;
  assert.deepEqual(dati, {
    creatura: "mostruosità",
    taglia: "grande",
    ca: 15,
    pf: 45,
    pf_max: 45,
    dadi_vita: "6d10 + 12",
    velocita: "9 m, nuotare 9 m",
    forza: 16,
    destrezza: 10,
    costituzione: 14,
    intelligenza: 3,
    saggezza: 12,
    carisma: 6,
    tiri_salvezza: { costituzione: 4, saggezza: 3 },
    abilita: { Percezione: 3, Furtività: 2 },
    resistenze: "freddo",
    immunita: "spaventato",
    sensi: "scurovisione 18 m, percezione passiva 13",
    gs: "3",
    pe: "700",
    bc: 2,
  });
  assert.deepEqual(tratti, [
    { nome: "Luce viva", testo: "Il granchio emette luce fioca entro 6 metri. Può spegnerla con un'azione." },
  ]);
  assert.deepEqual(
    azioni.map((x: any) => x.nome),
    ["Multiattacco", "Chela"],
  );
  assert.match(azioni[1].testo, /un bersaglio\. Colpito.*\nIl bersaglio è afferrato/);
  assert.equal(reazioni[0].nome, "Guscio");
});
test("si legge un mostro come lo scrivono i manuali del 2024", () => {
  const { gioco: g, resto } = leggiBlocco(DEL_2024) as { gioco: Record<string, any>; resto: string };
  assert.equal(resto, "");
  assert.deepEqual(
    [g.ca, g.iniziativa, g.pf, g.destrezza, g.tiri_salvezza, g.immunita, g.gs, g.pe, g.bc, g.taglia],
    [13, 2, 22, 14, { destrezza: 4 }, "veleno; avvelenato", "1/2", "100", 2, "media"],
  );
  assert.deepEqual([g.azioni[0].nome, g.azioni_bonus[0].nome], ["Lama di sale (ricarica 5-6)", "Passo di nebbia"]);
});
test("i casi difficili dei manuali: nomi spezzati, titoli col punto, voci senza testo", () => {
  const { gioco: g } = leggiBlocco(`Dr. Corvo, detto "Ago"
Umanoide Medio (Umano), Caotico Neutrale
CA 14 Iniziativa +2 (12)
PF 30 (4d8 + 12)
GS 2 (PE 450; BC +2)
Tratti
Ultima parola (Tratto Mitico; si ricarica dopo un riposo breve o
lungo). Se scende a 0 punti ferita, resta a 1.
Anfibio.
Resistenza Leggendaria (3/Giorno). Se fallisce, può riuscire.
Non Puoi Sfuggire alla Legge. Insegue chi scappa.
All'inizio del suo turno, il Dr. Corvo ride. Poi smette.
Azioni
Lama. Tiro per colpire: +4. Colpito: 5 (1d6 + 2) danni.
Tiro salvezza riuscito a metà. Niente altro.`) as { gioco: Record<string, any> };
  assert.equal(g.ca, 14);
  assert.deepEqual(
    g.tratti.map((x: any) => x.nome),
    [
      "Ultima parola (Tratto Mitico; si ricarica dopo un riposo breve o lungo)",
      "Anfibio",
      "Resistenza Leggendaria (3/Giorno)",
      "Non Puoi Sfuggire alla Legge",
    ],
  );
  assert.equal(g.azioni.length, 1);
  const sciame = leggiBlocco("Sciame medio di bestie minuscole, senza allineamento\nCA 12").gioco;
  assert.deepEqual([sciame.creatura, sciame.taglia], ["sciame", "media"]);
});
test("un testo che non è un blocco non inventa statistiche", () => {
  const { gioco, resto } = leggiBlocco("Una bestia che vive nel faro.\nNessuno l'ha vista.");
  assert.deepEqual(gioco, {});
  assert.match(resto, /Nessuno/);
});
const SRD = "dist/contenuti/SRD 5.2.1 italiano.json";
test("ogni mostro dell'SRD, scritto per esteso e riletto, è lo stesso", { skip: !existsSync(SRD) }, () => {
  const piatto = (x: unknown) =>
    JSON.stringify(x)
      .replace(/(?:\\n|\s)+/g, " ")
      .toLowerCase();
  const guai: string[] = [];
  for (const v of leggiRaccolta(readFileSync(SRD, "utf8"), SRD).voci.filter((x) => x.genere === "Mostri")) {
    const { gioco, resto } = leggiBlocco(scriviBlocco(v.gioco));
    if (resto) guai.push(`${v.nome}: resta «${resto.slice(0, 80)}»`);
    for (const k of new Set([...Object.keys(v.gioco), ...Object.keys(gioco)]))
      if (piatto(gioco[k] ?? null) !== piatto(v.gioco[k] ?? null))
        guai.push(
          `${v.nome}.${k}: ${piatto(gioco[k] ?? null).slice(-150)} ≠ ${piatto(v.gioco[k] ?? null).slice(-150)}`,
        );
  }
  assert.deepEqual(guai.slice(0, 25), [], `${guai.length} differenze`);
});

test("il primo tratto di una sezione ha un nome, anche se comincia come una frase", () => {
  const { gioco, resto } = leggiBlocco(
    "Esattore\nNon morto Medio, legale malvagio\nCA 16\nPF 97 (13d8 + 39)\nVelocità 9 m\nFOR 14 (+2) DES 18 (+4) COS 16 (+3) INT 13 (+1) SAG 15 (+2) CAR 18 (+4)\nGS 7 (PE 2.900)\nTratti\nIl conto è aperto. Ogni creatura vicina perde 5 (1d10) punti ferita.\nAzioni\nArtiglio. Tiro per colpire in mischia: +7.\nAzioni leggendarie\nL'esattore può effettuare 3 azioni leggendarie.\nPasso. Si muove.",
  );
  assert.deepEqual(gioco.tratti, [
    { nome: "Il conto è aperto", testo: "Ogni creatura vicina perde 5 (1d10) punti ferita." },
  ]);
  assert.equal((gioco.azioni_leggendarie as { nome: string }[])[0]!.nome, "Come si usano");
  assert.equal(resto, "");
});
