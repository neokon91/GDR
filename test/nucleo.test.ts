import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { racconta, riesce, tira } from "../src/dadi";
import { destinazione, leggiModello, leggiModulo, nomeFile, notaNuova, relazioniFra } from "../src/modello";
import { parse } from "yaml";
import { importa, type Vecchia } from "../src/importa";
import { cerca, conDadi, leggiRaccolta } from "../src/catalogo";
import { leggiTabella, tiraTabella } from "../src/tabelle";
import { combattenti, nomi, nuoviPunti, ordine, passa } from "../src/scontro";
import { html, perIGiocatori, sito, type Pagina } from "../src/sito";
import { aggiungi, leggiBlocco, rendi, rendiCompleto, scriviBlocco } from "../src/motore";

const NOTA = "---\ntipo: sessione\n---\nprima\n\n```gdr-sessione\n# mio commento\nscene:\n  - testo: Il molo # qui\n    fatta: false\n```\n\ndopo ``` strano\n";
const BASE = readFileSync("dati/tipi.yaml", "utf8");

test("un'azione cambia solo il suo blocco", () => {
  const y = scriviBlocco(NOTA, "sessione", (d) => d.setIn(["scene", 0, "fatta"], true));
  assert.equal(y.replace("fatta: true", "fatta: false"), NOTA);
  const z = scriviBlocco(y, "sessione", (d) => aggiungi(d, "note", 'Dice: "no" # davvero\n``` ciao'));
  assert.deepEqual(leggiBlocco(z, "sessione")?.note, ['Dice: "no" # davvero\n``` ciao']);
  assert.ok(z.endsWith("dopo ``` strano\n") && z.includes("# mio commento"));
});
test("blocco vuoto, assente o rotto", () => {
  const v = "```gdr-sessione\n```\n";
  assert.equal(scriviBlocco(v, "sessione", (d) => aggiungi(d, "note", "a")), "```gdr-sessione\nnote:\n  - a\n```\n");
  assert.equal(scriviBlocco("ciao", "sessione", (d) => d.set("a", 1)), "ciao");
  const rotto = "```gdr-sessione\na: [1\n```\n";
  assert.equal(scriviBlocco(rotto, "sessione", (d) => d.set("a", 1)), rotto);
  assert.throws(() => leggiBlocco(rotto, "sessione"));
});
test("dadi", () => {
  assert.equal(tira("2d6+3", () => 0.999)?.totale, 15);
  assert.equal(tira("d20", () => 0)?.totale, 1);
  assert.equal(tira("1d6 - 1d4 + 2", () => 0)?.totale, 2);
  let i = 0; const v = [0, 0.5, 0.9, 0.2];
  const t = tira("4d6kh3", () => v[i++]!)!;
  assert.equal(t.totale, 4 + 6 + 2); assert.equal(racconta(t), "(1) + 4 + 6 + 2");
  for (const f of ["", "ciao", "3", "2d", "d1", "2d6x", "999d6", "2d6 3", "1d20+", "2d63d4"]) assert.equal(tira(f), null, f);
  assert.equal(riesce(12, "<= 12"), true); assert.equal(riesce(13, "<= 12"), false); assert.equal(riesce(1, ""), null);
});
test("modelli: Markdown, senza accesso al codice e senza numeri inventati", () => {
  assert.equal(rendi("{{nome}} {{mod 16}} {{mod 7}}", { nome: "[[A&B]]" }), "[[A&B]] +3 -2");
  assert.equal(rendiCompleto("1d20{{mod forza}}", {}), null);
  assert.equal(rendiCompleto("<= {{for}}", { for: 12 }), "<= 12");
  assert.equal(rendiCompleto("{{danno}}", {}), null);
  assert.ok(!/function|native/.test(rendi("{{constructor}}{{__proto__}}{{constructor.constructor}}", {})));
});
test("una scheda con valori mancanti non inventa e non lascia pezzi a metà", () => {
  const s = leggiModulo(readFileSync("dati/moduli/cairn.yaml", "utf8"), "cairn", [])!.schede.personaggio!;
  assert.equal(rendi(s, { for: 12, pf: 4 }), "**FOR** 12 · **DES** \u2014 · **VOL** \u2014 · **PF** 4/\u2014");
});
test("il modello del nucleo è integro e l'utente lo estende", () => {
  const guai: string[] = [];
  const m = leggiModello(BASE, null, guai);
  assert.deepEqual(guai, []); assert.equal(m.tipi.length, 9);
  const u = leggiModello(BASE, "tipi:\n  nave: { nome: Nave, cartella: ../Navi, campi: { ciurma: { tipo: numero } } }\n  luogo: { campi: { odore: { etichetta: Odore } } }\nrelazioni:\n  salpa_da: { da: [nave], a: [luogo, boh] }\n", guai);
  assert.equal(u.tipi.length, 10); assert.equal(u.tipi.find((t) => t.id === "nave")!.cartella, "Navi");
  assert.ok(u.tipi.find((t) => t.id === "luogo")!.campi.some((c) => c.chiave === "tensione"));
  assert.equal(guai.length, 1);
  assert.equal(leggiModello(BASE, "tipi: [", []).tipi.length, 9);
});
test("il nucleo non nomina un gioco", () => {
  assert.ok(!/d&d|5\.5e|cairn|classe armatura|punti ferita|\bgs\b/i.test(BASE.replace(/#.*/g, "")));
});
test("i moduli sono integri e i loro tiri tirano", () => {
  const m = leggiModello(BASE, null, []);
  for (const f of readdirSync("dati/moduli")) {
    const guai: string[] = [], mod = leggiModulo(readFileSync(`dati/moduli/${f}`, "utf8"), f, guai)!;
    assert.deepEqual(guai, [], f); assert.ok(tira(mod.dado), f);
    for (const [tipo, prove] of Object.entries(mod.tiri)) {
      assert.ok(m.tipi.some((t) => t.id === tipo));
      const dati = Object.fromEntries((mod.campi[tipo] ?? []).map((c) => [c.chiave, c.tipo === "numero" ? 12 : "1d8"]));
      for (const p of prove) { assert.ok(tira(rendiCompleto(p.formula, dati)!), p.nome); if (p.riesce) assert.notEqual(riesce(5, rendiCompleto(p.riesce, dati)), null); }
    }
    for (const s of Object.values(mod.schede)) assert.doesNotThrow(() => rendi(s, {}));
  }
});
test("relazioni nei due versi, le simmetriche una volta", () => {
  const m = leggiModello(BASE, null, []);
  const pl = relazioniFra(m, "personaggio", "luogo").map((r) => (r.inversa ? r.relazione.inversa : r.relazione.etichetta));
  assert.deepEqual(pl, ["Si trova in", "Controlla"]);
  assert.equal(relazioniFra(m, "fazione", "fazione").filter((r) => r.relazione.id === "nemico_di").length, 1);
  assert.equal(relazioniFra(m, "fazione", "fazione").filter((r) => r.relazione.id === "fa_parte_di").length, 2);
});
test("nomi e note nuove", () => {
  assert.equal(nomeFile('  La "Torre" / di [[Sale]]: #1. '), "La Torre di Sale 1");
  assert.equal(nomeFile("../..//"), ""); assert.equal(destinazione("[[Luoghi/Aster|la città]]"), "Luoghi/Aster");
  const t = leggiModello(BASE, null, []).tipi[0]!;
  const n = notaNuova(t, { atmosfera: 'dice "ciao": sì', si_trova_in: ["[[Costa]]"] }, "Testo.");
  assert.ok(n.startsWith('---\ntipo: luogo\natmosfera: "dice \\"ciao\\": sì"\nsi_trova_in:\n  - "[[Costa]]"\n---\n'));
});

test("scontro: ordine, turni che saltano chi è fuori, punti", () => {
  const cc = combattenti({ combattenti: [{ id: "a", nome: "Orco", iniziativa: 12 }, { id: "b", nome: "Kara", gruppo: true, iniziativa: 12 }, { id: "c", nome: "Topo", iniziativa: 18, fuori: true }, { id: "d", nome: "Tardi" }] });
  assert.deepEqual(ordine(cc).map((c) => c.id), ["c", "b", "a", "d"]);
  assert.deepEqual(passa(cc, "", 0), { turno: "b", round: 1 });
  assert.deepEqual(passa(cc, "d", 1), { turno: "b", round: 2 });
  assert.deepEqual(passa(cc, "b", 2, -1), { turno: "d", round: 1 });
  assert.deepEqual(passa(cc, "b", 1, -1), { turno: "b", round: 1 });
  assert.equal(passa(cc.map((c) => ({ ...c, fuori: true })), "a", 1), null);
  assert.equal(nuoviPunti(10, 12, "-15"), 0); assert.equal(nuoviPunti(10, 12, "+5"), 12); assert.equal(nuoviPunti(15, 12, "+5"), 15); assert.equal(nuoviPunti(undefined, 12, "-3"), 9); assert.equal(nuoviPunti(3, 12, "7"), 7); assert.equal(nuoviPunti(3, 12, "x"), null);
  assert.deepEqual(nomi("Goblin x3", ["Goblin 1"]), ["Goblin 2", "Goblin 3", "Goblin 4"]); assert.deepEqual(nomi("Kara", []), ["Kara"]); assert.deepEqual(nomi("Kara", ["Kara"]), ["Kara 1"]); assert.deepEqual(nomi(" x3", []), []);
});
test("sito: esce solo quello che è svelato", () => {
  const nota = "---\ntipo: luogo\nsvelata: true\n---\n\n```gdr-scheda\n```\nSEGRETO1\n\n## Per i giocatori\nUn porto. %%SEGRETO2%%\n\n### Moli\n[[Korbin|Un tale]] e [[Aster]] <script>x</script>\n```gdr-legami\nSEGRETO3\n```\nSEGRETO4\n## Altro\nSEGRETO5\n";
  const t = perIGiocatori(nota);
  assert.ok(!/SEGRETO/.test(t) && /Moli/.test(t));
  assert.ok(!/SEGRETO/.test(perIGiocatori("## Per i giocatori\nciao %%SEGRETO\nancora")));
  assert.equal(perIGiocatori("SEGRETO"), "");
  const h = html(t, (l) => (l === "Aster" ? "Luoghi/Aster.md" : null));
  assert.ok(h.includes("Un tale e <a href=") && !h.includes("Korbin") && !h.includes("<script>"));
  assert.equal(html("- a\n- b\n\n1. c", () => null).replace(/\n/g, ""), "<ul><li>a</li><li>b</li></ul><ol><li>c</li></ol>");
  assert.equal(html("*a* e 2 * 3 * 4 snake_case_x", () => null), "<p><em>a</em> e 2 * 3 * 4 snake_case_x</p>");
  const p: Pagina = { id: "Luoghi/Città Alta.md", nome: 'A "b" <i>', tipo: "Luogo", gruppo: "Luoghi", testo: "x", fatti: [["Genere", "<b>"]], legami: [], immagine: "" };
  const s = sito("M</title>", [p], () => null);
  assert.ok(!s.includes("<i>") && !s.includes("M</title></title>"));
  const id = /article id="([^"]+)"/.exec(s)![1]!; assert.ok(s.includes(`href="#${id}"`) && /^[\w-]+$/.test(id));
});
test("importa il mondo del vault precedente senza perdere niente", () => {
  const vecchie: Vecchia[] = readdirSync("test/vecchie").map((f) => { const t = readFileSync(`test/vecchie/${f}`, "utf8"), m = /^---\n([\s\S]*?)\n---\n/.exec(t)!; return { path: `Mondi/${f}`, nome: f.slice(0, -3), fm: parse(m[1]!), corpo: t.slice(m[0].length) }; });
  const e = importa(vecchie, leggiModello(BASE, null, []));
  assert.equal(e.mondo, "Astaria"); assert.equal(e.note.length, 6 + 2);
  const di = (n: string) => e.note.find((x) => x.a.endsWith(`/${n}.md`))!, fm = (n: string) => parse(di(n).testo.split("---")[1]!);
  const aster = fm("Aster"), corsari = fm("Corsari dell'Ombra"), korbin = fm("Korbin Salmastro");
  assert.deepEqual([aster.tipo, aster.genere, aster.atmosfera, aster.mappa], ["luogo", "insediamento", "umido, salmastro", "[[aster.svg]]"]);
  assert.deepEqual(corsari.controlla, ["[[Aster]]"]); assert.deepEqual(corsari.si_trova_in, ["[[Aster]]"]); assert.deepEqual(corsari.nemico_di, ["[[La Veglia dei Sepolti]]"]);
  assert.deepEqual(korbin.fa_parte_di, ["[[Corsari dell'Ombra]]"]); assert.equal(korbin.gioco.dnd55.destrezza, 17); assert.equal(korbin.giocante, true);
  assert.equal(corsari.vecchio_gdr.territorio, "Le coste e i moli di Aster, lungo la Costa dell'Ombra");
  assert.deepEqual([fm("La mossa di Corsari dell'Ombra").passi, fm("La mossa di Corsari dell'Ombra").passi_totali], [2, 4]);
  const t = di("Aster").testo; assert.ok(t.includes("Nebbia salmastra") && !t.includes("INPUT[") && !t.includes("💡") && !t.includes("## Storia") && !t.includes("rivela"));
  assert.match(perIGiocatori(t), /porto più grande/); assert.equal(aster.svelata, undefined);
  const sc = leggiBlocco(di("Guardiani della Terza Porta").testo, "scontro")!; assert.deepEqual(combattenti(sc).map((c) => c.nome), ["Cultista 1", "Cultista 2", "Cultista 3", "Cultista 4", "Ombra"]);
});
test("i pacchetti si sommano al nucleo", () => {
  const guai: string[] = [], m = leggiModello(BASE, null, guai, [readFileSync("dati/pacchetti/profondo.yaml", "utf8")]);
  assert.deepEqual(guai, []); assert.equal(m.tipi.length, 13);
  const r = m.relazioni.find((x) => x.id === "si_trova_in")!; assert.ok(r.da.includes("personaggio") && r.da.includes("cultura") && r.svelabile);
});

test("tabelle: pesi, dadi dentro la voce, rimandi che non girano in tondo", () => {
  assert.deepEqual(leggiTabella("- Pioggia\n3x Nebbia\n\n# nota\n2 lupi").map((r) => [r.testo, r.da, r.a]), [["Pioggia", 1, 1], ["Nebbia", 2, 4], ["2 lupi", 5, 5]]);
  assert.equal(tiraTabella("{2d4+1} lupi e {boh}", () => null, () => 0)!.testo, "3 lupi e {boh}");
  const t: Record<string, string> = { A: "[[B]]", B: "[[A]]", C: "oro" };
  assert.equal(tiraTabella("[[C]]", (n) => t[n] ?? null, () => 0)!.testo, "oro");
  assert.ok(tiraTabella("[[A]]", (n) => t[n] ?? null, () => 0));
  assert.equal(tiraTabella("[[Manca]]", () => null, () => 0)!.testo, "[[Manca]]"); assert.equal(tiraTabella("\n", () => null), null);
});
test("catalogo: si legge, si cerca, i dadi si tirano", () => {
  const f = (x: object) => JSON.stringify({ formato: "gdr-contenuti", versione: 1, id: "x", voci: [{ id: "a", nome: "Città", riga: "GS 1", genere: "M" }, { id: "b", nome: "Alta città" }, { id: "a", nome: "doppia" }], ...x });
  const r = leggiRaccolta(f({}), "x.json"); assert.equal(r.voci.length, 2);
  assert.deepEqual(cerca(r.voci, "citta").map((v) => v.id), ["a", "b"]); assert.deepEqual(cerca(r.voci, "gs 1").map((v) => v.id), ["a"]);
  for (const k of ["{", f({ formato: "" }), f({ versione: 2 }), f({ id: "../x" }), f({ voci: [] })]) assert.throws(() => leggiRaccolta(k, "x"));
  assert.equal(conDadi("*Tiro per colpire in mischia:* +4, portata 1,5 m. *Colpito:* 5 (1d6 + 2) danni; `dado: 1d4`"), "*Tiro per colpire in mischia:* `dado: 1d20+4`, portata 1,5 m. *Colpito:* 5 (`dado: 1d6 + 2`) danni; `dado: 1d4`");
});
test("l'iniziativa di D&D usa il bonus se c'è, altrimenti la Destrezza", () => {
  const f = leggiModulo(readFileSync("dati/moduli/dnd55.yaml", "utf8"), "dnd", [])!.scontro.iniziativa;
  assert.equal(rendiCompleto(f, { iniziativa: 12, destrezza: 10 }), "1d20+12"); assert.equal(rendiCompleto(f, { iniziativa: 0, destrezza: 14 }), "1d20+0"); assert.equal(rendiCompleto(f, { destrezza: 14 }), "1d20+2"); assert.equal(rendiCompleto(f, {}), null);
});
