import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { leggiRaccolta } from "../src/cuore/catalogo";
import { daScegliere, delBackground, distribuisci, privilegi } from "../src/cuore/creazione";
import { leggiModulo } from "../src/cuore/modello";
import { dalTesto, daVoce, esporta, GENERI, inVoce, leggiProprio, proprieta, type Proprio } from "../src/cuore/propri";

const c = leggiModulo(readFileSync("dati/moduli/dnd55.yaml", "utf8"), "dnd55", [])!.regole.creazione!;
const x = (p: Partial<Proprio>): Proprio => ({
  genere: "classe",
  nome: "Guardiano del faro",
  valori: {},
  testo: "",
  manuale: "",
  basato: "",
  gioco: "dnd55",
  ...p,
});

test("una classe propria si comporta come una del catalogo", () => {
  const v = inVoce(
    x({
      valori: {
        primaria: "saggezza",
        dado: "1d10",
        salvezze: "saggezza, forza",
        abilita: "2 a scelta fra percezione, storia, natura",
      },
      testo: "**1º livello: Lanterna.** Fa luce.\n\n**3º livello: Segnale.** Chiama aiuto.",
    }),
    "propri.1",
  );
  assert.deepEqual([v.genere, v.riga], ["Classi", "d10"]);
  assert.deepEqual(daScegliere(c, v), { quante: 2, fra: ["percezione", "storia", "natura"] });
  assert.deepEqual(privilegi(v, 1), ["Lanterna"]);
  const d = distribuisci(c, c.serie, v.nome, v);
  assert.deepEqual([d.saggezza, d.costituzione], [15, 14]);
});
test("specie e background propri si leggono, e un testo senza tratti non si perde", () => {
  const s = inVoce(
    x({
      genere: "specie",
      nome: "Lontra",
      valori: { taglia: "Piccola", velocita: "7,5 m" },
      testo: "**Nuoto.** Nuota a 9 m.\nAnche al buio.\n\n**Pelliccia.** Non sente il freddo.",
    }),
    "a",
  );
  assert.equal(s.tipo, "popolo");
  assert.deepEqual(s.gioco, {
    taglia: "piccola",
    velocita: "7,5 m",
    tratti: [
      { nome: "Nuoto", testo: "Nuota a 9 m.\nAnche al buio." },
      { nome: "Pelliccia", testo: "Non sente il freddo." },
    ],
  });
  assert.equal(inVoce(x({ genere: "specie", testo: "Vive nei fiumi." }), "b").testo, "Vive nei fiumi.");
  const b = delBackground(
    c,
    inVoce(
      x({
        genere: "background",
        valori: { caratteristiche: "forza, saggezza, carisma", abilita: "storia, natura", talento: "Allerta" },
      }),
      "c",
    ),
  );
  assert.deepEqual([b.caratteristiche.length, b.abilita, b.talento], [3, ["storia", "natura"], "Allerta"]);
});
test("da un testo incollato si riconoscono i dati, e il resto resta testo", () => {
  const i = dalTesto(
    "incantesimo",
    "Invocazione di 3º livello (Mago, Stregone)\nTempo di lancio: Azione\nGittata: 45 metri\nComponenti: V, S\nDurata: Istantanea\n\nUna luce attraversa la stanza. Attenzione: brucia.",
  );
  assert.deepEqual(i.valori, {
    scuola: "invocazione",
    livello: "3",
    classi: "mago, stregone",
    lancio: "Azione",
    gittata: "45 metri",
    componenti: "V, S",
    durata: "Istantanea",
  });
  assert.equal(i.testo, "Una luce attraversa la stanza. Attenzione: brucia.");
  const k = dalTesto(
    "classe",
    "Dado Vita: D10 per ogni livello\nCompetenze nei tiri salvezza: Forza e Saggezza\nCompetenze nelle abilità: Scegline 2: Atletica, Storia\nTesto.",
  );
  assert.deepEqual(k.valori, {
    dado: "1d10",
    salvezze: "Forza e Saggezza",
    abilita: "2 a scelta fra atletica, storia",
  });
  const b = dalTesto(
    "background",
    "Punteggi di caratteristica: Forza, Destrezza, Carisma\nCompetenze nelle abilità: Acrobazia e Intrattenere\nCompetenza negli strumenti: uno strumento",
  );
  assert.deepEqual(Object.keys(b.valori).sort(), ["abilita", "caratteristiche", "strumenti"]);
});
test("un oggetto magico e un mostro incollati hanno i loro numeri", () => {
  const { valori, testo } = dalTesto("oggetto", "Anello, molto raro (richiede sintonia)\nChi lo porta sente il mare."),
    v = inVoce(x({ genere: "oggetto", nome: "Anello di sale", valori, testo }), "o");
  assert.deepEqual(
    [v.riga, v.gioco, v.campi],
    ["anello, molto raro, richiede sintonia", { rarita: "molto raro", sintonia: true }, { genere: "strumento" }],
  );
  const m = inVoce(
    x({
      genere: "mostro",
      nome: "Talpa",
      testo: "Bestia Piccola\nCA 12\nPF 9 (2d6 + 2)\nGS 1/4 (50 PE)\nAzioni\nMorso. Morde.",
    }),
    "m",
  );
  assert.deepEqual(
    [m.tipo, m.riga, m.campi, m.gioco.pf],
    ["creatura", "bestia, piccola, GS 1/4", { genere: "bestia" }, 9],
  );
});
test("copiando da un PDF il grassetto si perde, e i nomi si ritrovano lo stesso", () => {
  const c1 = dalTesto(
    "sottoclasse",
    "Chi segue il faro.\n3º livello: Lanterna\nFa luce.\nLivello 7: Rotta sicura. Non si perde.",
  );
  assert.deepEqual(privilegi(inVoce(x({ genere: "sottoclasse", ...c1 }), "a"), 20), ["Lanterna", "Rotta sicura"]);
  const s = dalTesto(
    "specie",
    "Taglia: Media\nPasso felino. Sali sui muri\ncome sul piano. Anche al buio.\nLingua dei gatti. Li capisci.",
  );
  assert.deepEqual(
    (inVoce(x({ genere: "specie", ...s }), "b").gioco.tratti as { nome: string }[]).map((t) => t.nome),
    ["Passo felino", "Lingua dei gatti"],
  );
  const b = dalTesto(
    "background",
    "Punteggi di caratteristica: Forza, Destrezza,\nCarisma\nCompetenze nelle abilità: Atletica e Rapidità di\nMano\nHai vissuto sui moli.",
  );
  assert.deepEqual(b, {
    valori: { caratteristiche: "Forza, Destrezza, Carisma", abilita: "Atletica e Rapidità di Mano" },
    testo: "Hai vissuto sui moli.",
  });
  const o = dalTesto(
    "oggetto",
    "Armatura (cuoio borchiato), molto rara (richiede\nsintonia da parte di un mago)\nPesa poco.",
  );
  assert.deepEqual(o, {
    valori: { categoria: "armatura (cuoio borchiato)", rarita: "molto raro", sintonia: "sì" },
    testo: "Pesa poco.",
  });
  assert.equal(dalTesto("oggetto", "Arma (spada), artefatto").valori.categoria, "arma (spada), artefatto");
  assert.deepEqual(dalTesto("talento", "Talento generale (prerequisito: livello 4)\nTesto.").valori, {
    categoria: "talento generale",
    prerequisito: "livello 4",
  });
});
test("quello che si scrive nella nota si rilegge uguale", () => {
  for (const g of GENERI) {
    const p = x({
      genere: g.id,
      valori: Object.fromEntries(g.campi.map((k) => [k.chiave, `v ${k.chiave}`])),
      testo: "Corpo.",
      manuale: "Un libro, p. 3",
    });
    const corpo = `---\ncatalogo: ${g.id}\n---\n\nCorpo.\n`;
    assert.deepEqual(leggiProprio(p.nome, proprieta(p), corpo), p, g.id);
    assert.ok(inVoce(p, "id").genere);
  }
  assert.equal(leggiProprio("Altra", { tipo: "luogo" }, ""), null);
});
test("condividendo, quello che viene da un manuale resta fuori", () => {
  const json = esporta(
      [x({ nome: "Mia" }), x({ nome: "Comprata", manuale: "Un manuale", testo: "Testo altrui" })],
      "I miei",
      "dnd55",
    ),
    r = leggiRaccolta(json, "f");
  assert.deepEqual(
    r.voci.map((v) => v.nome),
    ["Mia"],
  );
  assert.doesNotMatch(json, /Comprata|altrui/);
});
const SRD = "dist/contenuti/SRD 5.2.1 italiano.json";
test(
  "ogni voce dell'SRD di questi generi si può prendere come base, senza perdere dati",
  { skip: !existsSync(SRD) },
  () => {
    const { voci } = leggiRaccolta(readFileSync(SRD, "utf8"), SRD);
    // Le rarità che un oggetto non può avere: «variabile», o nessuna.
    const SENZA_RARITA = /variabile|artefatto|^oggetto meraviglioso,( ,|$)/;
    const diversi: string[] = [];
    let quante = 0;
    for (const v of voci) {
      const p = daVoce(v);
      if (!p) continue;
      quante++;
      assert.match(p.basato, /5\.2\.1/);
      const n = inVoce(p, "x");
      assert.equal(n.genere, v.genere, v.nome);
      if (v.genere === "Classi" && !v.riga.startsWith("sotto")) {
        assert.deepEqual(daScegliere(c, n), daScegliere(c, v), v.nome);
        assert.deepEqual(privilegi(n, 20), privilegi(v, 20), v.nome);
        assert.equal(n.riga, v.riga);
      }
      if (["Mostri", "Oggetti magici", "Equipaggiamento"].includes(v.genere)) {
        if (n.riga !== v.riga && !SENZA_RARITA.test(v.riga)) diversi.push(`${v.nome}: ${n.riga} ≠ ${v.riga}`);
        // Un carro è un veicolo, anche se l'SRD lo tiene fra gli attrezzi.
        if (n.campi.genere !== v.campi.genere && n.campi.genere !== "veicolo")
          diversi.push(`${v.nome}: ${n.campi.genere} ≠ ${v.campi.genere}`);
      }
      if (v.riga === "background") assert.deepEqual(delBackground(c, n).abilita, delBackground(c, v).abilita, v.nome);
      if (v.genere === "Incantesimi") assert.equal(n.riga, v.riga, v.nome);
    }
    assert.deepEqual(diversi.slice(0, 40), [], String(diversi.length));
    assert.ok(quante > 500, String(quante));
  },
);
