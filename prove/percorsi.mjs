// I percorsi di chi usa il vault, dall'inizio alla fine, in un Obsidian vero: `npm run prove`.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { apri } from "./obsidian.mjs";

let o;
before(
  async () => {
    o = await apri();
  },
  { timeout: 300000 },
);
after(() => o?.chiudi());
const prova = (nome, fn) => test(nome, { timeout: 120000 }, fn);

prova("il primo avvio crea un mondo già collegato", async () => {
  const { pagina, leggi, attendi } = o;
  await pagina.fill("#gdr-mondo", "Astaria");
  await pagina.fill("#gdr-premessa", "Un arcipelago conteso");
  await pagina.fill("#gdr-luogo", "Aster");
  await pagina.fill("#gdr-chi", "Mara");
  await pagina.getByRole("button", { name: "Crea il mondo" }).or(pagina.locator(".gdr button.mod-cta")).first().click();
  await attendi(2000);
  assert.match(await leggi("Mondo/Astaria.md"), /in_breve: "?Un arcipelago conteso/);
  assert.match(await leggi("Personaggi/Mara.md"), /si_trova_in:\n\s+- "\[\[Aster\]\]"/);
});

prova("una scheda si legge e si modifica con un clic", async () => {
  const { qui, dentro, leggi, pagina, attendi, nota } = o;
  await dentro((n) =>
    n.note.crea("personaggio", "Voss", {
      genere: "antagonista",
      in_breve: "Capo dei Corsari",
      mossa: "Corrompe il guardiano di [[Aster]]",
      verso_di_voi: "ostile",
      si_trova_in: ["[[Aster]]"],
    }),
  );
  await attendi(1200);
  await nota("Voss");
  await qui(".gdr-carte .gdr-valore", { hasText: "Corrompe" }).click({ position: { x: 5, y: 5 } });
  await qui(".gdr-scheda textarea").fill("Corrompe il custode di [[Aster]]");
  await pagina.keyboard.press("Enter");
  await attendi(1000);
  assert.match(await leggi("Personaggi/Voss.md"), /mossa: .*custode di \[\[Aster\]\]/);
  assert.equal(await qui(".gdr-scheda textarea").count(), 0);
});

prova("rinominare una nota aggiorna i link in una frase e nei blocchi", async () => {
  const { dentro, leggi, attendi } = o;
  await dentro(async (n) => {
    const testo = '---\ntipo: luogo\ngenere: dungeon\n---\n\n```gdr-stanze\nstanze:\n  - nome: "[[Aster]]"\n```\n';
    await n.app.vault.create("Luoghi/Cripta.md", testo);
    await new Promise((ok) => setTimeout(ok, 1500));
    n.app.vault.setConfig("alwaysUpdateLinks", true);
    await n.app.fileManager.renameFile(n.note.file("Luoghi/Aster.md"), "Luoghi/Porto d'Oro.md");
  });
  await attendi(2500);
  assert.match(await leggi("Personaggi/Voss.md"), /custode di \[\[Porto d'Oro\]\]/);
  assert.match(await leggi("Luoghi/Cripta.md"), /nome: .*\[\[Porto d'+Oro\]\]/);
});

prova("il tempo che passa muove gli orologi", async () => {
  const { dentro, leggi, attendi } = o;
  await dentro(async (n) => {
    await n.tempo.decidi("12 marzo 1021");
    await n.note.crea("fazione", "Gilda dei Fari", {
      genere: "gilda",
      obiettivo: "Monopolio dei fari",
      passi: 2,
      passi_totali: 4,
      presagi: ["Pedaggi", "Un faro spento", "Sciopero dei pescatori", "Porto chiuso"],
      ogni: 7,
      mosso_il: "12 marzo 1021",
    });
    await new Promise((ok) => setTimeout(ok, 1200));
    await n.tempo.passa(7);
  });
  await attendi(1200);
  assert.match(await leggi("Fazioni/Gilda dei Fari.md"), /passi: 3\n/);
});

prova("la Home dice che cosa manca, le tabelle mostrano il mondo", async () => {
  const { dentro, pagina, attendi, qui } = o;
  await dentro((n) => n.note.crea("missione", "Il faro spento", { genere: "indagine", status: "active" }));
  await attendi(1200);
  await dentro((n) => n.apriHome());
  await attendi(800);
  await pagina.locator(".gdr-home button", { hasText: "Da completare" }).click();
  assert.match(await pagina.locator(".gdr-home").innerText(), /Missioni senza committente\s+Il faro spento/);
  await dentro((n) => n.apriTabelle("Missioni"));
  await attendi(2500);
  assert.match(await qui(".view-content").innerText(), /Il faro spento[\s\S]*attiva/);
});

prova("una sessione propone dal mondo, e si gioca", async () => {
  const { dentro, qui, leggi, attendi } = o;
  await dentro((n) => n.sessioni.nuova());
  await attendi(1500);
  assert.match(await qui(".gdr-sessione").innerText(), /Proposte dal mondo[\s\S]*Porto chiuso/);
  await qui(".gdr-proposta", { hasText: "Porto chiuso" }).locator("button").click();
  await attendi(900);
  await qui(".gdr-schede button", { hasText: "Gioca" }).click();
  await qui(".gdr-voce input").first().check();
  await attendi(900);
  assert.match(await leggi("Sessioni/Sessione 1.md"), /Porto chiuso \(\[\[Gilda dei Fari\]\]\)\n\s+fatta: true/);
});

prova("uno scontro finisce in Atlas, e la sessione sopra la mappa", async () => {
  const { dentro, pagina, attendi, nota, qui } = o;
  await dentro(async (n) => {
    await n.note.crea("scontro", "Moli");
    await new Promise((ok) => setTimeout(ok, 800));
    await n.scontri.schieraScritto("Scontri/Moli.md", "Voss");
  });
  await nota("Moli");
  await qui(".gdr-scontro button", { hasText: "Porta in Atlas" }).click();
  await attendi(4000);
  const { token, scena } = await dentro(async (n) => {
    const { api } = n.atlas,
      collectionId = api.collections.defaultId();
    api.assetManager.close();
    const tela = document.createElement("canvas");
    tela.width = tela.height = 800;
    tela.getContext("2d").fillRect(0, 0, 800, 800);
    const image = await (await new Promise((ok) => tela.toBlob(ok))).arrayBuffer();
    const { scenePath } = await api.libraryMaps.create({ collectionId, name: "Moli", image, createScene: true });
    return { token: (await api.libraryTokens.list(collectionId)).map((t) => t.name), scena: scenePath };
  });
  assert.ok(token.includes("Voss"), token.join());
  await attendi(1500);
  await pagina.evaluate((f) => window.app.workspace.openLinkText(f, "", "tab"), scena);
  await attendi(4000);
  await dentro((n) => n.atlas.regia());
  const regia = pagina.locator(".gdr-regia");
  await regia.waitFor();
  assert.match(await regia.innerText(), /Sessione 1/);
  await regia.locator(".gdr-voce input").first().click();
  await attendi(900);
  assert.match(await o.leggi("Sessioni/Sessione 1.md"), /fatta: false/);
  await regia.getByLabel("Chiudi la regia").click();
  assert.equal(await regia.count(), 0);
});

prova("il sito dei giocatori non contiene segreti", async () => {
  const { dentro, leggi, attendi } = o;
  await dentro((n) =>
    n.note.cambiaFm(n.note.file("Personaggi/Voss.md"), (fm) => {
      fm.svelata = true;
      fm.piano = "Affondare la flotta";
    }),
  );
  await attendi(1000);
  const pagina = await leggi(await dentro((n) => n.sito.genera(false)));
  assert.match(pagina, /Capo dei Corsari/);
  assert.doesNotMatch(pagina, /Affondare la flotta|Corrompe/);
});

prova("il vecchio vault si importa intero", async () => {
  const { dentro, pagina, attendi, leggi } = o;
  const vecchie = readdirSync("test/vecchie").map((f) => [f, readFileSync(`test/vecchie/${f}`, "utf8")]);
  await dentro(async (n, note) => {
    await n.app.vault.createFolder("Mondi");
    for (const [nome, testo] of note) await n.app.vault.create(`Mondi/${nome}`, testo);
  }, vecchie);
  await attendi(2500);
  await dentro((n) => void n.importazione.chiedi());
  await pagina.locator(".modal button", { hasText: "Importa" }).click();
  await attendi(5000);
  assert.match(await leggi("Fazioni/Corsari dell'Ombra.md"), /territorio: /);
});

prova("nessun errore del plugin per tutto il giro", () => {
  assert.deepEqual(
    o.errori.filter((e) => /gdr-nucleo/i.test(e)),
    [],
  );
});
