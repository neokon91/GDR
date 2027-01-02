import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parse } from "yaml";
import { aChePunto, giaDetto, nomeDaFrase } from "../src/cuore/avventure";
import { leggiCalendario, leggiData } from "../src/cuore/calendario";
import { leggiModello } from "../src/cuore/modello";
import { BASE } from "../src/cuore/modello-base";
import { ogniQuantiAnni, passaTempo, prossimaVolta, racconta } from "../src/cuore/tempo";
import { giorniDi } from "../src/cuore/viaggio";

const c = leggiCalendario(readFileSync("dati/calendario.yaml", "utf8"), null, []);
const g = (t: string) => leggiData(c, t)!.giorno;

test("un'avventura dice a che punto sono le sue missioni", () => {
  assert.equal(aChePunto([]), "");
  assert.equal(aChePunto(["active"]), "una missione aperta");
  assert.equal(aChePunto(["done", "failed", "hidden"]), "2 missioni su 3 chiuse");
});

test("da una frase esce un nome che sta in piedi", () => {
  assert.equal(nomeDaFrase("La valle è libera dalla nebbia. I mercanti tornano."), "La valle è libera dalla nebbia");
  assert.equal(nomeDaFrase("[[Marga]] fugge a nord"), "Marga fugge a nord");
  const lungo = nomeDaFrase("Il consiglio dei mercanti decide di chiudere il porto a tutte le navi che vengono da sud");
  assert.ok(lungo.length <= 60 && !/ (a|le|di|il)$/.test(lungo), lungo);
  assert.ok(giaDetto(["[[Marga]] fugge a nord"], "Marga fugge a nord"));
});

test("una ricorrenza torna ogni anno, o col ritmo che è scritto", () => {
  assert.deepEqual(
    ["", "ogni solstizio", "ogni sette anni", "ogni 3 anni", "ogni mese"].map(ogniQuantiAnni),
    [1, 1, 7, 3, 0],
  );
  const festa = g("20 marzo 1000");
  assert.equal(prossimaVolta(c, festa, 1, g("21 marzo 1021")), g("20 marzo 1022"));
  assert.equal(prossimaVolta(c, festa, 7, g("1 gennaio 1021")), g("20 marzo 1021"));
  const nota = { nome: "Notte dei lumi", fm: {}, data: "20 marzo 1000", anni: 1 };
  const passa = (da: string, giorni: number) => passaTempo(c, [nota], g(da), g(da) + giorni);
  assert.deepEqual(racconta(c, passa("15 marzo 1021", 10)), ["20 marzo 1021: [[Notte dei lumi]]."]);
  // La data corrente è considerata trascorsa e gli eventi singoli non si ripetono.
  assert.equal(passa("20 marzo 1021", 10).arrivi.length, 0);
  assert.equal(passaTempo(c, [{ ...nota, anni: 0 }], g("15 marzo 1021"), g("25 marzo 1021")).arrivi.length, 0);
});

test("i giorni di strada si leggono come si scrivono", () => {
  assert.deepEqual(
    ["tre giorni di marcia", "un giorno a cavallo", "12 giorni", "due settimane", "mezza giornata", "un'ora", ""].map(
      (t) => giorniDi(t),
    ),
    [3, 1, 12, 14, 0, 0, 0],
  );
});

test("le prove per sapere parlano di tipi e generi che esistono", () => {
  const m = leggiModello(BASE, null, [], [readFileSync("dati/pacchetti/profondo.yaml", "utf8")]);
  const prove = parse(readFileSync("dati/moduli/dnd55.yaml", "utf8")).regole.sapere.prove;
  for (const k of Object.keys(prove)) {
    const [tipo, genere] = k.split("."),
      t = m.tipi.find((x) => x.id === tipo);
    assert.ok(
      t?.campi.some((x) => x.chiave === "conoscenze"),
      k,
    );
    if (genere)
      assert.ok(
        t!.generi.some((x) => x.nome === genere),
        k,
      );
  }
  // I tipi che prevedono informazioni da scoprire hanno una prova associata.
  for (const t of m.tipi) if (t.campi.some((x) => x.chiave === "conoscenze")) assert.ok(prove[t.id], t.id);
});
