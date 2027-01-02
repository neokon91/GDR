import assert from "node:assert/strict";
import { test } from "node:test";
import { ritaglia } from "../src/cuore/azgaar/esagoni";
import { distanza } from "../src/cuore/esagoni";
import { celle, soglia } from "../src/cuore/azgaar/celle";
import { leggiMappa } from "../src/cuore/azgaar/mappa";
import { colora } from "../src/cuore/azgaar/disegno";
import { dimensione, nascite, nomiUnici, type Scelte } from "../src/cuore/azgaar/nascite";
import { pagine, ritocca, type Ritocco } from "../src/cuore/azgaar/ritorno";
// @ts-expect-error: è lo stesso file delle prove in Obsidian, che gira senza tipi.
import { mappaAzgaar } from "../prove/mappa-azgaar.mjs";

const TUTTO: Scelte = { regni: 9, citta: 9, province: true, culture: true, fedi: true, segni: true };
const file = mappaAzgaar() as string,
  vecchia = mappaAzgaar({ vecchia: true }) as string,
  mappa = leggiMappa(file)!;

test("una mappa di Azgaar si legge: regni, città, gente e terra", () => {
  assert.equal(mappa.nome, "Isola di Prova");
  assert.deepEqual(mappa.passo, { unita: "km", quanto: 3 });
  assert.deepEqual(
    mappa.regni.map((r) => [r.nome, r.gente]),
    [
      ["Salaria", 102000],
      ["Karrath", 102000],
    ],
  );
  assert.equal(mappa.citta[0]!.gente, 14000);
  // Il formato con note e disegno separati descrive la stessa mappa, senza la storia.
  const { versione: _, ...prima } = leggiMappa(vecchia)!,
    { versione: _v, anno, ...ora } = mappa;
  assert.equal(anno, 640);
  assert.deepEqual(prima, { ...ora, eventi: [] });
  assert.ok(mappa.terra && mappa.terra.p.length === mappa.terra.bioma.length);
  assert.ok(colora(mappa, 120, 80));
  for (const altro of ["", "ciao", "{}", '{"pack":{}}', "1.0|x"]) assert.equal(leggiMappa(altro), null);
});

test("dalla mappa nascono note legate fra loro, coi termini in italiano", () => {
  const nn = nascite(mappa, TUTTO),
    di = (id: string) => nn.find((x) => x.id === id)!;
  assert.equal(di("regno:1").nome, "Ducato di Salaria");
  assert.deepEqual(di("regno:1").lega, [
    { relazione: "controlla", a: "terra:1" },
    { relazione: "ha_sede_in", a: "citta:1" },
    { relazione: "appartiene_a", a: "cultura:1" },
    { relazione: "nemico_di", a: "regno:2", motivo: "in guerra" },
  ]);
  // La relazione di guerra è scritta una sola volta.
  assert.ok(!di("regno:2").lega.some((l) => l.relazione === "nemico_di"));
  assert.deepEqual(di("terra:1").campi.clima, "temperato");
  assert.equal(di("regno:1").stemma?.figura, "testa di leone");
  assert.equal(di("citta:1").campi.in_breve, "Capitale di Salaria, con un porto sul mare");
  assert.equal(di("citta:1").campi.popolazione, "14.000 abitanti");
  assert.deepEqual([di("cultura:2").nome, di("cultura:2").campi.in_breve], ["Karrak", "Nani, gente di montagna"]);
  assert.deepEqual([di("dio:1").nome, di("dio:1").campi.in_breve], ["Olu", "il Faro"]);
  assert.deepEqual(di("culto:1").lega, [{ relazione: "venera", a: "dio:1" }]);
  // Un segnaposto privo di nome usa il tipo e il luogo.
  assert.equal(di("segno:1").nome, "Vulcano vicino a Guado");
  assert.equal(dimensione(100, true), "cittadina");
});

test("si prende solo quello che si sceglie, e quello che c'era già resta", () => {
  const poco = { ...TUTTO, regni: 1, citta: 1, culture: false, fedi: false, segni: false };
  const id = (s: Set<string> = new Set()) => nascite(mappa, poco, s).map((x) => x.id);
  assert.deepEqual(id(), ["terra:1", "regno:1", "citta:1"]);
  assert.ok(id(new Set(["citta:2"])).includes("citta:2"));
});

test("la storia della mappa diventa eventi datati, coi contendenti collegati", () => {
  assert.equal(mappa.eventi.length, 4);
  assert.ok(!nascite(mappa, TUTTO).some((x) => x.tipo === "evento"));
  const nn = nascite(mappa, { ...TUTTO, storia: true }),
    nomi = nomiUnici(nn, new Set()),
    di = (id: string) => nn.find((x) => x.id === id)!;
  assert.deepEqual(di("evento:0").campi, {
    genere: "conflitto",
    quando: "521",
    stato: "concluso",
    durata: "5 anni, fino al 526",
    parti: "Salaria contro Karrath",
  });
  assert.deepEqual(
    di("evento:0").lega.map((l) => `${l.relazione} ${l.a}`),
    ["coinvolge regno:1", "coinvolge regno:2"],
  );
  assert.deepEqual(
    [0, 1, 2, 3].map((i) => nomi.get(`evento:${i}`)),
    [
      "Guerra tra Salaria e Karrath",
      "Guerra tra Salaria e Karrath (638)",
      // Il nome di un avvenimento inserito dall'utente resta invariato.
      "Battle of Guado",
      "La notte dei fari",
    ],
  );
  assert.equal(di("evento:1").campi.stato, "in corso");
  assert.equal(di("evento:2").campi.esito, "Vittoria di Karrath");
  assert.deepEqual([di("evento:3").campi.quando, di("evento:3").corpo], ["-12", "Tutti spenti."]);
  // Nome e descrizione tornano nell'elenco degli avvenimenti; nei file precedenti non c'è dove scriverli.
  const cambi = new Map([["evento:0", { nome: "La guerra del sale", frase: "Cinque estati" }]]),
    poi = leggiMappa(ritocca(file, cambi)!.file)!.eventi[0]!;
  assert.deepEqual([poi.nome, poi.generato], ["La guerra del sale", false]);
  assert.equal(ritocca(vecchia, cambi)!.file, vecchia);
});

test("le celle si ricostruiscono con ogni disposizione dei punti prevista da Azgaar", () => {
  const vicino = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-4, `${a} ${b}`);
  vicino(soglia(), 1);
  vicino(soglia("square", 0.3), 1.6);
  vicino(soglia("hexPointy", 0.5), 1.50439);
  vicino(soglia("triangle", 0.9), 0.87738);
  // Con una griglia regolare le diagonali della costa restano sotto la soglia e non generano punti intermedi.
  const punti = [0, 1, 2, 3].flatMap((y) => [0, 1, 2, 3, 4].map((x): [number, number] => [x * 10, y * 10])),
    g = {
      punti,
      bordo: [-10, 50].flatMap((x) => [-10, 15, 40].map((y): [number, number] => [x, y])),
      altezza: punti.map(() => 40),
      costa: punti.map(() => 1),
      forma: punti.map(() => 1),
      laghi: new Set<number>(),
      passo: 10,
    },
    senza = celle({ ...g, irregolarita: 0 }, punti.length);
  assert.equal(senza?.p.length, punti.length);
  assert.equal(celle(g, punti.length), null);
});

test("ogni elemento della mappa ha una sola pagina per il plugin di Azgaar", () => {
  assert.equal(mappa.numero, 1);
  assert.deepEqual(
    [...pagine(["regno:1", "terra:1", "regno:2", "citta:3", "dio:4", "culto:4", "dio:5", "evento:0"])].sort(),
    [
      ["citta:3", "burg-3"],
      ["culto:4", "religion-4"],
      ["dio:5", "religion-5"],
      ["regno:2", "state-2"],
      ["terra:1", "state-1"],
    ],
  );
});

test("due note non prendono mai lo stesso nome", () => {
  const nn = nascite(leggiMappa(mappaAzgaar({ capitale: "Salaria" }))!, TUTTO),
    nomi = nomiUnici(nn, new Set(["karr"]));
  assert.equal(nomi.get("citta:1"), "Salaria");
  assert.equal(nomi.get("terra:1"), "Terre di Salaria");
  assert.equal(nomi.get("citta:2"), "Karr (città)");
  assert.equal(new Set([...nomi.values()].map((x) => x.toLowerCase())).size, nn.length);
});

for (const [formato, file] of [
  ["attuale", mappaAzgaar()],
  ["precedente", mappaAzgaar({ vecchia: true })],
] as [string, string][])
  test(`nomi e frasi tornano nel file, e il resto non cambia: formato ${formato}`, () => {
    assert.equal(ritocca(file, new Map())!.file, file);
    assert.equal(ritocca("{}", new Map()), null);
    const cambi = new Map<string, Ritocco>([
      ["citta:1", { nome: "Porto Chiaro", frase: 'Dove <finisce> il "mare"' }],
      ["terra:1", { nome: "Lumia" }],
      ["dio:1", { nome: "Ola" }],
      ["cultura:1", { nome: "Marini" }],
      ["citta:99", { nome: "Nessuno" }],
    ]);
    const { file: poi, quanti } = ritocca(file, cambi)!,
      m = leggiMappa(poi)!;
    assert.equal(quanti, 4);
    assert.equal(m.citta[0]!.nome, "Porto Chiaro");
    assert.equal(poi.includes('<text id="burgLabel1" x="1">Porto Chiaro</text>'), formato === "precedente");
    assert.deepEqual([m.regni[0]!.nome, m.regni[0]!.intero], ["Lumia", "Duchy of Lumia"]);
    assert.equal(m.fedi[0]!.dio, "Ola, il Faro");
    assert.equal(m.culture[0]!.nome, "Marini (Human)");
    // La descrizione già presente nella nota non è duplicata nel testo.
    assert.equal(m.citta[0]!.nota, "");
    // Un secondo trasferimento non crea duplicati.
    const due = ritocca(poi, new Map([["citta:1", { frase: "Un'altra" }]]))!.file;
    assert.equal(due.split("data-gdr").length, 2);
    // Un nome completo personalizzato è conservato.
    const suo = leggiMappa(ritocca(file, new Map([["regno:1", { nome: "La Lega del Sale" }]]))!.file)!;
    assert.equal(nascite(suo, TUTTO).find((x) => x.id === "regno:1")!.nome, "La Lega del Sale");
  });

test("un regno, il mondo e i dintorni di una città diventano esagoni col loro terreno", () => {
  const m = leggiMappa(file)!,
    mondo = ritaglia(m, null)!,
    regno = ritaglia(m, m.regni[0]!.i)!,
    c = m.citta[0]!,
    vicino = ritaglia(m, { x: c.x, y: c.y, km: 10, colonne: 15, righe: 12 })!;
  for (const g of [mondo, regno, vicino]) {
    assert.ok(g.colonne <= 40 && g.righe <= 40);
    assert.ok(g.terreno.size > 0);
  }
  assert.ok(regno.km <= mondo.km);
  assert.equal(vicino.km, 10);
  // Il luogo richiesto è al centro; un punto esterno non corrisponde ad alcun esagono.
  assert.ok(distanza(vicino.dove(c.x, c.y), "0806") <= 1, vicino.dove(c.x, c.y));
  assert.equal(vicino.dove(-9999, 0), "");
  assert.ok(mondo.dove(c.x, c.y));
});
