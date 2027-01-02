import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { parse } from "yaml";
import { leggiRaccolta } from "../src/cuore/catalogo";
import { adatta, competenza, CORPORATURE, gradi, misura, type Corporatura } from "../src/cuore/misura";
import { leggiRegole } from "../src/cuore/regole";
import { oggetto, testo, type Dati } from "../src/cuore/valori";

const guai: string[] = [],
  r = leggiRegole(parse(readFileSync("dati/moduli/dnd55.yaml", "utf8")).regole, "", guai);
/** Danni e bonus dell'ultima azione. */
const colpo = (d: Dati) => {
  const t = testo(oggetto((d.azioni as Dati[]).at(-1)).testo),
    [, bonus, danni, n, dado, segno, k] = /\+(\d+),.*?(\d+) \((\d+)d(\d+)(?: ([+-]) (\d+))?\)/.exec(t)!;
  const vera = Math.floor((Number(n) * (Number(dado) + 1)) / 2) + (k ? Number(`${segno}${k}`) : 0);
  assert.equal(Number(danni), Math.max(1, vera), t);
  return { bonus: Number(bonus), danni: Number(danni) };
};

test("i valori tipici coprono ogni grado, e non scendono salendo", () => {
  assert.deepEqual(guai, []);
  assert.deepEqual(
    gradi(r),
    Object.keys(r.sfida!.gradi).sort((a, b) => r.sfida!.gradi[a]! - r.sfida!.gradi[b]!),
  );
  const righe = gradi(r).map((g) => Object.values(r.sfida!.tipici[g]!));
  for (const [i, x] of righe.entries()) if (i) x.forEach((n, j) => assert.ok(n >= righe[i - 1]![j]!, `${i}, ${j}`));
  assert.deepEqual(["0", "1/4", "4", "5", "17", "30"].map(competenza), [2, 2, 2, 3, 6, 9]);
});

test("da zero escono numeri che tornano fra loro, a ogni grado", () => {
  for (const gs of gradi(r))
    for (const forma of Object.keys(CORPORATURE) as Corporatura[]) {
      const d = misura(r, gs, forma, {}),
        t = r.sfida!.tipici[gs]!,
        { bonus } = colpo(d);
      assert.ok(Math.abs(bonus - t.colpire) <= 1, `${gs} ${forma}: +${bonus}`);
      assert.ok(
        Math.abs(Number(d.pf) - t.pf * CORPORATURE[forma].pf) <= Math.max(4, t.pf * 0.06),
        `${gs} ${forma}: ${d.pf}`,
      );
    }
  // I valori esistenti sono conservati.
  const sua = misura(r, "5", "robusta", { ca: 18, taglia: "grande" });
  assert.ok(!("ca" in sua) && !("taglia" in sua));
  assert.match(testo(sua.dadi_vita), /d10/);
});

test("un mostro sale o scende di grado tenendo le sue mosse", () => {
  const s = {
      gs: "1/4",
      ca: 14,
      pf: 13,
      pf_max: 13,
      dadi_vita: "2d8 + 4",
      bc: 2,
      iniziativa: 3,
      forza: 10,
      destrezza: 16,
      costituzione: 15,
      azioni: [
        { nome: "Multiattacco", testo: "Lo scheletro effettua due attacchi." },
        {
          nome: "Spada corta",
          testo: "*Tiro per colpire in mischia:* +5, portata 1,5 m *Colpito:* 6 (1d6 + 3) danni perforanti.",
        },
      ],
    },
    su = adatta(r, "3", s);
  assert.equal(su.gs, "3");
  assert.equal(su.pe, "700");
  assert.ok(Number(su.pf) > 55 && Number(su.pf) < 75, String(su.pf));
  assert.ok(colpo(su).danni > 15 && colpo(su).bonus === 6);
  assert.deepEqual(
    (su.azioni as Dati[]).map((a) => a.nome),
    (s.azioni as Dati[]).map((a) => a.nome),
  );
  // Tutti i mostri del catalogo, se disponibile, sono convertibili in entrambe le direzioni.
  const CATALOGO = "dist/vault/_gdr/contenuti/srd-521-it.json",
    voci = existsSync(CATALOGO) ? leggiRaccolta(readFileSync(CATALOGO, "utf8"), "srd").voci : [];
  for (const v of voci.filter((x) => x.gioco.gs && x.gioco.pf))
    for (const a of ["1/4", "5", "15"]) {
      const d = JSON.stringify(adatta(r, a, v.gioco));
      assert.ok(!/NaN|undefined|\bnull\b|d0\b|-\d+ \(/.test(d), `${v.nome} a ${a}: ${d.slice(0, 300)}`);
    }
  assert.deepEqual(adatta(r, "1/4", s), {});
});
