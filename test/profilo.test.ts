import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { adatte, confronta } from "../src/cuore/assi";
import { ammette, leggiModello, perGenere, riguarda } from "../src/cuore/modello";
import { BASE } from "../src/cuore/modello-base";
import { conTag, etichette, inRiga, perLeVoci, restanti, tagDi } from "../src/cuore/profilo";
import { parse } from "yaml";

const guai: string[] = [];
const { tipi } = leggiModello(BASE, null, guai, [readFileSync("dati/pacchetti/profondo.yaml", "utf8")]);
const tipo = (id: string) => tipi.find((t) => t.id === id)!;
const nomi = (id: string, fm: object) => etichette(tipo(id), { ...fm }).map((e) => e.nome);

test("le etichette seguono i loro criteri", () => {
  assert.deepEqual(guai, []);
  const viste = new Map<string, string>(),
    nomiVisti = new Map<string, string>();
  for (const t of tipi) {
    const assi = t.campi.filter((c) => c.asse);
    if (assi.length < 2) continue;
    assert.ok(t.profili.length >= 4, `${t.id}: ha degli assi, e poche etichette`);
    for (const r of t.profili) {
      const chi = `${t.id}, ${r.nome}`;
      assert.ok(r.chiede.endsWith("?"), `${chi}: manca la domanda`);
      // Il centro non dice niente: ogni condizione sta da una parte o dall'altra.
      for (const s of r.se) assert.equal(s.soglia, 3, chi);
      assert.equal(new Set(r.se.map((s) => s.asse)).size, r.se.length, `${chi}: due volte lo stesso asse`);
      // Tutti i suoi assi devono poter stare insieme in almeno un genere.
      const tutti = t.generi.length ? t.generi.map((g) => g.nome) : [""],
        generi = tutti.filter((g) => ammette(r.per, [g]));
      const va = (g: string) =>
        r.se.every((s) =>
          riguarda(
            assi.find((c) => c.chiave === s.asse)!,
            [g],
          ),
        );
      // Chi nomina i suoi generi deve valere per tutti; chi ne esclude uno, per almeno uno degli altri.
      const nominati = r.per.some((g) => !g.startsWith("-"));
      assert.ok(nominati ? generi.every(va) : generi.some(va), `${chi}: un asse non riguarda i suoi generi`);
      for (const g of r.per) assert.ok(tutti.includes(g.replace(/^-/, "")), `${chi}: ${g}`);
      // Il tag è uno solo per tutto il vault: lo stesso nome non può voler dire due cose.
      assert.ok(!nomiVisti.has(r.nome), `${chi}: è già di ${nomiVisti.get(r.nome)}`);
      nomiVisti.set(r.nome, t.id);
      // Due nomi diversi per la stessa combinazione sarebbero un'opinione.
      const chiave = `${t.id}|${r.se
        .map((s) => s.asse + s.verso)
        .sort()
        .join()}|${r.per.join()}`;
      assert.ok(!viste.has(chiave), `${chi} e ${viste.get(chiave)}: stesse condizioni`);
      viste.set(chiave, r.nome);
    }
    // Ogni asse serve ad almeno un'etichetta, o sarebbe un numero che non cambia niente.
    for (const c of assi)
      assert.ok(
        t.profili.some((r) => r.se.some((s) => s.asse === c.chiave)),
        `${t.id}: «${c.chiave}» non entra in nessuna etichetta`,
      );
  }
});

test("in ogni genere, un profilo estremo ha sempre un nome e uno di mezzo mai", () => {
  const senza: string[] = [];
  for (const t of tipi.filter((t) => t.profili.length))
    for (const genere of t.generi.length ? t.generi.map((g) => g.nome) : [""]) {
      const suoi = t.campi.filter((c) => c.asse && riguarda(c, [genere]));
      assert.ok(suoi.length >= 2, `${t.id}, ${genere}: ${suoi.length} assi`);
      assert.deepEqual(etichette(t, { genere, ...Object.fromEntries(suoi.map((c) => [c.chiave, 3])) }), []);
      // Tutte le combinazioni in cui ogni asse sta a uno dei due capi.
      for (let i = 0; i < 2 ** suoi.length; i++) {
        const fm = { genere, ...Object.fromEntries(suoi.map((c, k) => [c.chiave, (i >> k) & 1 ? 5 : 1])) };
        const e = etichette(t, fm),
          presi = e.flatMap((x) => x.assi.map((a) => a.campo.chiave));
        assert.ok(e.length <= 2);
        assert.equal(new Set(presi).size, presi.length, "due etichette sullo stesso asse");
        if (!e.length) senza.push(`${t.id}, ${genere}: ${JSON.stringify(fm)}`);
      }
    }
  assert.deepEqual(senza, []);
});

test("un'etichetta tiene conto di che cos'è la nota", () => {
  const grave = { gravita: 5, notorieta: 5 };
  assert.deepEqual(nomi("evento", { genere: "ricorrenza", ...grave }), ["grande festa"]);
  assert.deepEqual(nomi("evento", { genere: "conflitto", ...grave }), ["guerra aperta"]);
  assert.deepEqual(nomi("evento", { genere: "fatto", ...grave }), ["pagina di storia"]);
  assert.deepEqual(nomi("luogo", { genere: "via", integrita: 1, affollamento: 5 }), ["collo di bottiglia"]);
  assert.deepEqual(nomi("luogo", { genere: "edificio", integrita: 1, affollamento: 5 }), ["vita fra le crepe"]);
  assert.deepEqual(nomi("fazione", { genere: "regno", gerarchia: 5, unita: 1 }), ["trono conteso"]);
  assert.deepEqual(nomi("fazione", { genere: "gilda", gerarchia: 5, unita: 1 }), ["vertice conteso"]);
  // Rimasto da quando era un'altra cosa: un regno non è nascosto, e un costrutto non è innaturale.
  assert.deepEqual(nomi("fazione", { genere: "regno", notorieta: 1, influenza: 5 }), []);
  assert.deepEqual(nomi("creatura", { genere: "costrutto", innaturale: 5, visibilita: 5 }), []);
  const costrutto = perGenere(
    tipo("creatura").campi.find((c) => c.chiave === "intelletto")!,
    "costrutto",
  );
  assert.deepEqual(costrutto.poli, ["Automatismo", "Volontà"]);
});

test("vince l'etichetta che spiega di più, e il resto non ripete", () => {
  assert.deepEqual(nomi("fazione", { notorieta: 1, influenza: 5 }), ["potere occulto"]);
  assert.deepEqual(nomi("fazione", { genere: "culto", notorieta: 2, durezza: 4, ideale: 5, opulenza: 5, unita: 1 }), [
    "setta violenta",
    "facciata dorata",
  ]);
  const fm = { coraggio: 5, impulso: 5, sincerita: 1 },
    p = tipo("personaggio");
  assert.deepEqual(restanti(p, fm, etichette(p, fm)), ["mente per abitudine"]);
  assert.equal(inRiga(p, fm), "testa calda, mente per abitudine");
  // Un'etichetta limitata ad alcuni generi non esce per gli altri.
  assert.deepEqual(nomi("luogo", { genere: "insediamento", fortificazione: 5, sicurezza: 1 }), ["ultimo baluardo"]);
  assert.deepEqual(nomi("luogo", { genere: "edificio", fortificazione: 5, sicurezza: 1 }), []);
});

test("lo stesso valore ha le parole del suo genere", () => {
  const g = tipo("fazione").campi.find((c) => c.chiave === "gerarchia")!;
  assert.equal(perGenere(g, "regno").opzioni[4]!.nome, "potere assoluto");
  assert.equal(perGenere(g, "banda").opzioni[4]!.nome, "la parola del capo è legge");
  assert.equal(perGenere(g, "").opzioni[4]!.nome, "obbedienza assoluta");
  for (const t of tipi)
    for (const c of t.campi)
      for (const x of Object.keys(c.generi)) {
        assert.ok(
          t.generi.some((y) => y.nome === x),
          `${t.id}.${c.chiave}: ${x}`,
        );
        assert.ok(riguarda(c, [x]), `${t.id}.${c.chiave}: non riguarda ${x}`);
      }
});

test("i tag del profilo si aggiornano senza toccare gli altri", () => {
  assert.equal(tagDi("regia nell'ombra"), "profilo/regia-nell-ombra");
  assert.deepEqual(conTag(["mio", "profilo/vecchio"], ["potere occulto"]), ["mio", "profilo/potere-occulto"]);
  assert.deepEqual(conTag("mio, #altro", ["trono conteso"]), ["mio", "#altro", "profilo/trono-conteso"]);
  assert.equal(conTag(["mio"], []), null);
  assert.equal(conTag(["profilo/trono-conteso", "mio"], ["trono conteso"]), null);
  assert.deepEqual(conTag(["profilo/trono-conteso"], []), []);
});

test("il profilo decide quali voci possono uscire", () => {
  const voci = ["[durezza>3] fuoco", "[durezza<3] parole", "denaro"];
  assert.deepEqual(adatte(voci, { durezza: 5 }), ["fuoco", "fuoco", "fuoco", "denaro"]);
  assert.deepEqual(adatte(voci, { durezza: 3 }), ["denaro"]);
  assert.deepEqual(adatte(voci, {}), ["fuoco", "parole", "denaro"]);
  assert.deepEqual(adatte(["[durezza>3] fuoco"], { durezza: 1 }), ["fuoco"]);
  // Un villaggio non ha un'integrità: le voci sui muri che cedono non lo riguardano.
  const per = perLeVoci(tipo("luogo"), { genere: "insediamento" });
  assert.deepEqual(adatte(["[integrita<3] crepe", "[affollamento>3] folla"], per), ["folla"]);
  // Negli spunti, ogni condizione è su un asse che il tipo ha.
  const spunti = parse(readFileSync("dati/spunti.yaml", "utf8")) as Record<string, Record<string, string[]>>;
  for (const [t, x] of Object.entries(spunti))
    for (const [k, vv] of Object.entries(x))
      for (const v of vv) {
        const asse = /^\[([a-z_]+)[<>][1-5]\] /.exec(v)?.[1];
        assert.ok(!v.startsWith("[") || v.startsWith("[[") || asse, `${t}.${k}: ${v}`);
        if (asse)
          assert.ok(
            tipo(t).campi.some((c) => c.asse && c.chiave === asse),
            `${t}.${k}: ${asse}`,
          );
      }
});

test("due profili a confronto: dove si scontrano e dove si capiscono", () => {
  const assi = tipo("fazione").campi,
    { attriti, affinita } = confronta(assi, { durezza: 5, ideale: 4, unita: 3 }, { durezza: 1, ideale: 5, unita: 3 });
  assert.deepEqual(
    attriti.map((c) => c.chiave),
    ["durezza"],
  );
  assert.deepEqual(
    affinita.map((c) => c.chiave),
    ["ideale"],
  );
});
