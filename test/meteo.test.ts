import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { annata, daBozza, inBozza, leggiCalendario, leggiData } from "../src/cuore/calendario";
import { dici, effetti, leggiClima, meteo } from "../src/cuore/meteo";

const giorni = (clima: string, terreno: string, stagione: number) =>
  Array.from({ length: 1500 }, (_, i) => meteo(leggiClima(clima, terreno), i, stagione, "prova"));
const parte = <T>(x: T[], f: (t: T) => boolean) => x.filter(f).length / x.length;

test("il tempo segue clima, terreno e stagione", () => {
  const bagnato = (t: { cielo: string }) => /piogg|temporale|neve|bufera/.test(t.cielo);
  assert.ok(parte(giorni("", "deserto", 0.5), bagnato) < 0.08);
  assert.ok(parte(giorni("tropicale", "", 0.5), bagnato) > 0.35);
  // Neve d'inverno, mai in piena estate; il freddo che uccide solo fra i ghiacci.
  assert.ok(parte(giorni("temperato, inverni rigidi", "", 0), (t) => t.cielo === "neve") > 0.1);
  assert.equal(
    parte(giorni("temperato, inverni rigidi", "", 0.5), (t) => /neve|bufera/.test(t.cielo)),
    0,
  );
  assert.equal(
    parte(giorni("temperato", "", 0), (t) => effetti(t).includes("gelo")),
    0,
  );
  assert.ok(parte(giorni("", "ghiacci", 0), (t) => effetti(t).includes("gelo")) > 0.5);
  // «Inverni rigidi» non rende fredda l'estate.
  assert.ok(leggiClima("temperato, inverni rigidi").media > 9 && leggiClima("freddo").media < 7);
});

test("lo stesso giorno dà lo stesso tempo, e un altro mondo ne ha uno suo", () => {
  const c = leggiClima("");
  assert.deepEqual(meteo(c, 400, 0.2, "a"), meteo(c, 400, 0.2, "a"));
  const diversi = Array.from({ length: 40 }, (_, i) => i).filter(
    (i) => dici(meteo(c, i, 0.2, "a")) !== dici(meteo(c, i, 0.2, "b")),
  );
  assert.ok(diversi.length > 20);
  assert.equal(
    dici({ gradi: 5, cielo: "pioggia battente", vento: "vento forte" }),
    "Pioggia battente, vento forte, freddo",
  );
  assert.equal(dici({ gradi: -20, cielo: "bufera", vento: "vento forte" }), "Bufera di neve, freddo estremo");
});

test("le stagioni si contano dal mese più freddo", () => {
  const guai: string[] = [];
  const c = leggiCalendario(readFileSync("dati/calendario.yaml", "utf8"), null, guai);
  const a = (d: string) => annata(c, leggiData(c, d)!.giorno);
  assert.ok(a("17 gennaio 1021") < 0.01 && Math.abs(a("16 luglio 1021") - 0.5) < 0.01);
  const b = { ...inBozza(c), freddo: "luglio" };
  const c2 = leggiCalendario(readFileSync("dati/calendario.yaml", "utf8"), daBozza(b, guai), guai);
  assert.ok(Math.abs(annata(c2, leggiData(c2, "16 gennaio 1021")!.giorno) - 0.5) < 0.01);
  assert.deepEqual(guai, []);
  leggiCalendario(readFileSync("dati/calendario.yaml", "utf8"), "mesi: [{nome: Uno, giorni: 30}]\nfreddo: Due", guai);
  assert.match(guai.join(), /più freddo «Due»/);
});
