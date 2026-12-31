import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { leggiModello } from "../src/cuore/modello";
import { html, incontrati, perIGiocatori, senzaIdentita, senzaMandanti, sito, type Pagina } from "../src/cuore/sito";
import { BASE } from "../src/cuore/modello-base";

test("sito: esce solo quello che è svelato", () => {
  const nota =
    "---\ntipo: luogo\nsvelata: true\n---\n\n```gdr-scheda\n```\nSEGRETO1\n\n## Per i giocatori\nUn porto. %%SEGRETO2%%\n\n### Moli\n[[Korbin|Un tale]] e [[Aster]] <script>x</script>\n```gdr-legami\nSEGRETO3\n```\nSEGRETO4\n## Altro\nSEGRETO5\n";
  const t = perIGiocatori(nota);
  assert.ok(!/SEGRETO/.test(t) && /Moli/.test(t));
  assert.ok(!/SEGRETO/.test(perIGiocatori("## Per i giocatori\nciao %%SEGRETO\nancora")));
  assert.equal(perIGiocatori("SEGRETO"), "");
  const h = html(t, (l) => (l === "Aster" ? "Luoghi/Aster.md" : null));
  assert.ok(h.includes("Un tale e <a href=") && !h.includes("Korbin") && !h.includes("<script>"));
  assert.equal(
    html("- a\n- b\n\n1. c", () => null).replace(/\n/g, ""),
    "<ul><li>a</li><li>b</li></ul><ol><li>c</li></ol>",
  );
  assert.equal(
    html("*a* e 2 * 3 * 4 snake_case_x", () => null),
    "<p><em>a</em> e 2 * 3 * 4 snake_case_x</p>",
  );
  const p: Pagina = {
    id: "Luoghi/Città Alta.md",
    nome: 'A "b" <i>',
    tipo: "Luogo",
    gruppo: "Luoghi",
    testo: "x",
    fatti: [["Genere", "<b>"]],
    legami: [],
    immagine: "",
  };
  const s = sito("M</title>", [p], () => null);
  assert.ok(!s.includes("<i>") && !s.includes("M</title></title>"));
  const id = /article id="([^"]+)"/.exec(s)![1]!;
  assert.ok(s.includes(`href="#${id}"`) && /^[\w-]+$/.test(id));
});

test("sito: i campi che servono solo al master sono tutti riservati", () => {
  const m = leggiModello(BASE, null, [], [readFileSync("dati/pacchetti/profondo.yaml", "utf8")]);
  const pubblici = m.tipi.flatMap((t) => t.campi.filter((c) => !c.segreto).map((c) => `${t.id}.${c.chiave}`));
  for (const k of [
    "campagna.cambia",
    "luogo.difese",
    "personaggio.addosso",
    "evento.testimoni",
    "fazione.manca",
    "legge.interesse",
  ])
    assert.ok(!pubblici.includes(k), k);
  // I campi «Segreto», «Aggancio» e «Prossima mossa» sono sempre riservati.
  for (const k of pubblici) assert.doesNotMatch(k, /\.(verita|gancio|mossa|debolezza|vuole|teme|sa)$/);
  // La difesa di una missione è quella organizzata dal gruppo.
  assert.ok(pubblici.includes("missione.difese"));
});

test("sito: una scena non dice chi c'è dietro, se non è svelato", () => {
  const t = "- La campana tace ([[Lapo Senzaluce]])\n- Parlano con [[Agnese]] ([[Ponte Sordo|al ponte]])";
  assert.equal(
    senzaMandanti(t, (l) => l === "Ponte Sordo"),
    "- La campana tace\n- Parlano con [[Agnese]] ([[Ponte Sordo|al ponte]])",
  );
});

test("sito: in cima c'è l'ultima serata, e le sessioni vanno dalla più recente", () => {
  const una = (n: number, testo: string): Pagina => ({
    id: `Sessioni/Sessione ${n}.md`,
    nome: `Sessione ${n}`,
    tipo: "Sessione",
    gruppo: "Sessioni",
    testo,
    fatti: [],
    legami: [],
    immagine: "",
    sessione: { numero: n, quando: `${n} marzo` },
  });
  const s = sito("Brumafonda", [una(2, "Il faro"), una(10, "Il molo brucia"), una(11, " ")], () => null, {
    aspetto: "notte",
    premessa: "Una <valle>",
  });
  // L'undicesima sessione è priva di riassunto.
  assert.match(s, /L'ultima volta&#44; 10 marzo|L'ultima volta, 10 marzo/);
  assert.match(s, /class="u">.*Sessione 10.*Il molo brucia/s);
  const elenco = /<nav>.*<\/nav>/s.exec(s)![0];
  assert.deepEqual(elenco.match(/>Sessione \d+/g), [">Sessione 11", ">Sessione 10", ">Sessione 2"]);
  assert.ok(s.includes("color-scheme:dark;") && !s.includes("<valle>"));
  assert.ok(sito("M", [], () => null, { aspetto: "boh" }).includes("light-dark(#fbf8f2"));
});

test("la mappa del mondo sta in prima pagina solo se la sua pagina ce l'ha", () => {
  const mondo = {
    id: "Mondo/Cortia.md",
    nome: "Cortia",
    tipo: "Mondo",
    gruppo: "Mondo",
    testo: "",
    fatti: [] as [string, string][],
    legami: [] as [string, string[]][],
    immagine: "",
  };
  const carta = { larga: 200, alta: 100, luoghi: [], viaggio: [], qui: null };
  const con = (mappa?: string) =>
    sito("Cortia", [{ ...mondo, ...(mappa && { mappa: { ...carta, immagine: mappa } }) }], () => null, {
      mondoId: mondo.id,
    });
  assert.ok(con("data:x").includes('<div class="c"'));
  // L'immagine è incorporata una sola volta, per ridurre la dimensione del file.
  assert.equal(con("data:x").split("data:x").length, 2);
  assert.ok(!con().includes('<div class="c"'));
});

test("il sito ricorda chi hanno incontrato: gli ultimi visti prima, e solo chi non è dei giocatori", () => {
  const una = (id: string, piu: Partial<Pagina>): Pagina => ({
    id,
    nome: id,
    tipo: "",
    gruppo: "",
    testo: "",
    fatti: [],
    legami: [],
    immagine: "",
    ...piu,
  });
  const pagine = [una("Ilda", { presenta: "Locandiera <b>" }), una("Teo", { presenta: "" }), una("Bruna", {})],
    sessioni = [
      una("S2", { testo: "[[Teo|il vecchio]] parla con [[Bruna]]", sessione: { numero: 2, quando: "" } }),
      una("S1", { testo: "[[Ilda]], [[Teo]] e [[Nascosto]]", sessione: { numero: 1, quando: "" } }),
    ];
  const trova = (l: string) => pagine.find((p) => p.id === l)?.id ?? null;
  assert.deepEqual(
    incontrati(sessioni, pagine, trova).map((x) => [x.chi.id, x.dove.id]),
    [
      ["Teo", "S2"],
      ["Ilda", "S1"],
    ],
  );
  const s = sito("M", [...sessioni, ...pagine], trova);
  assert.match(s, /Personaggi incontrati[\s\S]*Locandiera &#60;b&#62;/);
  assert.doesNotMatch(s, /Nascosto<\/a>/);
  assert.ok(!sito("M", pagine, trova).includes("Personaggi incontrati"));
});

test("chi va con un altro nome non si riconosce dal collegamento", () => {
  const soprannomi = (l: string) => (l === "Ilda Moro" ? ["la Rossa"] : []);
  assert.equal(
    senzaIdentita("[[Ilda Moro|La rossa]] saluta [[Ilda Moro|Ilda]], [[Ilda Moro]] e [[Teo|il vecchio]]", soprannomi),
    "La rossa saluta [[Ilda Moro|Ilda]], [[Ilda Moro]] e [[Teo|il vecchio]]",
  );
});

test("la bacheca e il diario ci sono solo se hanno qualcosa da dire", () => {
  const vuoto = sito("M", [], () => null);
  assert.ok(!vuoto.includes("Bacheca") && !vuoto.includes("Diario"));
  const avviso = {
    id: "a",
    nome: "Il <dazio>",
    testo: "Trovare [[Teo]]",
    attiva: false,
    dettagli: ["Ricompensa: 5 mo"],
  };
  const s = sito("M", [], () => null, { bacheca: [avviso] });
  assert.match(s, /Bacheca delle missioni<\/h2><h3>Disponibili/);
  assert.match(s, /Il &#60;dazio&#62;<\/a> Trovare Teo <small class="t">Ricompensa: 5 mo/);
  assert.ok(!s.includes("In corso</h3>"));
});

test("sito: i gruppi lunghi partono chiusi solo quando le pagine sono molte, e una pagina vuota lo dice", () => {
  const una = (n: number, gruppo: string): Pagina => ({
    id: `${gruppo}/${n}.md`,
    nome: `${gruppo} ${n}`,
    tipo: "Luogo",
    gruppo,
    testo: n ? "Un testo" : "",
    fatti: [],
    legami: [],
    immagine: "",
  });
  const di = (quante: number, gruppo: string) => Array.from({ length: quante }, (_, n) => una(n, gruppo));
  const aperti = (s: string) => [...s.matchAll(/<details( open)?><summary>(\S+)/g)].map((m) => [m[2], !!m[1]]);
  assert.deepEqual(aperti(sito("M", [...di(20, "Luoghi"), ...di(3, "Fazioni")], () => null)), [
    ["Luoghi", true],
    ["Fazioni", true],
  ]);
  const grande = sito("M", [...di(50, "Luoghi"), ...di(3, "Fazioni")], () => null);
  assert.deepEqual(aperti(grande), [
    ["Luoghi", false],
    ["Fazioni", true],
  ]);
  assert.equal(grande.split("Non ci sono ancora informazioni.").length, 3);
});
