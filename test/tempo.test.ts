import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  conAnno,
  daBozza,
  distanza,
  festa,
  inBozza,
  leggiCalendario,
  leggiData,
  nomeGiorno,
  scriviData,
} from "../src/cuore/calendario";
import { cronologia, leggiOrologio, passaTempo, prossimo, racconta } from "../src/cuore/tempo";

const SERIE = readFileSync("dati/calendario.yaml", "utf8");
const c = leggiCalendario(SERIE, null, []);
const g = (t: string) => leggiData(c, t)!.giorno;

test("una data si legge, si riscrive uguale, e i giorni tornano", () => {
  for (const t of ["1 gennaio 0", "28 febbraio 1021", "31 dicembre 999", "12 marzo -40"])
    assert.equal(scriviData(c, g(t)), t);
  assert.equal(g("1 gennaio 1022") - g("31 dicembre 1021"), 1);
  assert.equal(g("1 gennaio 0") - g("31 dicembre -1"), 1);
  assert.equal(g("Lunedì 12 MARZO 1021"), g("12 marzo 1021"));
  assert.deepEqual([leggiData(c, "marzo 1021")!.precisione, leggiData(c, 1021)!.precisione], ["mese", "anno"]);
  for (const t of ["", "domani", "30 febbraio 1021", "12 brumaio 1021", "12 marzo", "0 marzo 3"])
    assert.equal(leggiData(c, t), null, t);
  assert.notEqual(nomeGiorno(c, 5), nomeGiorno(c, 6));
  assert.equal(nomeGiorno(c, -1), nomeGiorno(c, 6));
});

test("un calendario inventato, con mesi di due parole e feste", () => {
  const guai: string[] = [];
  const mio = `mesi: [{nome: Alta Marea, giorni: 40}, {nome: Marea, giorni: 5}]\nfeste: { 3 marea: Notte dei morti, 9 marea: boh }\n`;
  const m = leggiCalendario(SERIE, mio, guai);
  assert.equal(m.anno, 45);
  assert.equal(guai.length, 1);
  assert.equal(leggiData(m, "3 alta marea 2")!.giorno, 92);
  assert.equal(leggiData(m, "3 marea 2")!.giorno, 132);
  assert.equal(festa(m, 132), "Notte dei morti");
  assert.equal(nomeGiorno(m, 3), "");
  const rotto = leggiCalendario(SERIE, "mesi: [", guai);
  assert.equal(rotto.anno, 365);
  assert.equal(leggiCalendario(SERIE, "mesi: [{nome: A, giorni: 0}]", guai).anno, 365);
});

test("una data senza anno prende quello in corso, e una scadenza il prossimo", () => {
  const c = leggiCalendario(SERIE, "", []);
  const oggi = leggiData(c, "10 aprile 812")!.giorno;
  assert.equal(conAnno(c, "20 aprile", oggi), "20 aprile 812");
  assert.equal(conAnno(c, "3 marzo", oggi), "3 marzo 812");
  assert.equal(conAnno(c, "3 marzo", oggi, true), "3 marzo 813");
  assert.equal(conAnno(c, "20 aprile 900", oggi, true), "20 aprile 900");
  assert.equal(conAnno(c, "presto", oggi), "presto");
  assert.equal(conAnno(c, "20 aprile", null), "20 aprile");
});
test("quanto manca", () => {
  const oggi = g("10 marzo 1021");
  const d = (t: string) => distanza(c, leggiData(c, t)!, oggi);
  assert.deepEqual(
    ["10 marzo 1021", "11 marzo 1021", "3 marzo 1021", "marzo 1021", "1021", "10 giugno 1021", "1000"].map(d),
    ["oggi", "fra 1 giorno", "7 giorni fa", "questo mese", "quest'anno", "fra 3 mesi", "21 anni fa"],
  );
});

test("un orologio si legge da quello che c'è", () => {
  assert.equal(leggiOrologio({}), null);
  assert.equal(leggiOrologio({ passi: 3 }), null);
  const o = leggiOrologio({ passi: 9, passi_totali: 4, presagi: ["a"], ogni: "x" })!;
  assert.deepEqual([o.passi, o.totali, o.presagi, o.ogni], [4, 4, ["a", "", "", ""], 0]);
  const v = leggiOrologio({ passi: 1, passi_totali: 3, presagi: ["a"] })!;
  assert.equal(prossimo(v, { prossima_mossa: "arrivano" }), "arrivano");
});

test("i giorni passano: orologi, scadenze e feste, senza contare due volte", () => {
  const n = (nome: string, fm: object, data = "") => ({ nome, fm: { ...fm } as Record<string, unknown>, data });
  const note = [
    n("Marea", { passi: 1, passi_totali: 4, ogni: 7, presagi: ["", "Sale.", "Entra nelle case."] }),
    n("Culto", { passi: 0, passi_totali: 2, ogni: 5, conseguenza: "Il tempio cade." }),
    n("Mano", { passi: 0, passi_totali: 6 }),
    n("Fermo", { passi: 0, passi_totali: 6, ogni: 1, fermato: true }),
    n("Eclissi", {}, "20 marzo 1021"),
    { ...n("Riscatto", { conseguenza: "Lo uccidono" }, "18 marzo 1021"), scade: true },
    n("Vecchia", {}, "10 marzo 1021"),
    n("Vaga", {}, "marzo 1021"),
  ];
  const da = g("10 marzo 1021");
  const p = passaTempo(c, note, da, da + 10);
  assert.deepEqual(
    p.mosse.map((m) => [m.nota.nome, m.da, m.a, m.compiuta, m.mosso_il]),
    [
      ["Marea", 1, 2, false, "17 marzo 1021"],
      ["Culto", 0, 2, true, "20 marzo 1021"],
    ],
  );
  assert.deepEqual(
    p.arrivi.map((x) => x.nota.nome),
    ["Riscatto", "Eclissi"],
  );
  assert.deepEqual(racconta(c, p), [
    "18 marzo 1021: [[Riscatto]] scade: Lo uccidono.",
    "20 marzo 1021: [[Eclissi]].",
    "[[Marea]], da 1 a 2: Sale.",
    "[[Culto]], da 0 a 2: Il tempio cade.",
  ]);
  // Due avanzamenti di cinque giorni equivalgono a uno di dieci: il resto è conservato.
  const a = passaTempo(c, note.slice(0, 1), da, da + 5);
  assert.equal(a.mosse.length, 0);
  assert.deepEqual(
    a.avviati.map((x) => x.nome),
    ["Marea"],
  );
  note[0]!.fm.mosso_il = "10 marzo 1021";
  assert.equal(passaTempo(c, note.slice(0, 1), da + 5, da + 10).mosse[0]!.a, 2);
  assert.deepEqual(passaTempo(c, note, da, da - 30), {
    avviati: [],
    mosse: [],
    arrivi: [],
    feste: [],
    obiettivi: [],
  });
});

test("la cronologia mette in fila, e non nasconde chi non ha una data", () => {
  const n = (nome: string, data: string) => ({ nome, fm: {}, data });
  const r = cronologia(c, [n("b", "1021"), n("a", "12 marzo 980"), n("c", "tanto tempo fa")]);
  assert.deepEqual([r.datate.map((x) => x.nota.nome), r.senza.map((x) => x.nome)], [["a", "b"], ["c"]]);
});

test("il calendario si modifica senza scrivere YAML", () => {
  const c = leggiCalendario(readFileSync("dati/calendario.yaml", "utf8"), null, []);
  const b = inBozza(c);
  b.mesi[0] = { nome: "Gelo", giorni: 20 };
  b.feste.push({ quando: "3 gelo", nome: "Notte dei fuochi" });
  const guai: string[] = [];
  const nuovo = leggiCalendario("", daBozza(b, guai), guai);
  assert.deepEqual(guai, []);
  assert.equal(nuovo.feste.get(2), "Notte dei fuochi");
  assert.deepEqual(inBozza(nuovo).feste, [{ quando: "3 Gelo", nome: "Notte dei fuochi" }]);
  assert.equal(daBozza({ ...b, feste: [{ quando: "40 gelo", nome: "X" }] }, guai), null);
  assert.equal(guai.length, 1);
});

test("gli obiettivi di una fazione avanzano coi giorni, uno alla volta, comunque si divida il tempo", () => {
  const nota = (fm: object) => ({ nome: "Lega", fm: fm as Record<string, unknown>, data: "" });
  const da = { progetti: ["[1/2] Il porto", "Il faro"], turno_ogni: 10, turno_il: "1 marzo 1021" };
  const [o] = passaTempo(c, [nota(da)], g("1 marzo 1021"), g("5 aprile 1021")).obiettivi;
  assert.deepEqual(o!.righe, ["[2/2] Il porto", "[2/6] Il faro"]);
  assert.equal(o!.turno_il, "31 marzo 1021");
  // L'avanzamento giornaliero produce lo stesso risultato.
  let fm: Record<string, unknown> = { ...da };
  for (let x = g("1 marzo 1021"); x < g("5 aprile 1021"); x++)
    for (const y of passaTempo(c, [nota(fm)], x, x + 1).obiettivi)
      fm = { ...fm, progetti: y.righe, turno_il: y.turno_il };
  assert.deepEqual([fm.progetti, fm.turno_il], [o!.righe, o!.turno_il]);
  // Senza una data di riferimento avvia il conteggio; le fazioni sciolte o prive di intervallo restano ferme.
  assert.deepEqual(passaTempo(c, [nota({ ...da, turno_il: "" })], 5, 6).obiettivi[0]!.mossi, []);
  assert.equal(passaTempo(c, [nota({ ...da, stato: "sciolta" })], 5, 90).obiettivi.length, 0);
  assert.equal(passaTempo(c, [nota({ progetti: ["Il porto"] })], 5, 90).obiettivi.length, 0);
  assert.deepEqual(racconta(c, passaTempo(c, [nota(da)], g("1 marzo 1021"), g("11 marzo 1021"))), [
    "[[Lega]]: Il porto, obiettivo raggiunto.",
  ]);
  const affitto = { ...nota({}), nome: "Mulino", data: "3 marzo 1021", cosa: "da pagare" };
  assert.deepEqual(racconta(c, passaTempo(c, [affitto], g("1 marzo 1021"), g("4 marzo 1021"))), [
    "3 marzo 1021: [[Mulino]], da pagare.",
  ]);
});
