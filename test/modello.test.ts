import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parse } from "yaml";
import {
  aElenco,
  conTipo,
  destinazione,
  cheCose,
  chiaveLegame,
  conMotivo,
  diBase,
  inVista,
  leggibile,
  leggiModello,
  nomeFile,
  titolo,
  notaNuova,
  motivo,
  relazioniFra,
  riguarda,
  daCreare,
  senzaLink,
  eMappa,
} from "../src/cuore/modello";
import { tiraAsse } from "../src/cuore/assi";
import { BASE } from "../src/cuore/modello-base";

test("il modello del nucleo è integro e l'utente lo estende", () => {
  const guai: string[] = [];
  const m = leggiModello(BASE, null, guai);
  assert.deepEqual(guai, []);
  assert.equal(m.tipi.length, 16);
  const u = leggiModello(
    BASE,
    "tipi:\n  nave: { nome: Nave, cartella: ../Navi, campi: { ciurma: { tipo: numero } } }\n  luogo: { campi: { odore: { etichetta: Odore } } }\nrelazioni:\n  salpa_da: { da: [nave], a: [luogo, boh] }\n",
    guai,
  );
  assert.equal(u.tipi.length, 17);
  assert.equal(u.tipi.find((t) => (t.id as string) === "nave")!.cartella, "Navi");
  assert.ok(u.tipi.find((t) => t.id === "luogo")!.campi.some((c) => c.chiave === "tensione"));
  assert.equal(guai.length, 1);
  assert.equal(leggiModello(BASE, "tipi: [", []).tipi.length, 16);
});

test("il nucleo non nomina un gioco", () => {
  assert.ok(!/d&d|5\.5e|cairn|classe armatura|punti ferita|\bgs\b/i.test(BASE.replace(/#.*/g, "")));
});

test("relazioni nei due versi, le simmetriche una volta", () => {
  const m = leggiModello(BASE, null, []);
  const pl = relazioniFra(m, "personaggio", "luogo").map((r) =>
    r.inversa ? r.relazione.inversa : r.relazione.etichetta,
  );
  assert.deepEqual(pl, ["Si trova in", "Viene da", "Controlla", "Rivendica", "Ha creato", "Cerca", "Legato a"]);
  assert.equal(relazioniFra(m, "fazione", "fazione").filter((r) => r.relazione.id === "nemico_di").length, 1);
  assert.equal(relazioniFra(m, "fazione", "fazione").filter((r) => r.relazione.id === "fa_parte_di").length, 2);
});

test("nomi e note nuove", () => {
  assert.equal(nomeFile('  La "Torre" / di [[Sale]]: #1. '), "La Torre di Sale 1");
  assert.equal(nomeFile("../..//"), "");
  // Riservati su Windows, e un nome lungo che non si spezza a metà di un carattere.
  assert.equal(nomeFile("Con"), "Con_");
  assert.equal(nomeFile("Conte Aux"), "Conte Aux");
  assert.equal([...nomeFile("🦊".repeat(200))].length, 120);
  assert.equal(titolo("la gente dei pozzi"), "La gente dei pozzi");
  assert.equal(destinazione("[[Luoghi/Aster|la città]]"), "Luoghi/Aster");
  const t = leggiModello(BASE, null, []).tipi.find((x) => x.id === "luogo")!;
  const n = notaNuova(t, { atmosfera: 'dice "ciao": sì', si_trova_in: ["[[Costa]]"] }, "Testo.");
  assert.ok(n.startsWith('---\ntipo: luogo\natmosfera: "dice \\"ciao\\": sì"\nsi_trova_in:\n  - "[[Costa]]"\n---\n'));
});

test("i pacchetti si sommano al nucleo", () => {
  const guai: string[] = [],
    m = leggiModello(BASE, null, guai, [readFileSync("dati/pacchetti/profondo.yaml", "utf8")]);
  assert.deepEqual(guai, []);
  assert.equal(m.tipi.length, 25);
  const r = m.relazioni.find((x) => x.id === "si_trova_in")!;
  assert.ok(r.da.includes("personaggio") && r.da.includes("cultura") && r.svelabile);
});

test("fuori da Obsidian i link diventano parole, e si riconosce una mappa", () => {
  assert.equal(senzaLink("[[Luoghi/Aster|la città]] e [[Luoghi/Porto#Moli]]"), "la città e Porto Moli");
  assert.deepEqual(["a.png", "b.excalidraw.md", "c.atlasmap", "d.md", "e.gif"].map(eMappa), [
    true,
    true,
    true,
    false,
    false,
  ]);
});

test("una nota nuova scrive bene anche elenchi di voci", () => {
  const t = leggiModello(BASE, null, []).tipi.find((x) => x.id === "luogo")!;
  const voci = [{ nome: "Morso", testo: 'Dice: "ahi"' }];
  const n = notaNuova(t, { azioni: voci, a: ["x"], vuota: [] });
  assert.deepEqual(parse(n.split("---")[1]!), { tipo: "luogo", azioni: voci, a: ["x"] });
});

test("una nota qualsiasi prende un tipo senza perdere niente", () => {
  const luogo = leggiModello(BASE, null, []).tipi.find((x) => x.id === "luogo")!;
  const x = conTipo("---\naliases: [Il Faro]\ntipo: boh\n---\nTesto mio.\n", luogo);
  assert.ok(
    x.startsWith("---\ntipo: luogo\naliases: [Il Faro]\n---\n\n```gdr-scheda\n```\n\nTesto mio.\n\n```gdr-legami"),
  );
  assert.equal(conTipo("", luogo), "---\ntipo: luogo\n---\n\n```gdr-scheda\n```\n\n\n\n```gdr-legami\n```\n");
  assert.equal(conTipo(x, luogo).match(/gdr-scheda/g)!.length, 1);
});

test("fra due note del mondo c'è sempre un legame possibile", () => {
  const m = leggiModello(BASE, null, [], [readFileSync("dati/pacchetti/profondo.yaml", "utf8")]);
  const mondo = m.tipi
    .map((t) => t.id)
    .filter((t) => !["mondo", "sessione", "scontro", "tabella", "indizio"].includes(t));
  for (const da of mondo) for (const a of mondo) assert.ok(relazioniFra(m, da, a).length, `${da} e ${a}`);
});

test("ogni entità ha campi suoi, e un campo vuol dire la stessa cosa ovunque", () => {
  const guai: string[] = [];
  const profondo = readFileSync("dati/pacchetti/profondo.yaml", "utf8");
  const m = leggiModello(BASE, null, guai, [profondo]);
  assert.deepEqual(guai, []);
  const vocabolario: Record<string, unknown> = {
    ...parse(BASE).campi,
    ...parse(profondo).campi,
    ...parse(BASE).assi,
    ...parse(profondo).assi,
  };
  const usati = new Set(m.tipi.flatMap((t) => t.campi.map((c) => c.chiave)));
  // Nel vocabolario non resta niente che nessuno usa, e un pacchetto non ridefinisce un campo del nucleo.
  for (const k of Object.keys(vocabolario)) assert.ok(usati.has(k), k);
  for (const k of Object.keys(parse(profondo).campi)) assert.ok(!(k in parse(BASE).campi), k);
  const relazioni = new Set<string>(m.relazioni.map((r) => r.id));
  for (const t of m.tipi) {
    for (const c of t.campi) {
      assert.ok(c.chiave === "genere" || c.chiave in vocabolario, `${t.id}.${c.chiave}`);
      assert.ok(!relazioni.has(c.chiave), `${c.chiave} è anche una relazione`);
      if (c.tipo === "testo" || c.tipo === "lista") assert.ok(c.aiuto, `${t.id}.${c.chiave}: manca un esempio`);
    }
    if (["tabella", "sessione"].includes(t.id)) continue;
    // Appena scelto il genere si vede qualcosa che gli altri non hanno, ma mai un modulo da compilare.
    for (const g of t.generi.length ? t.generi.map((x) => x.nome) : [""]) {
      const subito = t.campi.filter((c) => diBase(c, [g])).length;
      assert.ok(subito >= 2 && subito <= 9, `${t.id} ${g}: ${subito}`);
    }
    for (const g of t.stanze)
      assert.ok(
        t.generi.some((x) => x.nome === g),
        g,
      );
    for (const g of t.generi) assert.ok(g.descrizione, `${t.id} ${g.nome}`);
  }
  for (const r of m.relazioni) for (const x of r.esclude) assert.ok(relazioni.has(x), x);
});

test("un campo del vocabolario non cambia forma, e un genere sbagliato si dice", () => {
  const guai: string[] = [];
  const m = leggiModello(
    BASE,
    "campi: { odore: { etichetta: Odore } }\ntipi:\n  luogo:\n    generi: { nave: porta altrove }\n    campi:\n      odore: { per: [nave] }\n      livelli: { tipo: testo }\n      clima: { per: [boh] }\n",
    guai,
  );
  const luogo = m.tipi.find((t) => t.id === "luogo")!;
  const odore = luogo.campi.find((c) => c.chiave === "odore")!;
  assert.deepEqual([odore.etichetta, riguarda(odore, ["nave"]), riguarda(odore, ["regione"])], ["Odore", true, false]);
  assert.ok(!luogo.campi.some((c) => c.chiave === "livelli"));
  assert.equal(guai.length, 2);
});

test("il motivo di un legame è il testo del suo link", () => {
  assert.equal(motivo("[[Voss|gli ha ucciso il fratello]]"), "gli ha ucciso il fratello");
  assert.equal(motivo("[[Voss]]"), "");
  assert.equal(motivo("Voss"), "");
  assert.equal(
    conMotivo("[[Personaggi/Voss|vecchio]]", " un debito | [grosso] "),
    "[[Personaggi/Voss|un debito grosso]]",
  );
  assert.equal(conMotivo("[[Voss|vecchio]]", ""), "[[Voss]]");
  assert.equal(conMotivo("Voss", "soci"), "[[Voss|soci]]");
});

test("una comparsa sta in quattro righe, più il ruolo nella storia", () => {
  const t = leggiModello(BASE, null, []).tipi.find((x) => x.id === "personaggio")!;
  const subito = (g: string) => t.campi.filter((c) => diBase(c, [g])).map((c) => c.chiave);
  assert.deepEqual(subito("comparsa"), ["genere", "ruolo", "aspetto", "modi", "frase"]);
  assert.deepEqual(subito(""), ["genere", "ruolo", "aspetto"]);
  assert.equal(t.campi[0]!.etichetta, "Ruolo nella storia");
});

test("una creatura unica ha una volontà sua, di qualunque tipo sia", () => {
  const t = leggiModello(BASE, null, []).tipi.find((x) => x.id === "creatura")!;
  const subito = (fm: object) => t.campi.filter((c) => diBase(c, cheCose(t.campi, { ...fm }))).map((c) => c.chiave);
  assert.equal(t.generi.length, 14);
  assert.ok(!subito({ genere: "drago" }).includes("piano"));
  assert.ok(["tana", "piano", "vuole", "orgoglio"].every((k) => subito({ genere: "drago", unica: true }).includes(k)));
  assert.ok(!subito({ genere: "bestia", unica: false }).includes("tana"));
});

test("il mondo è uno solo: niente relazioni, perché tutto ci sta già dentro", () => {
  const m = leggiModello(BASE, null, []);
  const mondo = m.tipi.find((t) => t.id === "mondo")!;
  assert.deepEqual(
    m.tipi.filter((t) => t.uno).map((t) => t.id),
    ["mondo"],
  );
  assert.ok(!m.relazioni.some((r) => [...r.da, ...r.a].includes("mondo")));
  assert.ok(notaNuova(mondo, { in_breve: "Un arcipelago" }).includes("gdr-legami"), "il testo sta fra i due blocchi");
  assert.ok(conTipo("Testo.", mondo).includes("gdr-legami"));
});

test("ogni entità ha la forma sua, e un tipo che non la dice si legge lo stesso", () => {
  const guai: string[] = [];
  const m = leggiModello(
    BASE,
    "tipi:\n  nave: { nome: Nave, campi: { ciurma: { etichetta: Ciurma } } }\n  luogo: { scheda: { forte: [boh], legami: [-guida] } }\n",
    guai,
    [readFileSync("dati/pacchetti/profondo.yaml", "utf8")],
  );
  assert.equal(guai.length, 2);
  const forma = (id: string) => m.tipi.find((t) => t.id === id)!.scheda;
  assert.deepEqual([forma("nave").immagine, forma("nave").forte], ["fascia", []]);
  assert.deepEqual([forma("personaggio").immagine, forma("fazione").immagine], ["ritratto", "stemma"]);
  for (const t of m.tipi)
    if (!["nave", "luogo", "sessione", "scontro", "tabella"].includes(t.id)) assert.ok(t.scheda.forte.length, t.id);
});

test("ogni campo e ogni relazione di un tipo stanno in una sezione sola", () => {
  const profondo = readFileSync("dati/pacchetti/profondo.yaml", "utf8");
  const m = leggiModello(BASE, null, [], [profondo]);
  const grezzi = { ...parse(BASE).tipi, ...parse(profondo).tipi };
  for (const t of m.tipi) {
    if (["tabella", "sessione"].includes(t.id)) continue;
    assert.ok(t.sezioni.length >= 3, `${t.id}: ${t.sezioni.length} sezioni`);
    const nominati: string[] = Object.values(grezzi[t.id].sezioni as Record<string, string[]>).flat();
    assert.equal(new Set(nominati).size, nominati.length, `${t.id}: ripetuti in ${nominati}`);
    const relazioni = m.relazioni.flatMap((r) => [
      ...(r.da.includes(t.id) ? [chiaveLegame(r, false)] : []),
      ...(r.a.includes(t.id) ? [chiaveLegame(r, true)] : []),
    ]);
    // «In breve» presenta la nota, il genere la definisce: stanno in testa, fuori dalle sezioni.
    const suoi = t.campi
      .filter((c) => !c.asse && !c.pannello)
      .map((c) => c.chiave)
      .filter((k) => !["genere", "in_breve"].includes(k));
    assert.deepEqual([...nominati].sort(), [...new Set([...suoi, ...relazioni])].sort(), t.id);
  }
});

test("chi collega vede prima il rapporto più naturale", () => {
  const m = leggiModello(BASE, null, []);
  assert.equal(relazioniFra(m, "missione", "personaggio")[0]!.nome, "Affidata da");
  assert.ok(!relazioniFra(m, "luogo", "luogo").some((v) => ["Luoghi", "Capoluogo"].includes(v.nome)));
});

test("ogni entità ha i suoi assi: due poli, cinque gradi tutti diversi", () => {
  const guai: string[] = [];
  const profondo = readFileSync("dati/pacchetti/profondo.yaml", "utf8");
  const m = leggiModello(BASE, null, guai, [profondo]);
  assert.deepEqual(guai, []);
  const campi = { ...parse(BASE).campi, ...parse(profondo).campi };
  const usati = new Set<string>();
  for (const t of m.tipi) {
    const assi = t.campi.filter((c) => c.asse);
    if (!["sessione", "tabella"].includes(t.id)) assert.ok(assi.length >= 2, `${t.id}: ${assi.length} assi`);
    // Un tipo non ne mostra mai tanti da non poterli guardare insieme.
    for (const g of t.generi.length ? t.generi.map((x) => x.nome) : [""])
      assert.ok(assi.filter((c) => riguarda(c, [g])).length <= 9, `${t.id} ${g}`);
    for (const c of assi) {
      usati.add(c.chiave);
      assert.ok(!(c.chiave in campi), `${c.chiave} è anche un campo`);
      assert.equal(c.poli.length, 2, c.chiave);
      assert.notEqual(c.poli[0], c.poli[1], c.chiave);
      assert.deepEqual(
        c.opzioni.map((o) => o.valore),
        ["1", "2", "3", "4", "5"],
      );
      assert.equal(new Set(c.opzioni.map((o) => o.nome)).size, 5, `${t.id}.${c.chiave}`);
      assert.ok(c.segreto, `${c.chiave} finirebbe nel sito`);
    }
  }
  for (const k of [...Object.keys(parse(BASE).assi), ...Object.keys(parse(profondo).assi)]) assert.ok(usati.has(k), k);
  const male: string[] = [];
  leggiModello(BASE, "assi: { boh: { poli: [A, B], gradi: [x, y] } }\ntipi: { luogo: { assi: { boh: {} } } }", male);
  assert.equal(male.length, 1);
});

test("un asse a caso resta fra 1 e 5, e attorno a un altro gli somiglia", () => {
  assert.deepEqual([tiraAsse(() => 0), tiraAsse(() => 0.5), tiraAsse(() => 0.99)], [1, 3, 5]);
  assert.deepEqual([tiraAsse(() => 0, 5), tiraAsse(() => 0.99, 5), tiraAsse(() => 0.99, 1)], [4, 5, 2]);
});

test("le linguette coprono tutte le sezioni, una volta ciascuna", () => {
  const { tipi } = leggiModello(BASE, null, []);
  const con = tipi.filter((t) => t.linguette.length);
  assert.ok(con.length >= 7);
  for (const t of con) {
    const sezioni = t.linguette.flatMap((l) => l.sezioni);
    assert.deepEqual([...sezioni].sort(), t.sezioni.map((x) => x.titolo).sort(), t.id);
    const pezzi = t.linguette.flatMap((l) => l.pezzi);
    assert.equal(new Set(pezzi).size, pezzi.length, t.id);
    assert.ok(pezzi.includes("assi"), t.id);
    assert.ok(t.linguette.length <= 4, `${t.id}: troppe linguette`);
  }
});

test("in vista i campi di base e quelli già usati; gli altri si cercano", () => {
  const t = leggiModello(BASE, null, []).tipi.find((x) => x.id === "luogo")!;
  const liberi = t.campi.filter((c) => !diBase(c, []) && !c.asse).slice(0, 6);
  const usato = new Set([liberi[4]!.chiave]);
  assert.deepEqual(inVista(liberi, [], usato), [liberi[4]]);
  assert.deepEqual(inVista(liberi, [], new Set()), liberi.slice(0, 2));
  // Per cercarne due non vale la pena di nasconderli.
  assert.deepEqual(inVista(liberi.slice(0, 2), [], new Set()), liberi.slice(0, 2));
});

test("i nomi fra parentesi quadre senza una nota si possono creare, una volta sola", () => {
  const ce = (l: string) => l.includes("Porto");
  assert.deepEqual(daCreare("Da [[Porto]] a [[Miniera|la miniera]], poi ancora [[Miniera]]", ce), ["Miniera"]);
  assert.deepEqual(daCreare("Nessun nome", ce), []);
});

test("una scelta multipla legge anche il testo di prima, e divide solo ciò che è un elenco", () => {
  const luogo = leggiModello(BASE, null, []).tipi.find((t) => t.id === "luogo")!,
    c = luogo.campi.find((x) => x.chiave === "economia")!;
  assert.equal(c.tipo, "scelte");
  assert.ok(c.libera);
  assert.equal(leggibile(c, "Pesca, e un porto troppo grande"), "Pesca, e un porto troppo grande");
  assert.equal(leggibile(c, ["pesca", "sale"]), "pesca, sale");
  assert.deepEqual(aElenco(c, "pesca, contrabbando di sale"), ["pesca", "contrabbando di sale"]);
  assert.deepEqual(aElenco(c, "stoffe, spezie, vetro soffiato"), ["stoffe", "spezie", "vetro soffiato"]);
  // Una frase con le sue virgole resta una frase.
  assert.deepEqual(aElenco(c, "riparano, meglio di chiunque altro"), ["riparano, meglio di chiunque altro"]);
});
