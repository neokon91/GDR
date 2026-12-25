import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { aMano, eredita, insieme, leggiSegno, scriviSegno, type Fonte } from "../src/cuore/agganci";
import { leggiModello, leggiModulo, type Aggancio } from "../src/cuore/modello";
import { oggetto, type Dati } from "../src/cuore/valori";

const leggi = (id: string) => leggiModulo(readFileSync(`dati/moduli/${id}.yaml`, "utf8"), id, [])!;
const dnd = leggi("dnd55"),
  cairn = leggi("cairn");
type Rete = Record<string, Fonte<string>[]>;
const f = (nome: string, gioco: Dati): Fonte<string> => ({ nome, gioco, chi: nome });
const dai = (rete: Rete) => (a: Aggancio) => rete[a.via.join(">")] ?? [];
/** Un giro intero: legge la nota, eredita, e dà quello che ci si scriverebbe. */
function giro(m: typeof dnd, scritti: Dati, segno: string, rete: Rete, come: Fonte<string> | null = null) {
  const s = leggiSegno(segno),
    mano = aMano(m, "personaggio", scritti, s);
  const x = insieme(m, "personaggio", scritti, mano, s, eredita(m, "personaggio", mano, dai(rete), come));
  return { ...x, mano, detto: scriviSegno(x.segno) };
}
const PIETRA = f("Genti della pietra", {
  creatura: "umanoide",
  velocita: "9 m",
  taglia: "media",
  sensi: "scurovisione 36 m",
  resistenze: "veleno",
  tratti: [{ nome: "Pelle dura", testo: "+1 alla CA" }],
});

test("dal popolo e dalla lingua arrivano i valori, e si sa da chi", () => {
  const r = giro(dnd, { lingue: "Comune" }, "", {
    appartiene_a: [PIETRA],
    parla: [f("Carsico", {})],
    "appartiene_a>parla": [f("Carsico", {}), f("Antico", {})],
  });
  assert.equal(r.valori.creatura, "Genti della pietra");
  assert.deepEqual([r.valori.velocita, r.valori.sensi], ["9 m", "scurovisione 36 m"]);
  // Quello scritto a mano resta per primo, e una lingua non si ripete.
  assert.equal(r.valori.lingue, "Comune, Carsico, Antico");
  assert.equal(r.visti.get("velocita")![0]!.da, "Genti della pietra");
  assert.ok(!r.visti.has("ca"));
});

test("quello scritto a mano vince, e quello arrivato segue la sua fonte", () => {
  const uno = giro(dnd, { velocita: "12 m" }, "", { appartiene_a: [PIETRA] });
  assert.equal(uno.valori.velocita, "12 m");
  // Il popolo cambia taglia: si aggiorna. Cambia anche la velocità, ma quella è scritta a mano.
  const piccoli = f("Genti della pietra", { ...PIETRA.gioco, taglia: "piccola", velocita: "7,5 m" });
  const due = giro(dnd, uno.valori, uno.detto, { appartiene_a: [piccoli] });
  assert.deepEqual([due.valori.taglia, due.valori.velocita], ["piccola", "12 m"]);
  // Due giri uguali non cambiano niente.
  assert.equal(giro(dnd, due.valori, due.detto, { appartiene_a: [piccoli] }).detto, due.detto);
  // Il popolo se ne va: resta solo la mano.
  const tre = giro(dnd, due.valori, due.detto, {});
  assert.deepEqual([tre.valori, tre.detto], [{ velocita: "12 m" }, ""]);
});

test("un pezzo tolto apposta non torna, uno corretto resta com'è stato corretto", () => {
  const uno = giro(dnd, {}, "", { appartiene_a: [PIETRA], parla: [f("Carsico", {}), f("Antico", {})] });
  const senza = giro(dnd, { ...uno.valori, lingue: "Carsico" }, uno.detto, {
    appartiene_a: [PIETRA],
    parla: [f("Carsico", {}), f("Antico", {})],
  });
  assert.equal(senza.valori.lingue, "Carsico");
  const ancora = giro(dnd, senza.valori, senza.detto, {
    appartiene_a: [PIETRA],
    parla: [f("Carsico", {}), f("Antico", {})],
  });
  assert.deepEqual([ancora.valori.lingue, ancora.detto], ["Carsico", senza.detto]);
  const corretto = [{ nome: "Pelle dura", testo: "+2 alla CA" }];
  const mio = giro(dnd, { ...uno.valori, tratti: corretto }, uno.detto, { appartiene_a: [PIETRA] });
  assert.deepEqual(mio.valori.tratti, corretto);
});

test("un'arma diventa un attacco, un'armatura la CA, una magia la sua CD", () => {
  const io = { forza: 10, destrezza: 16, intelligenza: 18, bc: 2 };
  const roba = [
    f("Lama di Ilda", { danno: "1d6 perforante", proprieta: "accurata, leggera", bonus: 1 }),
    f("Mazza", { danno: "1d8 contundente" }),
    f("Giubba", { ca: "12 + mod DES (max 2)" }),
    f("Scudo", { ca: "+2" }),
    f("Anello", { rarita: "raro" }),
  ];
  const magia = f("Rabdomanzia", { caratteristica: "Intelligenza", incantesimi: "luce, creare acqua" });
  const r = giro(dnd, io, "", { possiede: roba, usa: [magia] });
  const azioni = Object.fromEntries((r.valori.azioni as Dati[]).map((x) => [x.nome, x.testo]));
  assert.deepEqual(Object.keys(azioni), ["Lama di Ilda", "Mazza", "Incantesimi, Rabdomanzia"]);
  assert.equal(
    azioni["Lama di Ilda"],
    "*Tiro per colpire:* +6. *Colpito:* 1d6 + 4 perforante. Proprietà: accurata, leggera.",
  );
  assert.equal(azioni.Mazza, "*Tiro per colpire:* +2. *Colpito:* 1d8 contundente.");
  assert.match(String(azioni["Incantesimi, Rabdomanzia"]), /CD 14, per colpire \+6\. luce, creare acqua\./);
  assert.equal(r.valori.ca, 16);
  // Solo lo scudo: si parte da 10 più Destrezza. Senza caratteristiche, l'attacco dice almeno i danni.
  assert.equal(giro(dnd, io, "", { possiede: [roba[3]!] }).valori.ca, 15);
  const nudo = giro(dnd, {}, "", { possiede: roba });
  assert.equal(oggetto((nudo.valori.azioni as unknown[])[1]).testo, "*Colpito:* 1d8 contundente.");
  assert.ok(!("ca" in nudo.valori));
  // I domini solo a un chierico.
  const dea = { venera: [f("Dea del Pozzo", { domini: "Vita" })] };
  assert.ok(!("tratti" in giro(dnd, { classe: "mago" }, "", dea).valori));
  assert.equal((giro(dnd, { classe: "Chierico (vita)" }, "", dea).valori.tratti as unknown[]).length, 1);
});

test("la voce del catalogo riempie quello che il mondo non dice, e l'armatura addosso conta più della sua", () => {
  const guardia = f("Guardia", {
    ca: 16,
    velocita: "6 m",
    destrezza: 12,
    bc: 2,
    lingue: "Comune",
    creatura: "umanoide",
  });
  const r = giro(dnd, {}, "", { appartiene_a: [PIETRA], parla: [f("Carsico", {})] }, guardia);
  assert.deepEqual(
    [r.valori.velocita, r.valori.ca, r.valori.creatura, r.valori.lingue],
    ["9 m", 16, "Genti della pietra", "Carsico, Comune"],
  );
  const cuoio = [f("Cuoio", { ca: "11 + mod DES" })];
  assert.equal(giro(dnd, {}, "", { possiede: cuoio }, guardia).valori.ca, 12);
});

test("una variante prende tutto dalla creatura di base, tranne il tipo e quello che è suo", () => {
  const lupo = f("Lupo", { creatura: "bestia", ca: 12, pf_max: 11, azioni: [{ nome: "Morso", testo: "1d6" }] });
  const e = eredita(dnd, "creatura", { pf_max: 30 }, dai({ specie_di: [lupo] }), null);
  const { valori } = insieme(dnd, "creatura", { pf_max: 30 }, { pf_max: 30 }, new Map(), e);
  assert.deepEqual([valori.ca, valori.pf_max, valori.creatura], [12, 30, undefined]);
  assert.deepEqual(valori.azioni, lupo.gioco.azioni);
});

test("un altro gioco ha i suoi agganci, e le relazioni che nomina esistono", () => {
  const r = giro(cairn, {}, "", {
    possiede: [f("Cotta", { armatura: 2 }), f("Scudo", { armatura: 2 }), f("Spada", { danno: "d8" })],
  });
  assert.deepEqual([r.valori.armatura, r.valori.danno], [3, "d8"]);
  const { relazioni, tipi } = leggiModello(
    readFileSync("dati/tipi.yaml", "utf8"),
    null,
    [],
    [readFileSync("dati/pacchetti/profondo.yaml", "utf8")],
  );
  for (const m of [dnd, cairn])
    for (const [tipo, aa] of Object.entries(m.agganci))
      for (const a of aa) {
        assert.ok(tipi.some((t) => t.id === tipo));
        const prima = relazioni.find((x) => x.id === a.via[0]);
        assert.ok(prima?.da.includes(tipo), `${m.id}: ${tipo} ${a.via[0]}`);
        for (const id of a.via)
          assert.ok(
            relazioni.some((x) => x.id === id),
            id,
          );
      }
});

test("ogni specie dell'SRD ha i suoi tratti scritti per intero, e le varianti cambiano i valori", () => {
  const { voci } = JSON.parse(readFileSync("dist/contenuti/SRD 5.2.1 italiano.json", "utf8")) as {
    voci: { nome: string; tipo?: string; genere: string; riga: string; gioco: Dati }[];
  };
  const specie = voci.filter((v) => v.tipo === "popolo"),
    di = (nome: string) => specie.find((v) => v.nome === nome)!.gioco;
  assert.equal(specie.filter((v) => v.riga === "specie").length, 9);
  for (const v of specie) {
    const tratti = v.gioco.tratti as Dati[];
    assert.ok(tratti.length >= 3, v.nome);
    for (const t of tratti) assert.ok(String(t.testo).length > 20, `${v.nome}: ${String(t.nome)}`);
  }
  assert.deepEqual([di("Drow").sensi, di("Elfo").sensi], ["scurovisione 36 m", "scurovisione 18 m"]);
  assert.deepEqual([di("Elfo dei Boschi").velocita, di("Goliath").velocita], ["10,5 m", "10,5 m"]);
  assert.deepEqual([di("Tiefling Infernale").resistenze, di("Tiefling").resistenze], ["fuoco", undefined]);
  // Gli incantesimi nominati esistono nel catalogo con quel nome.
  const incantesimi = new Set(voci.filter((v) => v.genere === "Incantesimi").map((v) => v.nome));
  for (const n of [
    "Luci danzanti",
    "Passo veloce",
    "Parlare con gli animali",
    "Riparare",
    "Dardo di Fuoco",
    "Taumaturgia",
  ])
    assert.ok(incantesimi.has(n), n);
});
