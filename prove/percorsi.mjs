/** @file Test end-to-end dei principali flussi d'uso, eseguiti in Obsidian. */
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { mappaAzgaar } from "./mappa-azgaar.mjs";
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

/** Apre il menu «⋯» più vicino per le azioni secondarie. */
const daMenu = async (dove, voce) => {
  await dove.locator(".gdr-altre").first().click();
  await o.pagina.locator(".menu-item", { hasText: voce }).first().click();
};
/** Apre una sezione richiusa. */
const apriSezione = async (titolo) => {
  const b = o.qui(".gdr-ripiega", { hasText: titolo }).first();
  if ((await b.getAttribute("aria-expanded")) === "false") await b.click();
};
/** Seleziona un elemento dal menu «Aggiungi». */
const aggiungiA = async (voce, dove = "") => {
  await o.qui(`${dove} .gdr-tutto`.trim()).first().click();
  await o.pagina.locator(".prompt-input").fill(voce);
  await o.pagina.locator(".suggestion-item", { hasText: voce }).first().click();
};

prova("il primo avvio crea un mondo già collegato", async () => {
  const { pagina, leggi, attendi } = o;
  await pagina.fill("#gdr-mondo", "Astaria");
  await pagina.fill("#gdr-premessa", "Un arcipelago conteso");
  await pagina.fill("#gdr-luogo", "Aster");
  await pagina.fill("#gdr-chi", "Mara");
  await pagina.fill("#gdr-gente", "Gente dei fari");
  await pagina.getByRole("button", { name: "Crea il mondo" }).or(pagina.locator(".gdr button.mod-cta")).first().click();
  await attendi(2000);
  assert.match(await leggi("Mondo/Astaria.md"), /in_breve: "?Un arcipelago conteso/);
  // Luogo e personaggio sono già presenti: il passo successivo è la scrittura.
  assert.match(await pagina.locator(".gdr-primi-passi").innerText(), /2 di 5/);
  assert.match(
    await pagina.locator(".gdr-primi-passi li", { has: pagina.locator(".mod-cta") }).innerText(),
    /Scrivere/,
  );
  assert.match(await leggi("Luoghi/Aster.md"), /appartiene_a:\n\s+- "\[\[Gente dei fari\]\]"/);
  assert.match(await leggi("Personaggi/Mara.md"), /si_trova_in:\n\s+- "\[\[Aster\]\]"/);
});

prova("la modalità app mette il menu del mondo al posto dei file, e si toglie senza lasciare tracce", async () => {
  const { dentro, pagina, attendi } = o;
  const menu = pagina.locator(".gdr-naviga"),
    nastro = pagina.locator(".workspace-ribbon").first();
  // Impostazione predefinita dei mondi nuovi.
  assert.ok(await menu.isVisible());
  assert.ok(!(await nastro.isVisible()));
  await menu.locator(".gdr-ramo-menu button", { hasText: "Luoghi" }).click();
  await menu.locator("button", { hasText: "Aster" }).click();
  await attendi(900);
  assert.equal(await dentro(() => app.workspace.getActiveFile().path), "Luoghi/Aster.md");
  assert.equal(await menu.locator('[aria-current="page"]').innerText(), "Aster");
  await menu.locator("input").fill("mar");
  await pagina.keyboard.press("Enter");
  await attendi(900);
  assert.equal(await dentro(() => app.workspace.getActiveFile().path), "Personaggi/Mara.md");
  await dentro((n) => n.interfaccia.cambia(false));
  await attendi(700);
  assert.equal(await menu.count(), 0);
  assert.ok(await nastro.isVisible());
  assert.ok(await pagina.locator(".nav-files-container").first().isVisible());
  await dentro((n) => n.interfaccia.cambia(true));
  await attendi(500);
});

prova("i temi si scelgono dal menu, valgono per tutta la finestra e si tolgono", async () => {
  const { dentro, pagina, attendi } = o;
  const corpo = () => dentro(() => document.body.className),
    foglio = () => dentro(() => getComputedStyle(document.body).getPropertyValue("--background-primary").trim());
  assert.match(await corpo(), /gdr-tema-ardesia/);
  await pagina.locator('.gdr-naviga [aria-label="Tema"]').click();
  await pagina.locator(".gdr-temi button", { hasText: "Pergamena" }).click();
  await attendi(300);
  await pagina.locator(".modal button", { hasText: "Chiaro" }).click();
  await attendi(300);
  assert.equal(await foglio(), "#fbf5e6");
  await pagina.locator(".modal button", { hasText: "Scuro" }).click();
  await attendi(300);
  assert.equal(await foglio(), "#231c15");
  assert.equal((await corpo()).match(/gdr-tema-/g).length, 1);
  await pagina.locator(".gdr-temi button", { hasText: "Obsidian" }).click();
  await attendi(300);
  assert.doesNotMatch(await corpo(), /gdr-tema-/);
  await pagina.locator(".gdr-temi button", { hasText: "Ardesia" }).click();
  await pagina.locator(".modal button", { hasText: "Chiaro" }).click();
  await pagina.keyboard.press("Escape");
  assert.equal(await dentro((n) => n.dati.tema), "ardesia");
});

prova("chi costruisce solo il mondo ha una Home senza tavolo, che torna quando si gioca", async () => {
  const { dentro, qui, attendi } = o;
  const prima = await dentro(async (n) => {
    const g = n.dati.gioco;
    n.scegliGioco("solo-mondo");
    await n.salva();
    await n.apriHome();
    return g;
  });
  await attendi(800);
  const casa = () => qui(".gdr-home").innerText();
  assert.doesNotMatch(await casa(), /Prepara la prima sessione|Il gruppo|Al tavolo/);
  await dentro((n) => n.note.crea("personaggio", "Giocante di passaggio", { genere: "giocante" }));
  await attendi(1500);
  assert.match(await casa(), /Prepara la prima sessione[^]*Il gruppo/);
  await dentro(async (n, g) => {
    await app.vault.delete(n.note.file("Personaggi/Giocante di passaggio.md"));
    n.scegliGioco(g);
    await n.salva();
  }, prima);
  await attendi(800);
});

prova("una scheda cancellata si ripristina, col testo al suo posto", async () => {
  const { dentro, leggi, nota, attendi } = o;
  await dentro((n) =>
    app.vault.create("Luoghi/Senza scheda.md", "---\ntipo: luogo\nin_breve: Un molo\n---\n\nTesto mio\n"),
  );
  await attendi(1000);
  await nota("Senza scheda");
  const comando = (si) => dentro((_, si) => app.commands.commands["gdr-nucleo:scheda"].checkCallback(!si) === true, si);
  assert.equal(await comando(false), true);
  await dentro(() => void app.commands.commands["gdr-nucleo:scheda"].checkCallback(false));
  await attendi(1200);
  assert.match(
    await leggi("Luoghi/Senza scheda.md"),
    /in_breve: Un molo\n---\n\n```gdr-scheda\n```\n\nTesto mio\n\n```gdr-legami\n```/,
  );
  assert.equal(await comando(false), false);
  await dentro((n) => app.vault.delete(n.note.file("Luoghi/Senza scheda.md")));
  await attendi(600);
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
  await attendi(900);
  await qui(".gdr-ramo-gestione", { hasText: "Missioni senza committente" }).click();
  assert.match(await qui(".gdr-colonna-note").innerText(), /Missioni senza committente[\s\S]*Il faro spento/);
  await dentro((n) => n.apriTabelle("Missioni"));
  await attendi(2500);
  assert.match(await qui(".view-content").innerText(), /Il faro spento[\s\S]*attiva/);
});

prova("dalla gestione del mondo una nota si crea, si completa e si collega senza aprirla", async () => {
  const { dentro, qui, leggi, attendi } = o;
  await dentro((n) => n.gestione.apri({ che: "tipo", id: "fazione" }));
  await attendi(900);
  await qui('input[aria-label="Cerca o crea"]').fill("Compagnia del Molo");
  await qui('select[aria-label="Genere della nota nuova"]').selectOption("gilda");
  await qui(".gdr-crea-qui button.mod-cta").click();
  await attendi(1500);
  const prima = await dentro((n) => n.gestione.di(n.indice.nota("Fazioni/Compagnia del Molo.md")).quanto);
  await qui('.gdr-compila [aria-label="Suggerimenti: Metodi"]').click();
  await qui(".gdr-idee button").first().click();
  await attendi(900);
  await qui('.gdr-compila textarea[aria-label="Testo della nota"]').fill("Tengono le chiavi di [[Molo Nuovo]].");
  await qui(".gdr-compila button", { hasText: "Salva il testo" }).click();
  await attendi(1200);
  const scritto = await leggi("Fazioni/Compagnia del Molo.md");
  assert.match(
    scritto,
    /genere: gilda\nmetodi:\n\s+- .+\n---\n\n```gdr-scheda\n```\n\nTengono le chiavi di \[\[Molo Nuovo\]\]\./,
  );
  assert.ok((await dentro((n) => n.gestione.di(n.indice.nota("Fazioni/Compagnia del Molo.md")).quanto)) > prima);
  // Un nome citato nel testo è convertito in nota e aperto in compilazione.
  await qui(".gdr-ramo-gestione", { hasText: "Nominate, da creare" }).click();
  await qui('select[aria-label="Crea Molo Nuovo come"]').selectOption("luogo");
  await attendi(1500);
  assert.match(await qui(".gdr-compila").innerText(), /Molo Nuovo/);
  // Nota citata e non collegata: relazione scelta dall'elenco.
  await qui(".gdr-ramo-gestione", { hasText: "Citate, da collegare" }).click();
  await qui(".gdr-colonna-note section", { hasText: "Compagnia del Molo" })
    .locator("button", { hasText: "Ha sede in" })
    .first()
    .click();
  await attendi(1200);
  assert.match(await leggi("Fazioni/Compagnia del Molo.md"), /ha_sede_in:\n\s+- "\[\[Molo Nuovo\]\]"/);
  // Modifica multipla con un'unica operazione di annullamento.
  await qui(".gdr-ramo-gestione", { hasText: "Fazioni" }).first().click();
  await qui(".gdr-colonna-note button", { hasText: "Seleziona" }).click();
  await qui(".gdr-insieme button", { hasText: "Tutte" }).click();
  await qui(".gdr-insieme button", { hasText: "Genera il profilo" }).click();
  await attendi(1500);
  assert.match(await leggi("Fazioni/Compagnia del Molo.md"), /influenza: [1-5]/);
  assert.match(await leggi("Fazioni/Gilda dei Fari.md"), /influenza: [1-5]/);
  await dentro((n) => n.annulla.ultima());
  await attendi(1200);
  for (const f of ["Compagnia del Molo", "Gilda dei Fari"])
    assert.doesNotMatch(await leggi(`Fazioni/${f}.md`), /influenza:/);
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

prova("uno scontro finisce in Atlas con tutte le sue pedine, e la sessione sopra la mappa", async () => {
  const { dentro, pagina, attendi, nota, qui } = o;
  const scena = await dentro(async (n) => {
    const { api } = n.atlas,
      collectionId = api.collections.defaultId();
    const tela = document.createElement("canvas");
    tela.width = tela.height = 800;
    tela.getContext("2d").fillRect(0, 0, 800, 800);
    const image = await (await new Promise((ok) => tela.toBlob(ok))).arrayBuffer();
    const { scenePath } = await api.libraryMaps.create({ collectionId, name: "Moli", image, createScene: true });
    await n.note.crea("luogo", "Moli Vecchi", { genere: "quartiere", mappa: `[[${scenePath}]]` });
    await n.note.crea("scontro", "Agguato ai moli", { si_trova_in: ["[[Moli Vecchi]]"] });
    await new Promise((ok) => setTimeout(ok, 1500));
    await n.scontri.schieraScritto("Scontri/Agguato ai moli.md", "Voss");
    await n.scontri.schieraScritto("Scontri/Agguato ai moli.md", "Corsaro x3");
    return scenePath;
  });
  assert.ok(scena);
  await nota("Agguato ai moli");
  await qui(".gdr-scontro button", { hasText: "Porta in Atlas" }).click();
  await pagina.locator(".atlas-asset-card.atlas-selected", { hasText: "Agguato" }).waitFor({ timeout: 20000 });
  await attendi(1500);
  await pagina.keyboard.press("Enter");
  await attendi(1500);
  const mappa = await qui("canvas").first().boundingBox();
  await pagina.mouse.move(mappa.x + mappa.width / 2, mappa.y + mappa.height / 2, { steps: 4 });
  await attendi(300);
  await pagina.mouse.down();
  await pagina.mouse.up();
  await attendi(1500);
  const pedine = await dentro((n) => n.atlas.api.tokens.list().map((t) => t.name));
  assert.deepEqual(pedine.sort(), ["Corsaro", "Corsaro", "Corsaro", "Voss"]);
  // Il menu di un token apre la relativa nota.
  await pagina.keyboard.press("Escape");
  const voce = pagina.getByText("Apri la nota", { exact: true }).last();
  // I token sono distribuiti intorno al punto selezionato: sono provate più posizioni.
  for (const [x, y] of [
    [-20, -20],
    [20, -20],
    [-20, 20],
    [20, 20],
  ]) {
    await pagina.mouse.click(mappa.x + mappa.width / 2 + x, mappa.y + mappa.height / 2 + y, { button: "right" });
    await attendi(600);
    if (await voce.isVisible()) break;
    await pagina.keyboard.press("Escape");
  }
  await voce.click();
  await attendi(1200);
  assert.match(await dentro(() => app.workspace.getActiveFile()?.path ?? ""), /(Corsaro|Voss)\.md$/);
  await dentro(async (n, scena) => n.note.apri(app.vault.getAbstractFileByPath(scena), true), scena);
  await attendi(1500);
  await dentro((n) => n.atlas.regia());
  const regia = pagina.locator(".gdr-regia");
  await regia.waitFor();
  assert.match(await regia.innerText(), /Sessione 1/);
  assert.ok(await regia.locator("button", { hasText: "Reazione" }).count(), "i tiri di chi è sulla mappa");
  await regia.locator(".gdr-voce input").first().click();
  await attendi(900);
  assert.match(await o.leggi("Sessioni/Sessione 1.md"), /fatta: false/);
  // Calcolo dei danni con resistenze; i punti ferita restano sul token.
  await dentro(async (n) => {
    n.dati.gioco = "dnd55";
    await n.salva();
    const v = n.indice.tutte().find((x) => x.nome === "Voss");
    await n.note.cambiaFm(v.file, (fm) => Object.assign(fm, { ca: 13, resistenze: "freddo, fuoco" }));
  });
  await attendi(1200);
  const voss = pagina.locator(".gdr-regia details", { hasText: "Voss" }).first();
  await voss.locator("summary").click();
  await voss.getByLabel("Danni a Voss").fill("11");
  await voss.getByLabel("Tipo di danno").selectOption("fuoco");
  assert.match(await voss.locator(".gdr-colpo").innerText(), /−5 \(resistenza\)[\s\S]*CD 10/);
  await regia.getByLabel("Chiudi la regia").click();
  assert.equal(await regia.count(), 0);
});

prova("nei campi si citano le note, i numeri stanno in una scheda sola, le note aprono una scheda sola", async () => {
  const { dentro, pagina, qui, leggi, attendi, nota } = o;
  await dentro(async (n) => {
    n.dati.gioco = "dnd55";
    await n.salva();
    await n.note.crea("creatura", "Granchio Re", { genere: "bestia" });
  });
  await attendi(1200);
  await nota("Granchio Re");
  await qui(".gdr-domande button", { hasText: "Che cosa si vede per primo?" }).click();
  await pagina.keyboard.type("Vive sotto [[Moli");
  await pagina.locator(".suggestion-container .suggestion-item", { hasText: "Moli Vecchi" }).first().waitFor();
  await pagina.keyboard.press("Enter");
  await pagina.keyboard.press("Tab");
  await attendi(1200);
  assert.match(await leggi("Creature/Granchio Re.md"), /aspetto: .*sotto \[\[Moli Vecchi\]\]/);
  await qui(".gdr-schede button", { hasText: "Statistiche" }).click();
  await qui("button", { hasText: "Dati di D&D 5.5e" }).click();
  await qui(".gdr-statblock .atlas-statblock").waitFor();
  assert.equal(await qui(".atlas-sb-note-panel:not(.atlas-sb-values-sheet):visible").count(), 0);
  const quante = () => pagina.locator(".mod-root .workspace-tab-header").count();
  const prima = await quante();
  await dentro(async (n) => {
    for (const x of ["Personaggi/Mara.md", "Personaggi/Voss.md", "Creature/Granchio Re.md"])
      await n.note.apri(n.note.file(x));
  });
  assert.ok((await quante()) <= prima, "ogni nota aperta aggiunge una scheda");
});

prova("chi incontri ti guarda come il suo gruppo, e il posto risponde al dado", async () => {
  const { dentro, pagina, qui, leggi, attendi, nota } = o;
  await dentro(async (n) => {
    const { note } = n;
    const porto = "[[Porto d'Oro]]";
    await note.crea("fazione", "Dogana", { genere: "gilda" });
    await note.crea("personaggio", "Berto", {
      genere: "comparsa",
      fa_parte_di: ["[[Dogana]]"],
      si_trova_in: [porto],
      irrita: "la fretta",
      coraggio: 5,
    });
    await note.crea("luogo", "Secca del Corvo", {
      genere: "natura",
      terreno: "costa",
      mosse: ["la marea sale"],
      si_trova_in: [porto],
    });
    await note.crea("personaggio", "Nives", { genere: "giocante", si_trova_in: ["[[Secca del Corvo]]"] });
  });
  await attendi(1500);
  await nota("Dogana");
  await qui(".gdr-schede button", { hasText: "Rapporti" }).click();
  await qui("button", { hasText: "Peggiora" }).click();
  // Il cursore è già nel campo.
  await pagina.keyboard.type("avete forzato il blocco");
  await pagina.keyboard.press("Enter");
  await attendi(1200);
  assert.match(await leggi("Fazioni/Dogana.md"), /verso_di_voi: diffidente/);
  assert.match(await leggi("Fazioni/Dogana.md"), /da neutrale a diffidente, avete forzato il blocco/);
  assert.equal(await dentro((n) => n.reputazione.di(n.indice.nota("Personaggi/Berto.md")).valore), "diffidente");
  await nota("Berto");
  await qui(".gdr-schede button", { hasText: "Rapporti" }).click();
  await qui("button", { hasText: "Comincia una trattativa" }).click();
  assert.match(await qui(".gdr-trattativa").innerText(), /la fretta[\s\S]*CD 15/);
  for (let i = 0; i < 2; i++) await qui(".gdr-trattativa button", { hasText: "Argomento sbagliato" }).click();
  assert.match(await qui(".gdr-trattativa").innerText(), /Finisce così: rifiuta/);
  // Il gruppo è alla secca, da cui dipendono viaggio e tabelle.
  const posto = await dentro((n) => n.qui.giro().map((x) => x.nome));
  assert.ok(posto.length > 0, "si sa dove sta il gruppo");
  const generati = await dentro((n) => n.qui.generatori.map((g) => n.qui.genera(g).titolo));
  assert.ok(
    generati.every((t) => t && !/[{}]|undefined/.test(t)),
    generati.join(" | "),
  );
});

prova("la scheda del gioco si riempie dal mondo, segue chi la riempie e rispetta quello scritto a mano", async () => {
  const { dentro, qui, leggi, attendi, nota } = o;
  await dentro(async (n) => {
    const { note, agganci, contenuti } = n;
    const crea = async (tipo, nome, fm = {}) => {
      const file = await note.crea(tipo, nome, fm);
      return { file, nome, tipo, fm: {} };
    };
    const voce = (nome, tipo) => contenuti.voci().find((v) => v.nome === nome && v.tipo === tipo);
    await agganci.collega(await crea("popolo", "Genti della pietra"), voce("Nano", "popolo"));
    await agganci.collega(await crea("oggetto", "Lama del guado", { genere: "arma" }), voce("Pugnale", "oggetto"));
    await crea("lingua", "Carsico");
    await crea("personaggio", "Orsa", {
      genere: "principale",
      appartiene_a: ["[[Genti della pietra]]"],
      parla: ["[[Carsico]]"],
      possiede: ["[[Lama del guado]]"],
    });
  });
  await attendi(1500);
  // L'associazione alla specie compare solo nella riga del gioco.
  assert.doesNotMatch(await leggi("Popoli/Genti della pietra.md"), /scurovisione|velocita/);
  await nota("Orsa");
  await qui(".gdr-schede button", { hasText: "Statistiche" }).click();
  assert.match(await qui(".gdr-da-dove").innerText(), /Genti della pietra: [\s\S]*velocità[\s\S]*Carsico: lingue/);
  await qui("button", { hasText: "Dati di D&D 5.5e" }).click();
  await attendi(2000);
  const orsa = await leggi("Personaggi/Orsa.md");
  assert.match(orsa, /velocita: 9 m/);
  assert.match(orsa, /creatura: Genti della pietra/);
  assert.match(orsa, /lingue: Carsico/);
  assert.match(orsa, /nome: Lama del guado/);
  const metti = (chi, k, v) =>
    dentro(
      (n, x) =>
        n.agganci.aMano(
          n.indice.tutte().find((y) => y.nome === x.chi),
          x.k,
          x.v,
        ),
      { chi, k, v },
    );
  await metti("Genti della pietra", "velocita", "7,5 m");
  await attendi(2500);
  assert.match(await leggi("Personaggi/Orsa.md"), /velocita: 7,5 m/);
  await metti("Orsa", "velocita", "12 m");
  await metti("Genti della pietra", "velocita", "6 m");
  await attendi(2500);
  assert.match(await leggi("Personaggi/Orsa.md"), /velocita: 12 m/);
  // Rimosso il popolo, i valori derivati sono eliminati e quelli manuali conservati.
  await dentro(async (n) => {
    const x = n.indice.tutte().find((x) => x.nome === "Orsa");
    await n.legami.scollega(n.indice.legami(x).find((l) => l.relazione.id === "appartiene_a"));
  });
  await attendi(2500);
  const dopo = await leggi("Personaggi/Orsa.md");
  assert.doesNotMatch(dopo, /scurovisione|Resilienza|creatura: Genti/);
  assert.match(dopo, /velocita: 12 m[\s\S]*lingue: Carsico|lingue: Carsico[\s\S]*velocita: 12 m/);
});

prova("un segreto si scopre, una fine ha conseguenze, e nessuno dei due finisce nel sito", async () => {
  const { dentro, pagina, qui, leggi, attendi, nota } = o;
  await dentro(async (n) => {
    await n.note.crea("segreto", "Il carico falso", {
      in_breve: "Le casse sono vuote",
      conseguenza: "La Dogana chiude il porto",
      riguarda: ["[[Dogana]]"],
    });
    await n.note.crea("personaggio", "Clelia", { genere: "principale", guida: ["[[Dogana]]"], stato: "morto" });
  });
  await attendi(1200);
  await nota("Il carico falso");
  await qui("button", { hasText: "Segna come scoperto" }).click();
  await attendi(1000);
  assert.match(await leggi("Segreti/Il carico falso.md"), /svelato: true/);
  assert.match(await qui(".gdr-fondo").innerText(), /La Dogana chiude il porto/);
  await nota("Clelia");
  assert.match(await qui(".gdr-fondo").innerText(), /Conseguenze registrate[\s\S]*Dogana[\s\S]*resta senza una guida/);
  // Il sito non contiene i segreti, compreso il loro nome.
  assert.ok(!(await dentro((n) => n.sito.svelate().some((x) => x.tipo === "segreto"))));
  assert.equal(await pagina.locator(".modal").count(), 0);
});

prova("gli assi si scelgono con un clic, e una mappa non porta via la nota", async () => {
  const { dentro, pagina, qui, leggi, attendi, nota } = o;
  await nota("Mara");
  const compila = qui(".gdr-scheda button", { hasText: "Modifica" });
  if (await compila.count()) await compila.first().click();
  await qui(".gdr-schede button", { hasText: "Panoramica" }).focus();
  await pagina.keyboard.press("ArrowRight");
  assert.equal(
    await qui('.gdr-schede [aria-selected="true"]')
      .innerText()
      .then((x) => x.split(/\s/)[0]),
    "Carattere",
  );
  const sincerita = qui(".gdr-scala", { hasText: "Menzogna" });
  await sincerita.getByRole("radio").first().click();
  await attendi(900);
  assert.match(await sincerita.innerText(), /mente per abitudine/);
  assert.match(await leggi("Personaggi/Mara.md"), /^sincerita: 1$/m);
  await qui(".gdr-assi").getByLabel("Genera quelli vuoti").click();
  await attendi(1200);
  assert.match(await leggi("Personaggi/Mara.md"), /^coraggio: [1-5]$/m);
  assert.match(await leggi("Personaggi/Mara.md"), /^sincerita: 1$/m);
  // Comportamento di Atlas: la scena si apre nella scheda attiva.
  await dentro(async (n) => {
    for (const l of n.app.workspace.getLeavesOfType("atlas-vtt")) l.detach();
    const f = n.app.vault.getFiles().find((x) => x.extension === "atlasmap");
    await n.app.workspace.getLeaf(false).openFile(f);
  });
  await attendi(2500);
  const aperte = await pagina
    .locator(".mod-root .workspace-tab-header")
    .evaluateAll((x) => x.map((e) => e.getAttribute("aria-label")));
  assert.ok(aperte.includes("Mara") && aperte.some((x) => x.includes("atlasmap")), aperte.join());
});

prova("le meccaniche si usano dalla scheda e muovono il mondo fra una sessione e l'altra", async () => {
  const { dentro, pagina, qui, leggi, attendi, nota } = o;
  const linguetta = (t) => qui(".gdr-schede button", { hasText: t }).click();
  await dentro(async (n) => {
    await n.note.crea("personaggio", "Bruna", {
      genere: "giocante",
      nemico_di: ["[[Casa Tarsi]]"],
      deve_a: ["[[Voss]]"],
    });
    await n.note.crea("fazione", "Casa Tarsi", { influenza: 3, progetti: ["[1/2] Comprare il porto"] });
    await n.note.crea("missione", "Chi ha spento il faro", { genere: "indagine", status: "active", difficolta: 3 });
  });
  await attendi(1200);
  await nota("Casa Tarsi");
  await linguetta("Potere");
  await qui("button", { hasText: "Guadagna terreno" }).click();
  await attendi(900);
  assert.match(await leggi("Fazioni/Casa Tarsi.md"), /^influenza: 4$[\s\S]*^tenuta: debole$/m);
  await linguetta("Rapporti");
  await aggiungiA("Ritorsioni");
  await qui('.gdr-righe input[placeholder*="lieve"]').fill("Bruciano il molo");
  await pagina.keyboard.press("Enter");
  await attendi(900);
  await qui(".gdr-righe").getByLabel("Bruciano il molo", { exact: true }).check();
  await attendi(900);
  assert.match(await leggi("Fazioni/Casa Tarsi.md"), /- "\[x\] Bruciano il molo"/);
  await nota("Chi ha spento il faro");
  await qui("button", { hasText: "Segna una tappa" }).click();
  await attendi(900);
  assert.match(await leggi("Missioni/Chi ha spento il faro.md"), /avanzamento: 8/);
  await nota("Sessione 1");
  // L'aggiunta di una scena conserva gli altri contatti.
  await dentro(
    (n) => (n.sessioni.siFannoVivi = () => n.sessioni.rapporti().map((r) => ({ ...r, scena: r.altra.nome }))),
  );
  await linguetta("Prepara");
  await qui("button", { hasText: "Chi contatta" }).click();
  const vivi = qui(".gdr-sezione", { hasText: "Rapporti del gruppo" }).locator(".gdr-proposta");
  assert.equal(await vivi.count(), 2);
  await vivi.first().locator("button").click();
  await attendi(1200);
  assert.equal(await vivi.count(), 2);
  await linguetta("Chiudi");
  // Una proposta non modifica le note; la conferma aggiorna la fazione e gli appunti.
  await qui("button", { hasText: "Proponi le mosse" }).click();
  await attendi(400);
  assert.doesNotMatch(await leggi("Sessioni/Sessione 1.md"), /Turno delle fazioni/);
  await qui(".gdr-sezione", { hasText: "Turno delle fazioni" })
    .getByRole("button", { name: /^Conferma/ })
    .first()
    .click();
  await attendi(1200);
  assert.match(await leggi("Sessioni/Sessione 1.md"), /Turno delle fazioni/);
});

prova("da una voce ne nasce un'altra, e si scrive rispondendo", async () => {
  const { dentro, pagina, qui, leggi, attendi, nota } = o;
  await dentro((n) => n.note.crea("cultura", "Gente del sale", { tabu: "versare acqua" }));
  await dentro((n) => n.note.crea("luogo", "Salina", { genere: "insediamento", appartiene_a: ["[[Gente del sale]]"] }));
  await attendi(1200);
  await nota("Salina");
  await aggiungiA("Un luogo qui dentro");
  await pagina.keyboard.type("Locanda");
  await pagina.keyboard.press("Tab");
  await pagina.keyboard.type("Si paga in acqua");
  await pagina.keyboard.press("Enter");
  await attendi(1200);
  assert.match(await leggi("Luoghi/Locanda.md"), /in_breve: "?Si paga in acqua"?\nsi_trova_in:\n  - "\[\[Salina\]\]"/);
  await nota("Locanda");
  await qui(".gdr-generi button", { hasText: "edificio" }).click();
  await attendi(900);
  // L'atmosfera è anche citazione e si apre una sola volta. Tab passa alla domanda successiva.
  await qui(".gdr-domande button", { hasText: "Che cosa si vede" }).click();
  await pagina.keyboard.type("Corde e sale");
  await pagina.keyboard.press("Tab");
  await attendi(900);
  await pagina.keyboard.type("Manca un secchio");
  await pagina.keyboard.press("Tab");
  await attendi(900);
  const scritta = await leggi("Luoghi/Locanda.md");
  assert.match(scritta, /atmosfera: Corde e sale/);
  assert.match(scritta, /tensione: Manca un secchio/);
  // La cultura del paese si applica anche alla locanda.
  assert.match(await qui(".gdr-eredita").innerText(), /Gente del sale[\s\S]*versare acqua/);
});

prova("la Home presenta il mondo: si sfoglia, si cerca nel testo, un nome diventa un link", async () => {
  const { dentro, pagina, qui, leggi, attendi, nota } = o;
  await dentro((n) =>
    n.note.crea("leggenda", "La sete lunga", { in_breve: "Cento giorni senza pozzo" }, "A Salina la contano a secchi."),
  );
  await attendi(1200);
  // Con il menu laterale i tipi non sono ripetuti nella Home.
  await dentro((n) => n.apriHome());
  await attendi(500);
  const home = pagina.locator(".gdr-home");
  assert.equal(await home.locator(".gdr-famiglie").count(), 0);
  await dentro((n) => n.interfaccia.cambia(false));
  await attendi(500);
  await home.locator(".gdr-famiglie button", { hasText: "Luoghi" }).click();
  // La locanda appartiene al paese.
  assert.match(await home.locator(".gdr-sfoglia li li", { hasText: "Locanda" }).last().innerText(), /Si paga in acqua/);
  await home.locator(".gdr-famiglie button", { hasText: "Luoghi" }).click();
  assert.match(await home.innerText(), /Da continuare/);
  await dentro((n) => n.interfaccia.cambia(true));
  await home.locator('input[type="search"]').fill("secchi");
  await attendi(900);
  assert.match(await home.innerText(), /La sete lunga\s+A Salina la contano a secchi/);
  await home.locator('input[type="search"]').fill("");
  await nota("La sete lunga");
  await qui(".gdr-citate button", { hasText: "Salina" }).click();
  await attendi(1000);
  assert.match(await leggi("Leggende/La sete lunga.md"), /A \[\[Salina\]\] la contano/);
  // «Crea»: nome, descrizione, tipo.
  await dentro((n) => n.finestraCrea());
  await pagina.locator(".gdr-crea input").first().fill("Legge del sale");
  await pagina.locator(".gdr-crea input").nth(1).fill("Chi versa acqua paga");
  // I tipi di approfondimento, mostrati su richiesta, restano poi in elenco.
  await pagina.locator(".gdr-crea button", { hasText: /^\s*Altri \d+ tipi/ }).click();
  await pagina.locator(".gdr-crea .gdr-tipo", { hasText: /^\s*Legge$/ }).click();
  await attendi(1200);
  assert.match(await leggi("Leggi/Legge del sale.md"), /contenuto: "?Chi versa acqua paga/);
});

prova("si parte dal tipo o dal nome, e un nome scritto a metà trova chi c'è già", async () => {
  const { dentro, pagina, nota, qui, leggi, attendi } = o;
  // Selezione del tipo, poi nome e Invio.
  await dentro((n) => n.finestraCrea());
  await pagina.locator(".gdr-crea .gdr-tipo", { hasText: "Oggetto" }).click();
  await pagina.keyboard.type("chiave della torre");
  await pagina.keyboard.press("Enter");
  await attendi(1200);
  await dentro((n) => n.note.crea("personaggio", "Ottavia Merli", { genere: "antagonista", stato: "morto" }));
  await attendi(700);
  await qui(".gdr-generi button", { hasText: "strumento" }).click();
  await attendi(700);
  await aggiungiA("Chi lo possiede");
  await pagina.keyboard.type("ottavia");
  assert.match(await qui(".gdr-nuova").innerText(), /Collega Ottavia Merli[\s\S]*Crea «ottavia»/);
  await pagina.keyboard.press("Enter");
  await attendi(1200);
  assert.equal(await dentro(() => !!app.vault.getAbstractFileByPath("Personaggi/Ottavia.md")), false);
  assert.match(
    (await leggi("Oggetti/Chiave della torre.md")) + (await leggi("Personaggi/Ottavia Merli.md")),
    /\[\[(Ottavia Merli|Chiave della torre)\]\]/,
  );
  // Sessione aperta anche in una scheda nascosta: due inserimenti consecutivi mantengono il cursore.
  await dentro(async (n) => {
    const f = await n.note.crea("sessione", "Prova di scrittura", { numero: 90 });
    await n.note.apri(f, true);
    await app.workspace.getLeaf("tab").openFile(f);
  });
  await attendi(1200);
  await qui('input[placeholder^="Scena possibile"]').click();
  for (const riga of ["Prima riga", "Seconda riga"]) {
    await pagina.keyboard.type(riga);
    await pagina.keyboard.press("Enter");
    await attendi(500);
  }
  assert.match(await leggi("Sessioni/Prova di scrittura.md"), /Prima riga[\s\S]*Seconda riga/);
  // Un personaggio morto non è proposto come avversario.
  assert.equal(await qui(".gdr-proposta", { hasText: "Ottavia Merli" }).count(), 0);
  assert.ok(await qui(".gdr-proposta").count());
  await dentro((n) => app.vault.delete(n.note.file("Sessioni/Prova di scrittura.md")));
  await attendi(500);
});

prova("al tavolo: chi c'è, la trattativa, gli appunti e quello che resta dopo", async () => {
  const { dentro, pagina, qui, leggi, attendi } = o;
  const doc = "```gdr-sessione\napertura: Davanti a [[Berta]].\n```";
  await dentro(
    async (n, doc) => {
      const dove = [n.note.link(n.qui.luogo()?.file ?? n.indice.diTipo("luogo")[0].file, "")];
      await n.note.crea("personaggio", "Berta", { genere: "comparsa", convince: "Il sale", si_trova_in: dove });
      const una = await n.note.crea("sessione", "Tavolo 1", { numero: 91 });
      await app.vault.process(una, (t) => t.replace(/```gdr-sessione[\s\S]*?```/, doc));
      n.sessioni.ricordaFase(una.path, "gioca");
      await n.note.apri(una, true);
    },
    doc.replaceAll("\n", "\n"),
  );
  await attendi(1500);
  // Un collegamento nella scena apre la nota nel riquadro adiacente, mantenendo la sessione.
  await qui(".gdr-sessione blockquote a", { hasText: "Berta" }).click();
  await attendi(1000);
  const aperte = await dentro(() => app.workspace.getLeavesOfType("markdown").map((l) => l.getViewState().state.file));
  assert.ok(aperte.includes("Sessioni/Tavolo 1.md"));
  await dentro((n) => n.note.apri(n.note.file("Sessioni/Tavolo 1.md")));
  await attendi(700);
  await qui(".gdr-sessione button", { hasText: "Berta" }).click();
  assert.match(await qui(".gdr-persona").innerText(), /Si convince con[\s\S]*Il sale/);
  await qui(".gdr-persona button", { hasText: "Comincia una trattativa" }).click();
  await qui(".gdr-trattativa button", { hasText: "Argomento efficace" }).click();
  await qui(".gdr-trattativa button", { hasText: "Concludi e annota" }).click();
  await attendi(900);
  await qui(".gdr-persona input").click();
  await pagina.keyboard.type("nasconde una chiave");
  await pagina.keyboard.press("Enter");
  await attendi(900);
  assert.match(await leggi("Sessioni/Tavolo 1.md"), /\[\[Berta\]\]: nasconde una chiave/);
  // Un risultato generato entra nel riassunto e nello storico delle note citate.
  await qui('.gdr-sessione [role="tab"]', { hasText: "Chiudi" }).click();
  await qui(".gdr-nota", { hasText: "nasconde una chiave" }).locator("button").click();
  await attendi(900);
  assert.match(await qui(".gdr-riassunto").innerText(), /nasconde una chiave/);
  await dentro((n) => n.note.apri(n.note.file("Personaggi/Berta.md")));
  await attendi(1200);
  assert.match(await qui(".gdr-ricordi").innerText(), /Tavolo 1[\s\S]*nasconde una chiave/);
  // «Capitano dei banditi» corrisponde a una voce simile del catalogo.
  assert.ok((await dentro((n) => n.scontri.simili("capitano dei banditi x2"))).includes("Capo dei Banditi x2"));
  await dentro((n) => app.vault.delete(n.note.file("Sessioni/Tavolo 1.md")));
  await attendi(500);
});

prova("la scheda di chi gioca si riempie da tastiera, e gli appunti fanno nascere note", async () => {
  const { dentro, pagina, qui, leggi, attendi } = o;
  await dentro(async (n) => {
    const gioco = n.dati.gioco;
    n.schermo.prima = gioco;
    n.dati.gioco = "dnd55";
    await n.config.carica();
    await n.note.apri(await n.note.crea("personaggio", "Tosca Brandi", { genere: "giocante" }));
  });
  await attendi(1500);
  await qui('[role="tab"]', { hasText: "Statistiche" }).click();
  await attendi(700);
  await qui(".gdr-giocante textarea").first().click();
  for (const x of ["guerriero", "", "3", "soldato", "16", "14", "13", "10", "12", "8"]) {
    await pagina.keyboard.type(x);
    await pagina.keyboard.press("Tab");
    await attendi(150);
  }
  await attendi(1200);
  await qui(".gdr-giocante button", { hasText: "Calcola" }).click();
  await attendi(1200);
  assert.match(await leggi("Personaggi/Tosca Brandi.md"), /destrezza: 14[\s\S]*pf_max: 25[\s\S]*iniziativa: 2/);
  // Durante la rilettura della nota la scheda resta montata.
  const resta = await dentro((n) => {
    app.metadataCache.getFileCache = () => null;
    n.indice.scaduto();
    const nota = n.indice.nota("Personaggi/Tosca Brandi.md");
    delete app.metadataCache.getFileCache;
    n.indice.scaduto();
    return nota?.fm.classe;
  });
  assert.equal(resta, "guerriero");
  // Appunto rapido: i nomi esistenti sono collegati, quelli nuovi diventano note.
  await dentro(async (n) => {
    const f = await n.note.crea("sessione", "Appunti 1", { numero: 92 });
    n.sessioni.ricordaFase(f.path, "gioca");
    await n.note.apri(f, true);
  });
  await attendi(1200);
  await qui('input[placeholder="Annota un evento"]').click();
  await pagina.keyboard.type("Tosca cerca il fabbro Gualtiero");
  await pagina.keyboard.press("Enter");
  await attendi(900);
  assert.match(await leggi("Sessioni/Appunti 1.md"), /\[\[Tosca Brandi\|Tosca\]\] cerca il fabbro Gualtiero/);
  await qui('.gdr-sessione [role="tab"]', { hasText: "Chiudi" }).click();
  await attendi(500);
  await qui(".gdr-riga", { hasText: "Gualtiero" }).locator("button", { hasText: "personaggio" }).last().click();
  await attendi(1200);
  assert.match(await leggi("Sessioni/Appunti 1.md"), /fabbro \[\[Gualtiero\]\]/);
  assert.match(await leggi("Personaggi/Gualtiero.md"), /genere: "?comparsa/);
  // Il cambio di vista azzera la ricerca.
  await dentro((n) => n.apriHome());
  await attendi(600);
  const home = pagina.locator(".gdr-home");
  await home.locator('input[type="search"]').fill("Gualtiero");
  await home.locator("button", { hasText: "Cronologia" }).click();
  await attendi(400);
  assert.equal(await home.locator('input[type="search"]').inputValue(), "");
  assert.ok(await home.locator(".gdr-cronologia").count());
  await home.locator("button", { hasText: "Cronologia" }).click();
  await dentro(async (n) => {
    for (const x of ["Sessioni/Appunti 1", "Personaggi/Tosca Brandi", "Personaggi/Gualtiero"])
      await app.vault.delete(n.note.file(`${x}.md`));
    n.dati.gioco = n.schermo.prima;
    await n.config.carica();
  });
  await attendi(700);
});

prova("la nota del mondo è la prima pagina: si scrive a domande, e da lì nasce il resto", async () => {
  const { dentro, pagina, qui, leggi, attendi } = o;
  await dentro((n) => n.apriMondo());
  await attendi(1500);
  await qui(".gdr-domande button", { hasText: "gli altri mondi non hanno" }).click();
  await pagina.keyboard.type("Le isole si spostano");
  await pagina.keyboard.press("Tab");
  await attendi(900);
  assert.match(await leggi("Mondo/Astaria.md"), /diverso: "?Le isole si spostano/);
  await pagina.keyboard.press("Escape");
  // Il testo resta separato dal blocco anche senza righe vuote.
  await dentro((n) =>
    n.note.cambiaTesto("Mondo/Astaria.md", (t) => t.replace(/\n{2,}```gdr-legami/, "\n```gdr-legami")),
  );
  await attendi(900);
  await qui(".gdr-domande button", { hasText: "Scrivi il testo" }).click();
  await pagina.keyboard.type("Nessuna mappa dura un anno.");
  await attendi(2600);
  assert.match(await leggi("Mondo/Astaria.md"), /\nNessuna mappa dura un anno\.\n+```gdr-legami/);
  await aggiungiA("Una fazione");
  await pagina.keyboard.type("Lega dei Timonieri");
  await pagina.keyboard.press("Enter");
  await attendi(1200);
  assert.match(await leggi("Fazioni/Lega dei Timonieri.md"), /tipo: fazione/);
});

prova("quello che si cambia da una scheda si annulla, con la freccia o con Ctrl+Z", async () => {
  const { dentro, pagina, qui, leggi, attendi, nota } = o;
  await dentro((n) => n.note.crea("personaggio", "Ilda", { genere: "principale", altruismo: 2 }));
  await attendi(1000);
  await nota("Ilda");
  await qui(".gdr-schede button", { hasText: "Carattere" }).click();
  const altruismo = async () => (await leggi("Personaggi/Ilda.md")).match(/^altruismo: (\d)$/m)?.[1];
  const scegli = async (n) => {
    await qui(".gdr-scala", { hasText: "Altruismo" }).getByRole("radio").nth(n).click();
    await attendi(900);
  };
  await scegli(4);
  assert.equal(await altruismo(), "5");
  await qui('.gdr-fondo [aria-label="Annulla l\'ultima modifica"]').click();
  await attendi(900);
  assert.equal(await altruismo(), "2");
  await scegli(0);
  await pagina.keyboard.press("Control+z");
  await attendi(900);
  assert.equal(await altruismo(), "2");
  // La sostituzione di una relazione si annulla con un'unica operazione.
  await dentro(async (n) => {
    const { relazioni } = n.config.modello;
    const lega = (id) =>
      n.legami.lega(n.indice.nota("Personaggi/Ilda.md"), n.indice.nota("Personaggi/Voss.md"), {
        relazione: relazioni.find((r) => r.id === id),
        inversa: false,
      });
    await lega("nemico_di");
    await new Promise((ok) => setTimeout(ok, 800));
    await lega("alleato_di");
    await new Promise((ok) => setTimeout(ok, 800));
    await n.annulla.ultima();
  });
  await attendi(900);
  assert.match(await leggi("Personaggi/Ilda.md"), /nemico_di:\n\s+- "\[\[Voss\]\]"/);
  assert.doesNotMatch(await leggi("Personaggi/Ilda.md"), /alleato_di/);
});

prova("un tipo scritto male si corregge, e una nota incorporata mostra la scheda breve", async () => {
  const { dentro, qui, leggi, attendi, nota } = o;
  await dentro(async (n) => {
    await n.app.vault.create("Maiuscola.md", "---\ntipo: Luogo\n---\n\n```gdr-scheda\n```\n");
    await n.app.vault.create("Quaderno.md", "Appunti\n\n![[Ilda]]\n");
  });
  await attendi(1200);
  await nota("Maiuscola");
  await qui("button", { hasText: "Correggi in" }).click();
  await attendi(1200);
  assert.match(await leggi("Maiuscola.md"), /^tipo: luogo$/m);
  assert.equal(await qui(".gdr-schede").count(), 1);
  await nota("Quaderno");
  await qui(".gdr-breve").waitFor();
  assert.equal(await qui(".gdr-schede").count(), 0);
});

prova("il tempo muove le fazioni e fa scadere il rifugio", async () => {
  const { dentro, leggi, attendi, qui, nota } = o;
  await dentro(async (n) => {
    await n.tempo.decidi("1 maggio 1021");
    await n.note.crea("fazione", "Lega", {
      progetti: ["[1/2] Il pozzo", "Il mulino"],
      turno_ogni: 10,
      turno_il: "1 maggio 1021",
    });
    await n.note.crea("luogo", "Mulino", { genere: "rifugio", pagato_il: "1 maggio 1021", pagare_ogni: 20 });
    await new Promise((ok) => setTimeout(ok, 1200));
  });
  const righe = await dentro((n) => n.tempo.passa(25));
  await attendi(1200);
  assert.ok(righe.includes("21 maggio 1021: [[Mulino]], da pagare."), righe.join());
  assert.match(await leggi("Fazioni/Lega.md"), /"\[2\/2\] Il pozzo"\n\s+- "\[1\/6\] Il mulino"/);
  await nota("Mulino");
  assert.match(await qui(".gdr-meccanica").first().innerText(), /Mantenimento scaduto 5 giorni fa/);
});

prova("la mappa delle relazioni si usa anche da tastiera, e lo storico ricorda le fazioni", async () => {
  const { dentro, pagina, qui, leggi, attendi, nota } = o;
  await dentro((n) => n.apriHome());
  await attendi(800);
  await pagina.locator(".gdr-home button", { hasText: "Rapporti" }).click();
  const nodo = pagina.locator('.gdr-nodo[aria-label="Casa Tarsi"]');
  await nodo.focus();
  await pagina.keyboard.press("Enter");
  await attendi(400);
  assert.equal(await nodo.getAttribute("aria-pressed"), "true");
  assert.match(await pagina.locator(".gdr-rete").innerText(), /Bruna · nemico di · Casa Tarsi/);
  assert.ok(await pagina.locator(".gdr-rete .gdr-filo.gdr-ostile").count());
  await pagina.locator(".gdr-home button", { hasText: "Rapporti" }).click();
  await dentro((n) =>
    n.note.cambiaFm(n.note.file("Fazioni/Casa Tarsi.md"), (fm) => void (fm.progetti = ["[1/2] Comprare il porto"])),
  );
  await attendi(900);
  await nota("Casa Tarsi");
  await qui(".gdr-schede button", { hasText: "Panoramica" }).click();
  await qui('[aria-label="Aggiungi un passo: Comprare il porto"]').first().click();
  await attendi(900);
  assert.match(
    await leggi("Fazioni/Casa Tarsi.md"),
    /storico:[\s\S]*guadagna terreno[\s\S]*obiettivo raggiunto, Comprare il porto/,
  );
});

prova("il riepilogo del master raccoglie la sessione", async () => {
  const { dentro, leggi, attendi } = o;
  await dentro(async (n) => {
    await n.note.cambiaBlocco("Sessioni/Sessione 1.md", "sessione", (d) =>
      d.set("segreti", [{ testo: "Il faro l'ha spento Voss", svelato: false }]),
    );
    await new Promise((ok) => setTimeout(ok, 800));
  });
  const path = await dentro((n) => n.riepiloghi.genera(n.indice.nota("Sessioni/Sessione 1.md"), false));
  await attendi(300);
  const pagina = await leggi(path);
  assert.match(pagina, /Riservato al master/);
  assert.match(pagina, /spento Voss/);
  assert.match(pagina, /Chi ha spento il faro/);
  assert.ok(!/\[\[|\{\{|undefined/.test(pagina.split("<main>")[1]));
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

prova("i giocatori leggono la storia che conoscono: niente segreti, morti o cose che devono accadere", async () => {
  const { dentro, leggi, attendi } = o;
  const [prima, dopo] = await dentro(async (n) => {
    const prima = n.dati.oggi;
    n.dati.oggi = "10 marzo 1021";
    const crea = (tipo, nome, fm) => n.note.crea(tipo, nome, { svelata: true, ...fm });
    await crea("evento", "Assedio di gesso", { quando: "1003", in_breve: "Tre inverni di fame" });
    await crea("evento", "Incoronazione di gesso", { quando: "12 aprile 1030" });
    await crea("evento", "Congiura di gesso", { quando: "1010", svelata: false });
    await crea("fazione", "Ordine di gesso", { inizio: "890" });
    await crea("personaggio", "Regina di gesso", { nascita: "985", morte: "1019" });
    return [prima, n.dati.oggi];
  });
  assert.ok(dopo);
  await attendi(1500);
  const pagina = await leggi(await dentro((n) => n.sito.genera(false))),
    storia = /<article id="storia">[\s\S]*?<\/article>/.exec(pagina)?.[0] ?? "";
  assert.match(storia, /890, fondazione[\s\S]*Ordine di gesso[\s\S]*985, nascita[\s\S]*1003[\s\S]*Tre inverni di fame/);
  assert.doesNotMatch(storia, /Incoronazione|Congiura|1019/);
  await dentro((n, prima) => void (n.dati.oggi = prima), prima);
});

prova("due campagne nello stesso mondo: ognuna ha il suo giorno, il suo gruppo e quello che sa", async () => {
  const { dentro, pagina, qui, leggi, attendi, nota } = o;
  const mese = await dentro((n) => n.config.calendario.mesi[2].nome);
  await dentro(async (n, mese) => {
    await n.tempo.decidi(`10 ${mese} 1021`);
    const f = await n.note.crea("personaggio", "Ilario", {
      genere: "principale",
      verso_di_voi: "ostile",
      svelata: true,
    });
    await n.note.crea("evento", "La marea", { passi: 0, passi_totali: 12, ogni: 3, mosso_il: `10 ${mese} 1021` });
    return f.path;
  }, mese);
  await attendi(1200);
  await dentro((n) => n.app.commands.executeCommandById("gdr-nucleo:campagna"));
  const finestra = pagina.locator(".modal .gdr-crea");
  await finestra.locator("input[type=text]").first().fill("I contrabbandieri");
  await finestra.getByLabel("Di un'altra").check();
  await finestra.getByLabel("Nome della campagna già in corso").fill("La rotta dei fari");
  await finestra.locator("input[type=text]").last().fill(`1 ${mese} 1021`);
  await finestra.getByRole("button", { name: "Crea la campagna" }).click();
  await attendi(3000);
  // I dati di gioco precedenti appartengono all'altra campagna, con la relativa data.
  const prima = await leggi("Campagne/La rotta dei fari.md");
  assert.match(prima, /"?\[\[Ilario\|ostile\]\]"?/);
  assert.match(prima, new RegExp(`oggi: 10 ${mese} 1021`));
  assert.doesNotMatch(await leggi("Personaggi/Ilario.md"), /verso_di_voi|svelata/);
  assert.match(await leggi("Sessioni/Sessione 1.md"), /campagna:\n\s+- "?\[\[La rotta dei fari\]\]/);
  const come = () =>
    dentro((n) => ({
      oggi: n.dati.oggi,
      gruppo: n.indice.gruppo().length,
      sessione: n.indice.ultimaSessione()?.nome ?? "",
      ilario: n.indice.nota("Personaggi/Ilario.md").fm.verso_di_voi ?? "",
      svelato: n.sito.svelate().some((x) => x.nome === "Ilario"),
      passi: n.indice.nota("Eventi/La marea.md").fm.passi,
    }));
  assert.deepEqual(await come(), {
    oggi: `1 ${mese} 1021`,
    gruppo: 0,
    sessione: "",
    ilario: "",
    svelato: false,
    passi: 0,
  });
  // Gli orologi non avanzano per i giorni già trascorsi.
  await dentro((n) => n.tempo.passa(5));
  await attendi(900);
  assert.equal((await come()).passi, 0);
  // Ritorno alla campagna dei fari, in cui Ilario muore.
  await dentro((n) => n.apriHome());
  await attendi(500);
  await pagina.locator(".gdr-quale-campagna select").selectOption({ label: "La rotta dei fari" });
  await attendi(900);
  const fari = await come();
  assert.equal(fari.oggi, `10 ${mese} 1021`);
  assert.equal(fari.ilario, "ostile");
  assert.ok(fari.gruppo > 0 && fari.sessione && fari.svelato);
  await dentro(async (n) => {
    const ilario = n.indice.nota("Personaggi/Ilario.md");
    const stato = n.config.tipo("personaggio").campi.find((c) => c.chiave === "stato");
    await n.note.scriviCampo(ilario, stato, "morto");
  });
  await attendi(900);
  assert.match(await leggi("Personaggi/Ilario.md"), new RegExp(`stato_dal: 10 ${mese} 1021`));
  // Per l'altra campagna, ferma al giorno 6, l'evento è futuro fino al raggiungimento della data.
  await dentro((n) => n.campagne.scegli("Campagne/I contrabbandieri.md"));
  await attendi(600);
  await nota("Ilario");
  assert.match(await qui(".gdr-futuro").innerText(), /morto[\s\S]*I contrabbandieri[\s\S]*non è ancora successo/);
  // Lo stato futuro non è modificabile da questa campagna.
  await dentro(async (n) => {
    const stato = n.config.tipo("personaggio").campi.find((c) => c.chiave === "stato");
    await n.note.scriviCampo(n.indice.nota("Personaggi/Ilario.md"), stato, "ferito");
  });
  await attendi(600);
  assert.match(await leggi("Personaggi/Ilario.md"), /stato: morto/);
  await dentro((n) => n.tempo.passa(10));
  await attendi(1200);
  assert.equal(await qui(".gdr-futuro").count(), 0);
  assert.equal(await dentro((n) => n.indice.nota("Personaggi/Ilario.md").fm.stato), "morto");
  // Dal 10 al 16: due passi da tre giorni.
  assert.equal((await come()).passi, 2);
});

prova("appunti presi in fretta: nessuna lettera persa, e una riga a metà resta", async () => {
  const { pagina, qui, dentro, leggi, attendi, nota } = o;
  await dentro((n) => n.note.crea("sessione", "Di corsa"));
  await attendi(700);
  await nota("Di corsa");
  await qui('[role="tab"]', { hasText: "Gioca" }).click();
  await attendi(500);
  const casella = qui('input[placeholder="Annota un evento"]').first();
  await casella.click();
  const righe = Array.from({ length: 8 }, (_, i) => `Fatto numero ${i} della serata`);
  for (const r of righe) {
    await pagina.keyboard.type(r, { delay: 5 });
    await pagina.keyboard.press("Enter");
  }
  await pagina.keyboard.type("Lasciata a", { delay: 5 });
  await attendi(1500);
  // Una modifica esterna del blocco conserva la riga in scrittura.
  await dentro((n) => n.note.aggiornaBlocco("Sessioni/Di corsa.md", "sessione", (d) => d.set("apertura", "Piove")));
  await attendi(1200);
  assert.equal(await casella.inputValue(), "Lasciata a");
  const scritte = [...(await leggi("Sessioni/Di corsa.md")).matchAll(/^ {2}- (Fatto.*)$/gm)].map((m) => m[1]);
  assert.deepEqual(scritte, righe);
});

prova("un nome a metà nello scontro propone chi gli somiglia, e gli appunti vanno insieme nel riassunto", async () => {
  const { qui, dentro, leggi, attendi, nota } = o;
  await dentro(async (n) => {
    await n.note.crea("scontro", "In mare");
    const f = await n.note.crea("sessione", "Da riassumere");
    await app.vault.process(f, (t) =>
      t.replace(
        "```gdr-sessione\n",
        '```gdr-sessione\nnote:\n  - Prendono la barca\n  - "**Turno delle fazioni** I Corsari si armano"\n  - Rompono un remo\n',
      ),
    );
  });
  await attendi(1000);
  await nota("In mare");
  await dentro((n) => n.scontri.schieraScritto("Scontri/In mare.md", "squalo x2"));
  await qui(".gdr-combattente button", { hasText: "Squalo gigante x2" }).click();
  await attendi(1000);
  assert.match(await leggi("Scontri/In mare.md"), /nome: Squalo gigante\n\s+quanti: "?2"?\n\s+voce:/);
  assert.doesNotMatch(await leggi("Scontri/In mare.md"), /nome: squalo\n/);
  await dentro((n) => n.scontri.schieraScritto("Scontri/In mare.md", "scheletri x4"));
  await attendi(800);
  assert.match(await leggi("Scontri/In mare.md"), /nome: Scheletro\n\s+quanti: "?4"?\n\s+voce:/);
  await dentro((n) => n.scontri.schieraScritto("Scontri/In mare.md", "Bavosi x2"));
  await attendi(800);
  await qui("button", { hasText: "Crea la creatura" }).click();
  await o.pagina.locator(".modal input").fill("Bavoso");
  await o.pagina.keyboard.press("Enter");
  await attendi(1500);
  assert.match(await leggi("Scontri/In mare.md"), /nome: Bavoso\n\s+quanti: "?2"?\n\s+nota:/);
  await nota("Da riassumere");
  await qui('[role="tab"]', { hasText: "Chiudi" }).click();
  await qui("button", { hasText: "Aggiungi tutti al riassunto" }).click();
  await attendi(1000);
  const riassunto = await qui(".gdr-riassunto").innerText();
  assert.match(riassunto, /Prendono la barca[\s\S]*Rompono un remo/);
  assert.doesNotMatch(riassunto, /Corsari/);
  await dentro(async () => {
    for (const x of ["Scontri/In mare.md", "Sessioni/Da riassumere.md"])
      await app.vault.delete(app.vault.getAbstractFileByPath(x));
  });
});

prova("il gruppo sale di livello insieme, il bottino passa di mano, e Atlas ha le condizioni in italiano", async () => {
  const { qui, dentro, leggi, attendi, nota } = o;
  const SCONTRO = "Scontri/Alla cala.md";
  const chi = await dentro(async (n) => {
    for (const x of ["Alba Remi", "Zeno Remi"])
      await n.note.crea("personaggio", x, { genere: "giocante", ...n.campagne.allaNascita("", "giocante") });
    await n.note.crea("personaggio", "Capitana Rua", { bottino: "una bussola incrinata", possiede: [] });
    await n.note.crea("scontro", "Alla cala");
    await new Promise((ok) => setTimeout(ok, 1000));
    await n.scontri.schieraScritto("Scontri/Alla cala.md", "Capitana Rua");
    return n.indice.gruppo().map((x) => x.nome);
  });
  assert.ok(chi.length > 1);
  const livelli = () => dentro((n) => n.indice.gruppo().map((x) => n.qui.numeri(x).livello));
  await dentro((n) =>
    n.annulla.insieme(async () => {
      for (const [i, x] of n.indice.gruppo().entries()) await n.agganci.aMano(x, "livello", i ? 4 : 3);
    }),
  );
  await attendi(1200);
  await dentro((n) => n.apriHome());
  await attendi(1200);
  await qui(".gdr-livello button", { hasText: "Tutti +1" }).click();
  await attendi(1500);
  assert.deepEqual(
    await livelli(),
    chi.map((_, i) => (i ? 5 : 4)),
  );

  await nota("Alla cala");
  await qui("button", { hasText: "Concludi lo scontro" }).click();
  const campo = qui(".gdr-bottino input");
  await campo.fill("90 mo e una pozione di guarigione");
  await campo.press("Enter");
  await attendi(1200);
  assert.match(
    await qui(".gdr-bottino").innerText(),
    /Bussola incrinata[\s\S]*a testa|a testa[\s\S]*Bussola incrinata/,
  );
  const da = (oggetto, a) => qui(`.gdr-bottino button[aria-label="${oggetto} a ${a}"]`);
  await da("Pozione di guarigione", chi[0]).click();
  await attendi(1500);
  // La voce del catalogo comprende le statistiche.
  assert.match(await leggi("Oggetti/Pozione di guarigione.md"), /costo: 50 mo/);
  await da("Pozione di guarigione", chi[1]).click();
  await attendi(1500);
  const ha = (nome) =>
    dentro((n, x) => JSON.stringify(n.indice.tutte().find((y) => y.nome === x).fm.possiede ?? []), nome);
  assert.doesNotMatch(await ha(chi[0]), /Pozione/);
  assert.match(await ha(chi[1]), /Pozione di guarigione/);

  // Una raccolta priva di sistema è configurata al primo utilizzo.
  const gioco = await dentro(async (n) => {
    const { api } = n.atlas,
      id = api.collections.defaultId(),
      f = `atlas-vtt/collections/${id}/collection.json`;
    n.dati.sistemate = [];
    await n.atlas.gruppo(n.indice.gruppo());
    const s = JSON.parse(await app.vault.adapter.read(f)).settings;
    const suoi = n.indice.gruppo().map((x) => x.file.path),
      giocanti = (await api.libraryTokens.list(id)).filter((t) => suoi.includes(t.statblockPath));
    return {
      sistema: api.collections.list().find((x) => x.id === id).systemId,
      quali: s.conditions.length,
      s,
      giocanti: giocanti.length > 0 && giocanti.every((t) => t.playerCharacter),
    };
  });
  assert.ok(gioco.giocanti, "chi è del gruppo sta fra i giocatori di Atlas");
  assert.equal(gioco.sistema, "builtin:dnd5e");
  assert.equal(gioco.quali, 15);
  assert.equal(gioco.s.conditions[0].name, "Accecato");
  assert.equal(gioco.s.gridDefaults.unitDistance, 1.5);
  // Attende l'apertura della libreria di Atlas e la chiude prima di proseguire.
  const libreria = o.pagina.locator(".atlas-asset-manager-content").first();
  await libreria.waitFor({ state: "visible" });
  for (let i = 0; i < 10 && (await libreria.isVisible()); i++) {
    await o.pagina.keyboard.press("Escape");
    await attendi(500);
  }
  await libreria.waitFor({ state: "hidden", timeout: 2000 });
  await dentro(async (n, x) => app.vault.delete(n.note.file(x)), SCONTRO);
});

prova("una missione si accetta e si chiude dalla sessione, e chi chiede un campo ci scrive subito", async () => {
  const { qui, dentro, leggi, attendi, nota, pagina } = o;
  await dentro(async (n) => {
    n.dati.oggi = "10 aprile 812";
    await n.salva();
    const m = await n.note.crea("missione", "Riaccendere la lanterna", { status: "hidden" });
    await n.note.crea("fazione", "I Palombari", { genere: "gilda" });
    await n.note.crea("sessione", "La lanterna", { in_gioco: [n.note.link(m, "")] });
  });
  await attendi(1000);
  await nota("I Palombari");
  await qui("button", { hasText: "Obiettivi in corso" }).click();
  await attendi(400);
  await pagina.keyboard.type("Svuotare il relitto");
  await pagina.keyboard.press("Enter");
  await attendi(900);
  assert.match(await leggi("Fazioni/I Palombari.md"), /Svuotare il relitto/);
  await nota("Riaccendere la lanterna");
  await aggiungiA("Un indizio");
  await pagina.keyboard.type("Olio sul molo");
  await pagina.keyboard.press("Enter");
  await attendi(1200);
  assert.match(await leggi("Indizi/Olio sul molo.md"), /porta_a:\n\s+- "\[\[Riaccendere la lanterna\]\]"/);
  await dentro((n) => {
    const m = n.indice.tutte().find((x) => x.nome === "Riaccendere la lanterna");
    return n.note.scriviCampo(
      m,
      n.config.tipo("missione").campi.find((c) => c.chiave === "entro"),
      "3 marzo",
    );
  });
  await attendi(800);
  assert.match(await leggi("Missioni/Riaccendere la lanterna.md"), /entro: 3 marzo 813/);
  await nota("La lanterna");
  await qui('.gdr-sessione [role="tab"]', { hasText: "Gioca" }).click();
  await qui("button", { hasText: "Accettata" }).click();
  await attendi(1200);
  assert.match(await leggi("Missioni/Riaccendere la lanterna.md"), /status: active/);
  await qui('button[aria-label="Riaccendere la lanterna: Completata"]').click();
  await attendi(1200);
  assert.match(await leggi("Missioni/Riaccendere la lanterna.md"), /status: done/);
  assert.match(await leggi("Sessioni/La lanterna.md"), /Missione accettata[\s\S]*Missione completata/);
  await dentro(async () => {
    for (const x of [
      "Sessioni/La lanterna",
      "Missioni/Riaccendere la lanterna",
      "Fazioni/I Palombari",
      "Indizi/Olio sul molo",
    ])
      await app.vault.delete(app.vault.getAbstractFileByPath(`${x}.md`));
  });
});

prova(
  "quello che si trova finisce in cassa o in mano a qualcuno, coi PE si sale, gli indizi vicini si vedono",
  async () => {
    const { qui, dentro, leggi, attendi, nota, pagina } = o;
    const chi = await dentro(async (n) => {
      const link = (f) => n.note.link(f, "");
      const cripta = await n.note.crea("luogo", "Cripta allagata", { genere: "dungeon", bottino: "40 mo e un calice" });
      await app.vault.process(cripta, (t) =>
        t.replace(
          /```gdr-scheda\n[\s\S]*?```/,
          (x) => `${x}\n\n\`\`\`gdr-stanze\nstanze:\n  - nome: Atrio\n    bottino: 25 ma, una torcia eterna\n\`\`\``,
        ),
      );
      await n.note.crea("indizio", "Impronte bagnate", { si_trova_in: [link(cripta)] });
      await n.note.crea("luogo", "Covo del gruppo", {
        genere: "rifugio",
        mantenimento: "30 mo al mese",
        ...n.campagne.allaNascita("luogo", "rifugio"),
      });
      await n.note.crea("creatura", "Verme della cripta");
      const s = await n.note.crea("scontro", "Nella cripta");
      await n.note.crea("sessione", "In cripta", { in_gioco: [link(cripta)] });
      await new Promise((ok) => setTimeout(ok, 1000));
      const v = n.indice.tutte().find((x) => x.nome === "Verme della cripta");
      await n.agganci.aMano(v, "pe", "20000");
      await n.scontri.schieraScritto(s.path, "Verme della cripta");
      return n.indice.gruppo().map((x) => x.nome);
    });
    const cassa = () =>
      dentro((n) =>
        n.cassa
          .resta()
          .map((x) => `${x.quante} ${x.che}`)
          .join(", "),
      );
    await nota("Cripta allagata");
    await qui('button[aria-label="40 mo in cassa"]').click();
    await attendi(1200);
    assert.equal(await cassa(), "40 mo");
    assert.equal(await qui('button[aria-label="25 ma in cassa"]').count(), 0, "una stanza non ancora vista");
    await qui('input[aria-label="Atrio: visitata"]').click();
    await attendi(1000);
    await qui('button[aria-label="25 ma in cassa"]').click();
    await attendi(1000);
    await qui(`button[aria-label="Torcia eterna a ${chi[0]}"]`).click();
    await attendi(1200);
    assert.ok(await leggi("Oggetti/Torcia eterna.md"));
    // «2 pozioni»: una per personaggio, con la relativa voce del catalogo.
    await dentro(
      (n, path) => n.note.cambiaFm(n.note.file(path), (fm) => void (fm.bottino = "40 mo e 2 pozioni di guarigione")),
      "Luoghi/Cripta allagata.md",
    );
    await attendi(1200);
    for (const x of chi.slice(0, 2)) {
      await qui(`button[aria-label="Pozione di guarigione a ${x}"]`).click();
      await attendi(1200);
    }
    for (const x of chi.slice(0, 2))
      assert.match(
        await dentro((n, x) => JSON.stringify(n.indice.tutte().find((y) => y.nome === x).fm.possiede), x),
        /Pozione di guarigione/,
      );
    assert.match(await leggi("Luoghi/Cripta allagata.md"), /1 × Pozione di guarigione/);
    // Un secondo clic annulla l'assegnazione.
    await qui('button[aria-label="25 ma in cassa"]').click();
    await attendi(1000);
    assert.equal(await cassa(), "40 mo");

    await nota("Cripta allagata");
    await qui('button[aria-label="Atrio: crea una nota"]').click();
    await attendi(1500);
    const atrio = await dentro((n) => {
      const x = n.indice.tutte().find((x) => x.nome.startsWith("Atrio") && x.fm.bottino);
      return x && { path: x.file.path, bottino: x.fm.bottino };
    });
    assert.equal(atrio?.bottino, "25 ma, una torcia eterna");
    await dentro((n, path) => app.vault.delete(n.note.file(path)), atrio.path);

    await nota("Covo del gruppo");
    await qui("button", { hasText: "Paga 30 mo dalla cassa" }).click();
    await attendi(1200);
    assert.equal(await cassa(), "10 mo");
    assert.match(await leggi("Luoghi/Covo del gruppo.md"), /pagato_il:/);

    await nota("Nella cripta");
    await qui("button", { hasText: "Concludi lo scontro" }).click();
    await qui("button", { hasText: "Aggiungi alle schede" }).click();
    await attendi(2000);
    assert.ok(await qui("button", { hasText: "Già nelle schede" }).isDisabled());
    const prima = await dentro((n) => n.indice.gruppo().map((x) => n.qui.numeri(x).livello));
    await dentro((n) => n.apriHome());
    await attendi(1000);
    await qui(".gdr-livello button", { hasText: /^Salgono$/ }).click();
    await attendi(2000);
    const dopo = await dentro((n) => n.indice.gruppo().map((x) => n.qui.numeri(x).livello));
    assert.ok(
      dopo.every((x, i) => x > prima[i]),
      `${prima} → ${dopo}`,
    );
    await qui(".gdr-cassa > button").click();
    await pagina.keyboard.type("4 mo per una corda");
    await qui(".gdr-cassa button", { hasText: "Spesa" }).click();
    await attendi(1000);
    assert.equal(await cassa(), "6 mo");

    await nota("In cripta");
    await qui('.gdr-sessione [role="tab"]', { hasText: "Gioca" }).click();
    await qui('input[aria-label="Impronte bagnate"]').click();
    await attendi(1200);
    assert.match(await leggi("Sessioni/In cripta.md"), /in_gioco:[\s\S]*Impronte bagnate/);
    await dentro(async () => {
      for (const x of [
        "Sessioni/In cripta",
        "Scontri/Nella cripta",
        "Luoghi/Covo del gruppo",
        "Luoghi/Cripta allagata",
      ])
        await app.vault.delete(app.vault.getAbstractFileByPath(`${x}.md`));
    });
  },
);

prova("in bottega si compra e si vende con la cassa, e uno scontro si propone dal posto", async () => {
  const { qui, dentro, leggi, attendi, nota } = o;
  const chi = await dentro(async (n) => {
    await n.cassa.segna({ quante: 1000, che: "mo", per: "prova" });
    await n.note.crea("luogo", "Spezieria di Nilde", { genere: "edificio", merce: ["Amuleto di osso, 7 mo"] });
    await n.note.crea("luogo", "Bosco cedro", { genere: "natura", terreno: "foresta" });
    await n.note.crea("scontro", "Nel cedro", { si_trova_in: ["[[Bosco cedro]]"] });
    return n.indice.gruppo().map((x) => x.nome);
  });
  await attendi(1200);
  const cassa = () => dentro((n) => n.cassa.resta().find((x) => x.che === "mo").quante);
  const partenza = await cassa();
  await nota("Spezieria di Nilde");
  await qui(".gdr-bottega button", { hasText: "Rinnova l'assortimento" }).click();
  await attendi(1500);
  const merce = await dentro((n) => n.indice.tutte().find((x) => x.nome === "Spezieria di Nilde").fm.merce);
  assert.ok(merce.length > 6 && merce[0] === "Amuleto di osso, 7 mo", merce.join("; "));
  const campo = qui(".gdr-bottega input[type=text]");
  await campo.fill("3 scudi");
  await campo.press("Enter");
  await attendi(1200);
  assert.match(await leggi("Luoghi/Spezieria di Nilde.md"), /3 × Scudo, 10 mo/);
  await qui(`button[aria-label="${chi[0]} compra Scudo"]`).click();
  await attendi(1500);
  assert.equal(await cassa(), partenza - 10);
  assert.match(await leggi("Luoghi/Spezieria di Nilde.md"), /2 × Scudo, 10 mo/);
  await qui(".gdr-bottega summary").click();
  await qui(`button[aria-label="${chi[0]} vende Scudo"]`).click();
  await attendi(1500);
  assert.equal(await cassa(), partenza - 5);
  assert.doesNotMatch(
    await dentro((n, x) => JSON.stringify(n.indice.tutte().find((y) => y.nome === x).fm.possiede ?? []), chi[0]),
    /Scudo/,
  );
  assert.match(await leggi("Luoghi/Spezieria di Nilde.md"), /3 × Scudo, 10 mo/);

  await nota("Nel cedro");
  await qui("button", { hasText: "Suggerisci avversari" }).click();
  assert.equal(await qui('select[aria-label="Terreno"]').inputValue(), "foresta");
  await qui("button", { hasText: "Proponi" }).click();
  await attendi(500);
  await qui(".gdr-chi-arriva button", { hasText: "Schiera" }).first().click();
  await attendi(1200);
  assert.match(await leggi("Scontri/Nel cedro.md"), /voce: dnd\.mostro\./);
  await dentro(async () => {
    for (const x of ["Scontri/Nel cedro", "Luoghi/Bosco cedro", "Luoghi/Spezieria di Nilde"])
      await app.vault.delete(app.vault.getAbstractFileByPath(`${x}.md`));
  });
});

prova("una nota scritta male si dice, e non ferma il resto", async () => {
  const { qui, dentro, leggi, attendi, nota } = o;
  const rotta = "---\ntipo: personaggio\nin_breve: uno: due\n---\n\n```gdr-scheda\n```\n";
  await dentro(async (n, t) => {
    await app.vault.create("Personaggi/Rotta.md", t);
    const f = await n.note.crea("sessione", "Storta", { svelata: true });
    await app.vault.process(f, (x) => x.replace("```gdr-sessione\n", "```gdr-sessione\nscene: [aperta\n  x: : y\n"));
  }, rotta);
  await attendi(1000);
  await nota("Rotta");
  await qui(".gdr-errore", { hasText: "riga 3" }).waitFor({ timeout: 5000 });
  await dentro((n) => n.note.daiTipo(n.note.file("Personaggi/Rotta.md"), "luogo", "Rotta"));
  assert.equal(await leggi("Personaggi/Rotta.md"), rotta);
  await nota("Storta");
  await qui(".gdr-errore", { hasText: "verificare la riga" }).waitFor({ timeout: 5000 });
  assert.ok(await dentro((n) => n.sito.genera(false)));
  await dentro(async () => {
    for (const x of ["Personaggi/Rotta.md", "Sessioni/Storta.md"])
      await app.vault.delete(app.vault.getAbstractFileByPath(x));
  });
});

prova("una cartella rinominata resta quella del suo tipo", async () => {
  const { dentro, attendi } = o;
  const esito = await dentro(async (n) => {
    const aspetta = () => new Promise((ok) => setTimeout(ok, 1200));
    await app.fileManager.renameFile(app.vault.getAbstractFileByPath("Personaggi"), "PG e PNG");
    await aspetta();
    const nata = (await n.note.crea("personaggio", "Dopo il trasloco")).path;
    await n.config.carica();
    const ricorda = n.config.tipo("personaggio").cartella,
      doppia = !!app.vault.getAbstractFileByPath("Personaggi");
    await app.fileManager.renameFile(app.vault.getAbstractFileByPath("PG e PNG"), "Personaggi");
    await aspetta();
    return { nata, ricorda, doppia };
  });
  assert.deepEqual(esito, { nata: "PG e PNG/Dopo il trasloco.md", ricorda: "PG e PNG", doppia: false });
  await attendi(500);
});

prova("un'avventura raccoglie missioni e sessioni, prepara la serata e si conclude", async () => {
  const { qui, dentro, leggi, attendi, nota, pagina } = o;
  await dentro(async (n) => {
    n.dati.oggi = "10 aprile 812";
    await n.salva();
    await n.note.crea("avventura", "La valle di cenere", { finali: ["La valle rifiorisce", "Vince il drago"] });
    await n.note.crea("personaggio", "Il Cinereo");
    await n.note.crea("evento", "Festa delle braci", { genere: "ricorrenza", quando: "12 aprile 700" });
    await n.note.crea("luogo", "Valcenere", { genere: "insediamento" });
    await n.note.crea("luogo", "Passo del Corno", { vicino_a: ["[[Valcenere|tre giorni di marcia]]"] });
  });
  await attendi(1200);
  await nota("La valle di cenere");
  // Due inserimenti consecutivi senza attesa conservano tutto il testo.
  await qui("button", { hasText: "Una missione" }).click();
  await pagina.keyboard.type("Salvare i carbonai");
  await pagina.keyboard.press("Enter");
  await pagina.keyboard.type("Rubare l'uovo");
  await pagina.keyboard.press("Enter");
  await qui("button", { hasText: "Una missione" }).click();
  await pagina.keyboard.type("Parlare al drago");
  await pagina.keyboard.press("Enter");
  await attendi(1500);
  for (const m of ["Salvare i carbonai", "Rubare l'uovo", "Parlare al drago"])
    assert.match(await leggi(`Missioni/${m}.md`), /avventura:\n\s+- "\[\[La valle di cenere\]\]"/, m);
  // Un elenco vuoto appena aperto riceve il cursore.
  await qui('[role="tab"]', { hasText: "Al tavolo" }).click();
  await aggiungiA("Scene pronte");
  await attendi(400);
  await pagina.keyboard.type("Piove cenere sul mercato");
  await pagina.keyboard.press("Enter");
  await attendi(900);
  assert.match(await leggi("Avventure/La valle di cenere.md"), /scene:\n\s+- Piove cenere sul mercato/);
  await qui('[role="tab"]', { hasText: "Panoramica" }).click();
  await qui("button", { hasText: "Comincia l'avventura" }).click();
  await attendi(900);
  await qui("button", { hasText: "Nuova sessione" }).click();
  await attendi(1500);
  const sessione = await dentro((n) => n.indice.ultimaSessione().file.path);
  assert.match(await leggi(sessione), /avventura:\n\s+- "\[\[La valle di cenere\]\]"/);
  await qui(".gdr-proposta", { hasText: "Piove cenere" }).locator("button").click();
  await attendi(1000);
  assert.match(await leggi(sessione), /testo: Piove cenere sul mercato/);
  // La scena giocata è contrassegnata nell'avventura e non più proposta.
  assert.match(await leggi("Avventure/La valle di cenere.md"), /scene:\n\s+- Piove cenere sul mercato/);
  assert.equal(await qui(".gdr-proposta", { hasText: "Piove cenere" }).count(), 0);
  // Una missione conclusa genera un evento.
  await dentro(async (n) => {
    const m = n.indice.tutte().find((x) => x.nome === "Salvare i carbonai");
    await n.note.cambiaFm(m.file, (fm) =>
      Object.assign(fm, { status: "active", successo: "I carbonai tornano a casa" }),
    );
  });
  await attendi(900);
  await qui('.gdr-sessione [role="tab"]', { hasText: "Gioca" }).click();
  await qui('button[aria-label="Salvare i carbonai: Completata"]').click();
  await attendi(1000);
  await qui("button", { hasText: "Crea un evento" }).click();
  await attendi(1200);
  assert.match(await leggi("Eventi/I carbonai tornano a casa.md"), /quando: "?10 aprile 812/);
  assert.match(await leggi("Missioni/Salvare i carbonai.md"), /causa:\n\s+- "\[\[I carbonai tornano a casa\]\]"/);
  // La festività è annuale e la distanza indicata è convertita in giorni.
  const viaggio = await dentro((n) => {
    const t = (x) => n.indice.tutte().find((y) => y.nome === x);
    return {
      feste: n.tempo.prova(5).arrivi.map((x) => x.nota.nome),
      giorni: n.qui.distanza([t("Valcenere")], t("Passo del Corno")),
      restare: n.qui.distanza([t("Valcenere")], t("Valcenere")),
    };
  });
  assert.ok(viaggio.feste.includes("Festa delle braci"), viaggio.feste.join());
  assert.deepEqual([viaggio.giorni, viaggio.restare], [3, 0]);
  // Statistiche dal grado di sfida, aumento di grado e stampa dell'avventura.
  await dentro((n) => n.note.crea("creatura", "Verme di brace"));
  await attendi(900);
  await nota("Verme di brace");
  await qui('[role="tab"]', { hasText: "Statistiche" }).click();
  await qui("button", { hasText: "Statistiche per grado di sfida" }).click();
  await qui(".gdr-misura select").first().selectOption("2");
  await qui("button", { hasText: "Applica le statistiche" }).click();
  await attendi(1500);
  assert.match(
    await leggi("Creature/Verme di brace.md"),
    /gs: "2"[\s\S]*ca: 13[\s\S]*Tiro per colpire in mischia:\* \+5/,
  );
  await qui("button", { hasText: "Cambia grado di sfida" }).click();
  await qui(".gdr-misura select").first().selectOption("5");
  await qui("button", { hasText: "Portala a GS 5" }).click();
  await attendi(1500);
  assert.match(
    await leggi("Creature/Verme di brace.md"),
    /gs: "5"[\s\S]*ca: 15[\s\S]*Tiro per colpire in mischia:\* \+7/,
  );
  const stampa = await dentro(async (n) => {
    const t = (x) => n.indice.tutte().find((y) => y.nome === x);
    const contro = n.config.modello.relazioni.find((r) => r.id === "contro");
    await n.legami.lega(t("La valle di cenere"), t("Verme di brace"), { relazione: contro, inversa: false });
    await new Promise((ok) => setTimeout(ok, 900));
    return n.riepiloghi.avventura(t("La valle di cenere"), false);
  });
  const carta = (await leggi(stampa)).split("<main>")[1];
  for (const x of ["Rubare l'uovo", "Verme di brace", "Vince il drago", "Tiro per colpire"])
    assert.ok(carta.includes(x) || carta.includes(x.replace("'", "&#39;")), x);
  assert.ok(!/\[\[|\{\{|undefined/.test(carta));
  await nota("La valle di cenere");
  await qui("button", { hasText: "Concludi" }).click();
  await qui("button", { hasText: "La valle rifiorisce" }).click();
  await attendi(1200);
  assert.match(await leggi("Avventure/La valle di cenere.md"), /stato: conclusa[\s\S]*esito: La valle rifiorisce/);
  assert.match(await leggi(sessione), /Si conclude \[\[La valle di cenere\]\]/);
  await dentro(async (_, s) => {
    for (const x of [
      s,
      "Avventure/La valle di cenere.md",
      "Missioni/Salvare i carbonai.md",
      "Missioni/Rubare l'uovo.md",
      "Missioni/Parlare al drago.md",
      "Personaggi/Il Cinereo.md",
      "Creature/Verme di brace.md",
      "Eventi/Festa delle braci.md",
      "Eventi/I carbonai tornano a casa.md",
      "Luoghi/Valcenere.md",
      "Luoghi/Passo del Corno.md",
    ])
      await app.vault.delete(app.vault.getAbstractFileByPath(x));
  }, sessione);
});

prova(
  "un dungeon generato da Atlas porta mappa e stanze nella nota, e quello che si scrive torna sulla mappa",
  async () => {
    const { qui, dentro, leggi, attendi, nota } = o;
    const DOVE = "atlas-vtt/collections/prova",
      SCENA = `${DOVE}/scenes/Cripta sommersa.atlasmap`,
      SUA = `${DOVE}/notes/Cripta sommersa.md`;
    await dentro(async (n) => {
      await n.note.crea("luogo", "Cripta sommersa", { genere: "dungeon" });
    });
    await attendi(900);
    await nota("Cripta sommersa");
    // Il pulsante richiede il generatore di Atlas: il test ne rileva un'eventuale ridenominazione.
    await qui("button", { hasText: "Genera la mappa in Atlas" }).click();
    await attendi(2500);
    assert.ok(await dentro(() => app.workspace.getLeavesOfType("atlas-dungeon-generator").length));
    // La generazione effettiva richiede troppo tempo: i due file sono creati nello stesso formato.
    await dentro(
      async (n, { SCENA, SUA, DOVE }) => {
        await n.note.cartella(`${DOVE}/scenes`);
        await n.note.cartella(`${DOVE}/notes`);
        await app.vault.create(
          SUA,
          "# Cripta sommersa\n\n## 1\n\nUscite: una porta a nord.\n\n## 2 · Stanza del boss\n\nTerreno: Piattaforma, 10 ft di altezza.\n",
        );
        const pins = { a: { id: "pin_dungeon_1", kind: "pin", notePath: `${SUA}#1` } };
        await app.vault.create(SCENA, JSON.stringify({ state: { objects: { pins } } }));
      },
      { SCENA, SUA, DOVE },
    );
    await attendi(2000);
    const luogo = "Luoghi/Cripta sommersa.md";
    assert.match(
      await leggi(luogo),
      /mappa: "\[\[atlas-vtt\/collections\/prova\/scenes\/Cripta sommersa\.atlasmap\]\]"/,
    );
    assert.match(await leggi(luogo), /numero: "2"\n\s+nome: Stanza del boss\n\s+pianta: .*3 m di altezza/);
    await nota("Cripta sommersa");
    await qui('button[aria-label="Stanza 1: descrivi il contenuto"]').click();
    await attendi(400);
    await o.pagina.keyboard.type("Acqua nera fino alle ginocchia");
    await o.pagina.keyboard.press("Enter");
    await attendi(1200);
    assert.match(await leggi(luogo), /vista: Acqua nera fino alle ginocchia/);
    assert.match(await leggi(SUA), /## 1\n\nUscite: una porta a nord\.\n\n%%gdr:[^%]*%%\nAcqua nera/);
    await dentro(
      async (_, tutti) => {
        for (const l of app.workspace.getLeavesOfType("atlas-dungeon-generator")) l.detach();
        for (const x of tutti) await app.vault.delete(app.vault.getAbstractFileByPath(x), true);
      },
      [luogo, DOVE],
    );
  },
);

prova("i luoghi si mettono sulla mappa con un clic, anche se la scena è aperta in Atlas", async () => {
  const { qui, dentro, leggi, attendi, nota, pagina } = o;
  await dentro(async (n) => {
    const tela = document.createElement("canvas");
    Object.assign(tela, { width: 800, height: 400 });
    tela.getContext("2d").fillRect(0, 0, 800, 400);
    const png = await new Promise((ok) => tela.toBlob(ok, "image/png"));
    await app.vault.createBinary("Costa alta.png", await png.arrayBuffer());
    await n.note.crea("luogo", "Costa alta", { genere: "regione", mappa: "[[Costa alta.png]]" });
    for (const [x, genere] of [
      ["Borgo Salso", "insediamento"],
      ["Grotta del Tonno", "natura"],
    ])
      await n.note.crea("luogo", x, { genere, si_trova_in: ["[[Costa alta]]"] });
  });
  await attendi(1200);
  const posa = async (x, y) => {
    const r = await pagina.locator(".gdr-pianta img").boundingBox();
    await pagina.mouse.click(r.x + r.width * x, r.y + r.height * y);
    await attendi(200);
  };
  const apri = async () => {
    await nota("Costa alta");
    await qui("button", { hasText: "Metti i luoghi sulla mappa" }).click();
    await pagina.locator(".gdr-pianta img").waitFor({ timeout: 30000 });
    await attendi(800);
  };
  await apri();
  await posa(0.25, 0.5);
  await posa(0.75, 0.25);
  await pagina.locator("button", { hasText: "Salva sulla mappa" }).click();
  await attendi(1500);
  const scena = await dentro(
    (n) => n.note.risolvi(n.indice.tutte().find((x) => x.nome === "Costa alta").fm.mappa, "").path,
  );
  const segni = async () => Object.values(JSON.parse(await leggi(scena)).state.objects.pins);
  const [borgo, grotta] = await segni();
  assert.deepEqual([borgo.notePath, borgo.icon, borgo.gmOnly], ["Luoghi/Borgo Salso.md", "village", true]);
  assert.deepEqual([grotta.notePath, grotta.icon], ["Luoghi/Grotta del Tonno.md", "cave"]);
  assert.ok(Math.abs(borgo.x - 200) < 6 && Math.abs(borgo.y - 200) < 6, `${borgo.x}, ${borgo.y}`);
  // Con la scena aperta in Atlas, che la salva alla chiusura, la modifica deve essere conservata.
  await nota("Costa alta");
  await qui("button", { hasText: "Apri la mappa in Atlas" }).click();
  await attendi(5000);
  await apri();
  await pagina.locator(".gdr-posa button", { hasText: "Borgo Salso" }).first().click();
  await posa(0.5, 0.75);
  await pagina.locator('button[aria-label="Rimuovi Grotta del Tonno dalla mappa"]').click();
  await pagina.locator("button", { hasText: "Salva sulla mappa" }).click();
  await attendi(5000);
  const dopo = await segni();
  assert.equal(dopo.length, 1);
  assert.ok(Math.abs(dopo[0].x - 400) < 6 && Math.abs(dopo[0].y - 300) < 6, `${dopo[0].x}, ${dopo[0].y}`);
  // In assenza di Atlas, come sui dispositivi mobili: immagine visibile e segnaposti attivi.
  await dentro(async () => {
    for (const l of app.workspace.getLeavesOfType("atlas-vtt")) l.detach();
    await new Promise((ok) => setTimeout(ok, 800));
    await app.plugins.disablePlugin("atlas-vtt");
  });
  try {
    await nota("Borgo Salso");
    await nota("Costa alta");
    await qui("[role=tab]", { hasText: "Ambiente" }).click();
    await qui(".gdr-pianta button", { hasText: "Borgo Salso" }).click({ timeout: 15000 });
    await attendi(1000);
    assert.equal(await dentro(() => app.workspace.getActiveFile().basename), "Borgo Salso");
    assert.ok(await dentro(() => !app.commands.listCommands().some((c) => c.id === "gdr-nucleo:regia")));
  } finally {
    await dentro(() => app.plugins.enablePlugin("atlas-vtt"));
    await attendi(3000);
  }
  await dentro(async (_, scena) => {
    for (const l of app.workspace.getLeavesOfType("atlas-vtt")) l.detach();
    await new Promise((ok) => setTimeout(ok, 800));
    for (const x of ["Costa alta", "Borgo Salso", "Grotta del Tonno"])
      await app.vault.delete(app.vault.getAbstractFileByPath(`Luoghi/${x}.md`));
    for (const x of [scena, "Costa alta.png"]) await app.vault.delete(app.vault.getAbstractFileByPath(x));
  }, scena);
});

prova("un gioco che non c'è si crea dalle impostazioni, si gioca e si cambia senza uscire da Obsidian", async () => {
  const { qui, dentro, leggi, attendi, nota, pagina } = o;
  const prima = await dentro((n) => n.dati.gioco);
  await dentro(() => app.setting.open());
  await attendi(2500);
  // Le impostazioni usano una finestra propria; le altre si aprono in quella attiva.
  const finestra =
    pagina
      .context()
      .pages()
      .find((x) => x !== pagina) ?? pagina;
  await finestra.evaluate(() => window.dispatchEvent(new Event("focus")));
  await finestra.locator(".vertical-tab-nav-item", { hasText: "GDR" }).click();
  const premi = (nome) => finestra.getByRole("button", { name: nome, exact: true }).last().click({ timeout: 15000 });
  await premi("Crea");
  await finestra.locator("#gdr-gioco-nome").fill("Prove d'orrore");
  await finestra.locator("#gdr-gioco-modo").selectOption("sotto");
  await finestra.locator("#gdr-gioco-valori").fill("Mente, Tipo");
  await finestra.locator("#gdr-gioco-punti").fill("PF, Sanità");
  await premi("Crea il gioco");
  await attendi(2000);
  assert.deepEqual(await dentro((n) => [n.dati.gioco, n.config.guai]), ["prove_d_orrore", []]);

  // Gli errori sono segnalati durante la scrittura e la chiusura non scarta le modifiche.
  await premi("Modifica");
  const area = finestra.locator(".gdr-file textarea"),
    scritto = await area.inputValue();
  await area.fill(scritto.replace(/^campi:/m, "campo:"));
  await finestra.getByText("Forse «campi»?").waitFor({ timeout: 5000 });
  await area.fill(scritto.replace("dado: 1d100", "dado: 1d20"));
  await area.press("Escape");
  await finestra.getByText("Chiudere senza salvare?").waitFor({ timeout: 5000 });
  await premi("Annulla");
  await premi("Salva");
  await attendi(1500);
  assert.equal(await dentro((n) => n.config.modulo.dado), "1d20");

  await dentro((n) => n.note.crea("creatura", "Cosa nel pozzo", {}));
  await attendi(1200);
  await dentro(async (n) => {
    const nota = n.indice.tutte().find((x) => x.nome === "Cosa nel pozzo");
    await n.agganci.aMano(nota, "mente", 35);
  });
  await attendi(1500);
  await nota("Cosa nel pozzo");
  await qui("[role=tab]", { hasText: "Statistiche" }).click();
  await qui(".gdr-gioco button", { hasText: "Mente" }).waitFor({ timeout: 10000 });
  const modello = "atlas-vtt/statblock-templates/Creatura Prove d'orrore.atlastemplate";
  assert.ok(await dentro((n, x) => app.vault.adapter.exists(x), modello));
  assert.match(await leggi("Creature/Cosa nel pozzo.md"), /atlas-template: creatura-prove-d-orrore-it-gdr/);

  // Eliminato il file, il gioco è deselezionato e i valori della nota sono conservati.
  await finestra.locator('[aria-label^="Cestina prove_d_orrore"]').last().click();
  await premi("Cestina");
  await attendi(1500);
  const dopo = await dentro(async (n, gioco) => {
    const f = n.indice.tutte().find((x) => x.nome === "Cosa nel pozzo").file,
      testo = await app.vault.read(f),
      ora = n.dati.gioco;
    await app.vault.delete(f);
    n.dati.gioco = gioco;
    await n.salva();
    app.setting.close();
    return [ora, /35/.test(testo)];
  }, prima);
  assert.deepEqual(dopo, ["", true]);
});

prova(
  "una regola aggiuntiva si accende per il gruppo, si segna al tavolo e si spegne senza perdere niente",
  async () => {
    const { qui, dentro, leggi, attendi, pagina, nota } = o;
    const [chi, dove] = await dentro(async (n) => {
      if (!n.indice.gruppo().length) await n.note.crea("personaggio", "Tilda", { genere: "giocante" });
      await new Promise((ok) => setTimeout(ok, 1200));
      n.apriHome();
      return [n.indice.gruppo()[0].nome, n.cassa.dove().file.path];
    });
    await attendi(1500);
    await qui("button", { hasText: "Regole aggiuntive" }).first().click();
    for (const x of ["Stress", "Domande di fine sessione"]) {
      await qui(".gdr-regole label", { hasText: x }).first().click();
      await attendi(1000);
    }
    assert.match(await leggi(dove), /aggiunte:\n\s+- stress\n\s+- bilancio/);

    await qui("button", { hasText: "Crea una regola" }).first().click();
    await pagina.locator("#gdr-regola-nome").fill("Sospetto");
    await pagina.locator("#gdr-regola-del").selectOption("gruppo");
    await pagina.locator("#gdr-regola-massimo").fill("3");
    await pagina.locator("#gdr-regola-soglie").fill("1: li seguono");
    await pagina.getByRole("button", { name: "Crea la regola" }).click();
    await attendi(2000);
    assert.deepEqual(await dentro((n) => [n.aggiunte.accese().map((a) => a.id), n.config.guai]), [
      ["stress", "bilancio", "sospetto"],
      [],
    ]);

    await dentro((n) => n.note.crea("sessione", "Serata di prova", {}));
    await attendi(1500);
    await nota("Serata di prova");
    await qui(".gdr-sessione [role=tab]", { hasText: "Gioca" }).click();
    await qui(`[aria-label="${chi}, Stress: più"]`).first().click();
    await attendi(900);
    await qui('[aria-label$=", Sospetto: più"]').first().click();
    await qui(".gdr-pesa", { hasText: "Li seguono." }).first().waitFor({ timeout: 8000 });
    await qui(".gdr-sessione [role=tab]", { hasText: "Chiudi" }).click();
    await qui("label", { hasText: "Avete scoperto qualcosa" }).click();
    await attendi(1200);
    assert.match(await leggi("Sessioni/Serata di prova.md"), /si:\n\s+- .*Avete scoperto/);

    const resta = await dentro(async (n) => {
      for (const id of ["stress", "bilancio", "sospetto"]) await n.aggiunte.accendi(id, false);
      await n.config.cestina("_gdr/aggiunte/sospetto.yaml");
      await app.vault.delete(app.vault.getAbstractFileByPath("Sessioni/Serata di prova.md"));
      await new Promise((ok) => setTimeout(ok, 1000));
      return [n.aggiunte.accese().length, n.indice.gruppo()[0].fm.tracce];
    });
    assert.deepEqual(resta, [0, { stress: 1 }]);
  },
);

prova("una prova lunga finisce nel riassunto, e una torcia va avanti anche a nota chiusa", async () => {
  const { qui, dentro, leggi, attendi, nota } = o;
  await dentro((n) => n.note.crea("sessione", "Serata lunga", {}));
  await attendi(1500);
  await nota("Serata lunga");
  await qui(".gdr-sessione [role=tab]", { hasText: "Gioca" }).click();
  await qui("button", { hasText: "Prova lunga" }).click();
  const scrivi = async (aiuto, t) => {
    const c = qui(`[placeholder="${aiuto}"]`).first();
    await c.fill(t);
    await c.press("Enter");
    await attendi(1200);
  };
  await scrivi("Es. Fuga sui tetti 4/2", "Rituale 2/1");
  for (let i = 0; i < 2; i++) {
    await qui('[aria-label="Rituale, successi: più"]').click();
    await attendi(900);
  }
  await qui("button", { hasText: "al riassunto" }).first().click();
  await attendi(1200);
  const scritto = await leggi("Sessioni/Serata lunga.md");
  assert.match(scritto, /Rituale: ci riescono senza un intoppo/);
  assert.doesNotMatch(scritto, /servono/);

  await qui("button", { hasText: "Tempo reale" }).click();
  await scrivi("Es. Torcia 60", "Torcia 60");
  await nota("Leggimi");
  await attendi(1500);
  const [quanti, resta] = await dentro(async (n) => {
    const r = n.tempoReale.tutti(),
      ms = r[0].fino - Date.now();
    await n.tempoReale.togli(r[0].id);
    await app.vault.delete(app.vault.getAbstractFileByPath("Sessioni/Serata lunga.md"));
    return [r.length, ms];
  });
  assert.ok(quanti === 1 && resta < 60 * 60000 && resta > 59 * 60000, String(resta));
});

prova("la pianta di una città: un numero diventa una nota, e in Atlas arriva coi segnaposti", async () => {
  const { qui, dentro, leggi, attendi, nota } = o;
  await dentro((n) =>
    n.note.crea("luogo", "Porto Livido", {
      genere: "insediamento",
      dimensione: "cittadina",
      in_breve: "Un porto di mare",
    }),
  );
  await attendi(1500);
  await nota("Porto Livido");
  await qui("[role=tab]", { hasText: "Ambiente" }).click();
  await qui("button", { hasText: "Disegna la pianta" }).click();
  await attendi(1500);
  assert.match(await leggi("Luoghi/Porto Livido.md"), /acqua: costa/);
  // La disposizione è variabile: il numero è portato al centro della finestra, lontano dalla barra di stato.
  const numero = qui('.gdr-citta-disegno .mapsmith-badge[data-place="1"]');
  await numero.evaluate((x) => x.scrollIntoView({ block: "center" }));
  await attendi(300);
  await numero.click();
  await qui(".gdr-citta button", { hasText: "Crea la nota" }).click();
  await attendi(1800);
  const nata = await dentro((n) => {
    const x = n.indice.tutte().find((y) => y.fm.numero === 2);
    return x && [x.fm.genere, n.qui.verso(x, "si_trova_in").map((y) => y.nome), !!x.fm.gancio];
  });
  assert.deepEqual(nata, ["edificio", ["Porto Livido"], true]);
  await qui(".gdr-citta button", { hasText: "Porta in Atlas" }).click();
  await attendi(6000);
  const pins = await dentro(async (n) => {
    const x = n.indice.tutte().find((y) => y.nome === "Porto Livido"),
      f = n.note.risolvi(x.fm.mappa, x.file.path),
      d = JSON.parse(await app.vault.read(f));
    for (const l of app.workspace.getLeavesOfType("atlas-vtt")) l.detach();
    return Object.values(d.state.objects.pins).map((q) => q.x > 0 && q.y > 0 && q.notePath.startsWith("Luoghi/"));
  });
  assert.deepEqual(pins, [true]);
});

prova("lo stemma di una casata nasce dal simbolo, si cambia e resta lo stesso file", async () => {
  const { qui, dentro, leggi, attendi, nota, pagina } = o;
  await dentro((n) =>
    n.note.crea("fazione", "Casa Merlana", { genere: "famiglia", simbolo: "sole nero su campo bianco" }),
  );
  await attendi(1500);
  await nota("Casa Merlana");
  await qui("button[aria-label='Disegna lo stemma']").click();
  const finestra = pagina.locator(".gdr-componi-stemma");
  assert.match(
    await finestra.locator("figcaption").innerText(),
    /^D'argento.*al sole di nero|^D'argento.*soli di nero/,
  );
  await finestra.locator("button", { hasText: "Usa questo stemma" }).click();
  await attendi(1500);
  let testo = await leggi("Fazioni/Casa Merlana.md");
  assert.match(testo, /simbolo: sole nero su campo bianco/);
  assert.match(testo, /immagine: .*Stemma - Casa Merlana\.svg/);
  await qui(".gdr-testata img").click();
  await finestra.locator("[aria-label='Colore della figura'] [aria-label='rosso']").click();
  await finestra.locator("button", { hasText: "Usa questo stemma" }).click();
  await attendi(1500);
  testo = await leggi("Fazioni/Casa Merlana.md");
  assert.match(testo, /colore_figura: rosso/);
  const file = await dentro(() =>
    app.vault
      .getFiles()
      .filter((f) => f.name.startsWith("Stemma - Casa Merlana"))
      .map((f) => f.name),
  );
  assert.deepEqual(file, ["Stemma - Casa Merlana.svg"]);
  assert.ok(await qui(".gdr-testata img").evaluate((i) => i.naturalWidth > 0));
  // Il sito contiene lo stemma, usato anche per il token di Atlas.
  await dentro((n) => n.note.cambiaFm(n.note.file("Fazioni/Casa Merlana.md"), (fm) => void (fm.svelata = true)));
  await attendi(1000);
  assert.match(
    await leggi(await dentro((n) => n.sito.genera(false))),
    /<h2>Casa Merlana<\/h2><img class="stemma" src="data:image\/webp;base64,/,
  );
  await dentro((n) => n.atlas.aggiornaToken(n.indice.nota("Fazioni/Casa Merlana.md")));
  await attendi(1500);
  assert.ok(
    await dentro(async (n) => {
      const { api } = n.atlas,
        c = api.collections.list().map((x) => x.id),
        tutti = await Promise.all(c.map((x) => api.libraryTokens.list(x)));
      return tutti.flat().some((t) => t.name === "Casa Merlana");
    }),
  );
  // Chiude la libreria di Atlas, che coprirebbe i test successivi.
  for (let i = 0; i < 4 && (await pagina.locator(".atlas-asset-grid-virtual").count()); i++) {
    await pagina
      .locator(".atlas-portal-host button[aria-label*='lose' i], .atlas-portal-host button[aria-label*='hiudi' i]")
      .first()
      .click({ timeout: 2000 })
      .catch(() => pagina.keyboard.press("Escape"));
    await attendi(500);
  }
  assert.equal(await pagina.locator(".atlas-asset-grid-virtual").count(), 0);
});

prova("il caso risponde sì o no, e il progetto di un personaggio finisce negli appunti", async () => {
  const { qui, dentro, leggi, attendi, nota } = o;
  await dentro(async (n) => {
    await n.note.crea("personaggio", "Ilda Prova", { genere: "giocante", lavori: ["[1/2] Aprire una bottega"] });
    await n.note.crea("sessione", "Sessione dei progetti");
  });
  await attendi(1800);
  await nota("Sessione dei progetti");
  await qui(".gdr-sessione [role=tab]", { hasText: "Gioca" }).click();
  await apriSezione("Improvvisa");
  await qui("[aria-label='Domanda con risposta sì o no']").fill("La porta è chiusa?");
  await qui(".gdr-al-caso button", { hasText: "Probabile" }).click();
  await qui(".gdr-al-caso button", { hasText: "agli appunti" }).click();
  await attendi(1200);
  assert.match(await leggi("Sessioni/Sessione dei progetti.md"), /La porta è chiusa\? (Sì|No)/);
  await qui(".gdr-sessione [role=tab]", { hasText: "Chiudi" }).click();
  await qui("[aria-label='Aggiungi un passo: Aprire una bottega']").click();
  await attendi(1500);
  assert.match(await leggi("Personaggi/Ilda Prova.md"), /\[2\/2\] Aprire una bottega/);
  assert.match(await leggi("Sessioni/Sessione dei progetti.md"), /Ilda Prova\]\] ce l'ha fatta: Aprire una bottega/);
});

prova("lo schermo dei giocatori mostra l'immagine, e il nome solo se la nota è pubblicata", async () => {
  const { qui, dentro, attendi, nota, pagina } = o;
  await dentro(async (n) => {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="teal"/></svg>';
    await app.vault.create("Ritratto velato.svg", svg);
    await n.note.crea("personaggio", "La Spia Velata", {
      genere: "principale",
      immagine: "[[Ritratto velato.svg]]",
      in_breve: "Una mercante di stoffe",
      passi: 1,
      passi_totali: 4,
    });
  });
  await attendi(1800);
  await nota("La Spia Velata");
  const nuova = pagina.context().waitForEvent("page");
  await daMenu(qui(".gdr-fondo"), "Mostra ai giocatori");
  const schermo = await nuova;
  await schermo.locator(".gdr-davanti img").waitFor();
  assert.ok(await schermo.locator(".gdr-davanti img").evaluate((i) => i.decode().then(() => i.naturalWidth > 0)));
  const vede = () => schermo.locator(".gdr-scena").innerText();
  assert.doesNotMatch(await vede(), /Spia|stoffe/);
  // L'orologio è visibile senza il nome della nota.
  await dentro((n) => n.platea.cambia("Personaggi/La Spia Velata.md"));
  await schermo.locator(".gdr-accanto .gdr-orologio").waitFor();
  assert.doesNotMatch(await vede(), /Spia/);
  await dentro((n) =>
    n.note.cambiaFm(n.indice.nota("Personaggi/La Spia Velata.md").file, (fm) => void (fm.svelata = true)),
  );
  await schermo.locator("h1", { hasText: "La Spia Velata" }).waitFor();
  assert.match(await vede(), /Una mercante di stoffe/);
  // I collegamenti successivi non si aprono nella vista dei giocatori.
  await dentro(() => app.workspace.openLinkText("La Spia Velata", "", false));
  await attendi(800);
  assert.ok(await dentro((n) => n.platea.aperta));
  await qui("button", { hasText: "Rimuovi dallo schermo" }).click();
  await schermo.locator(".gdr-attesa").waitFor();
  await dentro((n) => n.platea.chiudi());
  await attendi(800);
  assert.equal(await dentro((n) => n.platea.aperta), false);
});

prova("a fine sessione esperienza, monete e punti vanno nelle schede con un clic, una volta sola", async () => {
  const { qui, dentro, leggi, attendi, nota } = o;
  await dentro(async (n) => {
    n.schermo.prima = n.dati.gioco;
    n.dati.gioco = "dnd55";
    await n.salva();
    if (!n.cassa.dove()) await n.notaMondo();
    await n.note.crea("personaggio", "Nila del Conto", { genere: "giocante" });
    await n.aggiunte.accendi("bilancio", true);
    await n.note.crea("missione", "Il fanale spento", {
      status: "done",
      rewards: "300 mo, 90 PE a testa, un anello",
    });
    await n.note.crea("sessione", "Sessione del conto", { in_gioco: ["[[Il fanale spento]]"] });
  });
  await attendi(2000);
  await nota("Sessione del conto");
  await qui(".gdr-sessione [role=tab]", { hasText: "Chiudi" }).click();
  await qui(".gdr-spunta input").first().check();
  await attendi(1200);
  const prima = await dentro((n) => n.indice.gruppo().map((x) => Number(n.qui.numeri(x).pe ?? 0)));
  await qui("button", { hasText: "Scrivi nelle schede" }).click();
  await attendi(2000);
  const dopo = await dentro((n) =>
    n.indice.gruppo().map((x) => ({ pe: Number(n.qui.numeri(x).pe), punti: x.fm.tracce?.crescita })),
  );
  assert.ok(
    dopo.length > 0 && dopo.every((x, i) => x.pe >= prima[i] + 90 && x.punti === 1),
    JSON.stringify({ prima, dopo }),
  );
  assert.ok(await dentro((n) => n.cassa.righe().some((r) => r.includes("300 mo") && r.includes("Il fanale spento"))));
  assert.match(await leggi("Missioni/Il fanale spento.md"), /pe_dati: 90/);
  // L'oggetto è assegnato una sola volta; l'anello resta disponibile.
  assert.equal(await qui("button", { hasText: "Scrivi nelle schede" }).count(), 0);
  await qui("[aria-label^='Anello a ']").first().waitFor();
  await dentro((n) => n.annulla.ultima());
  await attendi(2000);
  assert.doesNotMatch(await leggi("Missioni/Il fanale spento.md"), /pe_dati/);
  await dentro(async (n) => {
    await n.aggiunte.accendi("bilancio", false);
    n.dati.gioco = n.schermo.prima;
    await n.salva();
  });
});

prova("nello stesso giorno fa lo stesso tempo, si può cambiare, e sotto terra non pesa", async () => {
  const { dentro, attendi } = o;
  const esito = await dentro(async (n) => {
    const { giro, luogo } = n.qui;
    const finto = (fm) => {
      const x = { nome: "Prova", tipo: "luogo", file: { path: "x" }, fm };
      n.qui.giro = () => [x];
      n.qui.luogo = () => x;
    };
    if (n.tempo.oggi() === null) await n.tempo.decidi(`10 ${n.config.calendario.mesi[0].nome} 1021`);
    finto({ genere: "regione", clima: "artico" });
    const a = n.meteo.detto(),
      b = n.meteo.detto();
    await n.meteo.cambia();
    const c = n.meteo.detto();
    finto({ genere: "dungeon", clima: "artico" });
    const sotto = n.meteo.comporta({ gradi: -30, cielo: "bufera", vento: "vento forte" });
    Object.assign(n.qui, { giro, luogo });
    return { a, b, c, sotto };
  });
  assert.ok(esito.a && esito.a === esito.b && esito.c !== esito.a, JSON.stringify(esito));
  assert.deepEqual(esito.sotto, []);
  await attendi(500);
});

prova("una mappa di Azgaar diventa note, le note tornano nella mappa, e una mano non si perde", async () => {
  const { dentro, leggi, attendi, pagina } = o;
  const file = (contenuto) => ({ name: "isola.map", mimeType: "text/plain", buffer: Buffer.from(contenuto) });
  const finestra = () => dentro(() => app.commands.executeCommandById("gdr-nucleo:azgaar"));
  const messaggi = () =>
    pagina.evaluate(() => [...document.querySelectorAll(".notice")].map((x) => x.innerText).join(" "));
  // La nota esistente è associata alla mappa, senza duplicati.
  await dentro((n) => n.note.crea("luogo", "Guado", { in_breve: "Ci si passa a piedi" }, "Una riga mia."));
  await attendi(1200);
  await finestra();
  await pagina.locator(".modal input[type=file]").setInputFiles(file("non è una mappa"));
  await pagina.locator(".modal .gdr-errore", { hasText: "non è una mappa di Azgaar" }).waitFor();
  await pagina.locator(".modal input[type=file]").setInputFiles(file(mappaAzgaar()));
  await pagina.locator(".modal", { hasText: "2 regni, 3 città" }).waitFor();
  await pagina.locator(".modal label", { hasText: "Luoghi notevoli" }).click();
  await pagina.locator(".modal label", { hasText: "Storia" }).click();
  await pagina.getByRole("button", { name: "Importa", exact: true }).click();
  await pagina.locator(".modal").waitFor({ state: "detached", timeout: 60000 });
  await attendi(1500);
  const ducato = await leggi("Fazioni/Ducato di Salaria.md");
  assert.match(ducato, /ha_sede_in:\n\s+- "\[\[Portoscuro\]\]"/);
  assert.match(ducato, /\[\[Regno di Karrath\|in guerra\]\]/);
  assert.match(ducato, /immagine:/);
  const guado = await leggi("Luoghi/Guado.md");
  assert.match(guado, /in_breve: "?Ci si passa a piedi/);
  assert.match(guado, /azgaar: "?citta:3/);
  assert.match(guado, /si_trova_in:\n\s+- "\[\[Salaria\]\]"[^]*Una riga mia/);
  assert.match(await leggi("Luoghi/Vulcano vicino a Guado.md"), /genere: "?natura/);
  const guerra = await leggi("Eventi/Guerra tra Salaria e Karrath.md");
  assert.match(guerra, /quando: "?521/);
  assert.match(guerra, /coinvolge:\n\s+- "\[\[Ducato di Salaria\]\]"\n\s+- "\[\[Regno di Karrath\]\]"/);

  // Con il plugin di Azgaar attivo le note sono associate agli elementi della mappa: una sola per regno.
  await dentro(async (n) => {
    app.plugins.enabledPlugins.add("fantasy-map-generator");
    await app.vault.adapter.mkdir("_gdr/copie");
    await app.vault.adapter.write("_gdr/copie/vecchia.map", "x");
    await n.azgaar.affianca();
    app.plugins.enabledPlugins.delete("fantasy-map-generator");
  });
  await attendi(1200);
  assert.match(await leggi("Luoghi/Guado.md"), /fmg_id: burg-3\nfmg_map: 1\n/);
  assert.match(await leggi("Luoghi/Salaria.md"), /fmg_id: state-1\n/);
  assert.doesNotMatch(await leggi("Fazioni/Ducato di Salaria.md"), /fmg_id/);
  assert.equal(await leggi("_gdr/copie/vecchia.map.bak"), "x");
  // La prima sessione propone una città e il conflitto in corso.
  const pronte = await dentro(async (n) => {
    const f = await n.note.crea("sessione", "Sessione di prova");
    await new Promise((ok) => setTimeout(ok, 1000));
    const out = n.sessioni.proposte(n.indice.nota(f.path), []).map((x) => [x.nota.nome, x.nota.fm.genere]);
    await app.vault.delete(f);
    return out;
  });
  assert.ok(pronte.some(([, genere]) => genere === "insediamento"));
  assert.ok(pronte.some(([nome]) => nome === "Guerra tra Salaria e Karrath (638)"));

  // Dalle note alla mappa.
  await dentro(async (n) => {
    const f = app.vault.getAbstractFileByPath("Luoghi/Karr.md");
    await n.note.cambiaFm(f, (fm) => void (fm.in_breve = "Scavata nel sale"));
    await app.fileManager.renameFile(f, "Luoghi/Karrun.md");
  });
  await attendi(1500);
  await finestra();
  await pagina.locator(".modal li", { hasText: "Karr diventa Karrun" }).waitFor();
  await pagina.getByRole("button", { name: "Salva le modifiche nella mappa" }).click();
  await pagina.locator(".modal", { hasText: "Riporta nella mappa" }).waitFor();
  const dove = await dentro((n) => n.azgaar.registro.file);
  assert.match(await leggi(dove), /"name":"Karrun"[^]*/);
  assert.match(await leggi(dove), /Scavata nel sale/);
  await pagina.keyboard.press("Escape");
  await attendi(1800);

  // Dalla mappa alle note: salvataggio di Azgaar basato su una versione precedente, con altre modifiche.
  await dentro(async (n) => {
    await n.note.cambiaFm(
      app.vault.getAbstractFileByPath("Luoghi/Guado.md"),
      (fm) => void (fm.popolazione = "nessuno"),
    );
  });
  const nuova = mappaAzgaar({ capitale: "Portochiaro", nota: "<p>Qui il fiume è basso.</p>", aggiunta: true });
  await pagina.evaluate(([d, t]) => app.vault.adapter.write(d, t), [dove, nuova]);
  await attendi(2500);
  assert.match(await messaggi(), /Mappa di Azgaar modificata/);
  await finestra();
  await pagina.getByRole("button", { name: /aggiorna le note/ }).click();
  await pagina.locator(".modal input[type=file]").waitFor({ state: "attached", timeout: 30000 });
  await attendi(1500);
  const dopo = await dentro(() => app.vault.getMarkdownFiles().map((f) => f.path));
  assert.ok(dopo.includes("Luoghi/Portochiaro.md") && !dopo.includes("Luoghi/Portoscuro.md"));
  assert.ok(dopo.includes("Luoghi/Torrenera.md"));
  // Il nome aggiornato nella nota prevale sulla versione obsoleta della mappa.
  assert.ok(dopo.includes("Luoghi/Karrun.md"));
  assert.match(await leggi("Fazioni/Ducato di Salaria.md"), /\[\[Portochiaro\]\]/);
  const poi = await leggi("Luoghi/Guado.md");
  assert.match(poi, /popolazione: "?nessuno/);
  assert.match(poi, /Una riga mia\.[^]*Qui il fiume è basso\./);
  assert.ok((await dentro((n) => [...n.azgaar.daRiportare().keys()])).includes("citta:2"));

  // Gli elementi esclusi sono importabili in seguito; quelli eliminati non sono ripristinati.
  await dentro(async (n) => {
    n.azgaar.registro.scelte.fedi = false;
    await app.vault.delete(app.vault.getAbstractFileByPath("Luoghi/Vulcano vicino a Guado.md"));
    await app.vault.delete(app.vault.getAbstractFileByPath("Divinità/Olu.md"));
    delete n.azgaar.registro.cose["dio:1"];
  });
  await pagina.keyboard.press("Escape");
  await attendi(1200);
  await finestra();
  await pagina.getByRole("button", { name: /Importa altri/ }).click();
  await pagina.locator(".modal label", { hasText: "Fedi" }).click();
  await pagina.getByRole("button", { name: "Importa", exact: true }).click();
  await pagina.locator(".modal").waitFor({ state: "detached", timeout: 30000 });
  await attendi(1500);
  const ancora = await dentro(() => app.vault.getMarkdownFiles().map((f) => f.path));
  assert.ok(ancora.includes("Divinità/Olu.md") && !ancora.includes("Luoghi/Vulcano vicino a Guado.md"));
  await finestra();

  // L'annullamento dell'importazione conserva le note modificate.
  await pagina.getByRole("button", { name: /Rimuovi l.importazione/ }).click();
  await pagina.getByRole("button", { name: "Rimuovi", exact: true }).click();
  await attendi(4000);
  const restano = await dentro(() => app.vault.getMarkdownFiles().map((f) => f.path));
  assert.ok(restano.includes("Luoghi/Guado.md") && restano.includes("Luoghi/Karrun.md"));
  assert.ok(!restano.includes("Fazioni/Regno di Karrath.md") && !restano.includes("Culture/Karrak.md"));
  assert.doesNotMatch(await leggi("Luoghi/Guado.md"), /azgaar:|fmg_/);
});

prova("un documento diventa un foglio, si stampa e si mostra senza dire di chi è la nota", async () => {
  const { qui, dentro, leggi, attendi, nota, pagina } = o;
  await dentro(async (n) => {
    app.openWithDefaultApp = () => {};
    const corpo = "Testo mio, riservato.\n\n## Per i giocatori\n\n### Avviso\n\nIl ponte è **chiuso**.\n";
    await n.note.crea("oggetto", "Avviso sul ponte", { genere: "documento", foglio: "bando", verita: "Falso" }, corpo);
  });
  await attendi(1500);
  await nota("Avviso sul ponte");
  await qui(".gdr-documento .foglio.bando h2", { hasText: "Avviso" }).waitFor();
  await qui(".gdr-documento select").selectOption("taglia");
  await qui(".gdr-documento .foglio.taglia").waitFor();
  assert.match(await leggi("Oggetti/Avviso sul ponte.md"), /foglio: "?taglia/);
  const nuova = pagina.context().waitForEvent("page");
  await qui(".gdr-documento button", { hasText: "Mostra ai giocatori" }).click();
  const schermo = await nuova;
  await schermo.locator(".gdr-davanti .foglio").waitFor();
  const vede = await schermo.locator(".gdr-scena").innerText();
  assert.match(vede, /Il ponte è chiuso/);
  assert.doesNotMatch(vede, /riservato|Falso|Avviso sul ponte/);
  await dentro((n) => n.platea.chiudi());
  await qui(".gdr-documento button", { hasText: "Stampa" }).click();
  await attendi(1500);
  const pagina2 = await dentro(() => app.vault.adapter.read("Documenti/Avviso sul ponte.html"));
  assert.match(pagina2, /Il ponte è <strong>chiuso/);
  assert.doesNotMatch(pagina2, /riservato|Falso/);
});

prova("le carte da stampare si raccolgono dalle schede, senza i campi riservati", async () => {
  const { qui, dentro, attendi, nota, pagina } = o;
  await dentro((n) =>
    n.note.crea("oggetto", "Chiave d'osso", {
      genere: "strumento",
      in_breve: "Apre una porta sola",
      verita: "È una trappola",
    }),
  );
  await attendi(1500);
  await nota("Chiave d'osso");
  await daMenu(qui(".gdr-fondo"), "Aggiungi alle carte");
  await attendi(600);
  await dentro(() => app.commands.executeCommandById("gdr-nucleo:carte"));
  await pagina.locator(".modal li", { hasText: "Chiave d'osso" }).waitFor();
  await pagina.locator(".modal button", { hasText: "Stampa" }).click();
  await attendi(1500);
  const h = await dentro(() => app.vault.adapter.read("Documenti/Carte da stampare.html"));
  assert.match(h, /Apre una porta sola/);
  assert.doesNotMatch(h, /trappola/);
});

prova("sulla mappa dei giocatori ci sono solo i luoghi pubblicati e la strada fatta", async () => {
  const { dentro, attendi, pagina } = o;
  await dentro(async (n) => {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200"><rect width="400" height="200" fill="teal"/></svg>';
    await app.vault.create("Terra di prova.svg", svg);
    await n.note.crea("luogo", "Terra di prova", { genere: "regione", mappa: "[[Terra di prova.svg]]" });
    for (const x of ["Approdo", "Vetta"]) await n.note.crea("luogo", x, { si_trova_in: ["[[Terra di prova]]"] });
  });
  await attendi(1500);
  const h = await dentro(async (n) => {
    const di = (x) => n.indice.tutte().find((y) => y.nome === x);
    await n.campagne.segna(di("Approdo"), "svelata", true);
    await new Promise((ok) => setTimeout(ok, 800));
    // I segnaposti sono creati da Atlas: il test verifica le posizioni fornite.
    n.carte.posti = async () =>
      new Map([
        [di("Approdo").file.path, { x: 0.2, y: 0.5 }],
        [di("Vetta").file.path, { x: 0.8, y: 0.3 }],
      ]);
    n.carte.viaggio = async () => [di("Approdo"), di("Vetta")];
    await n.platea.mostra(di("Terra di prova"), "mappa");
    const v = await n.platea.vetrina();
    n.platea.chiudi();
    delete n.carte.posti;
    delete n.carte.viaggio;
    return v.carta;
  });
  assert.match(h, /Approdo/);
  assert.doesNotMatch(h, /Vetta/);
  assert.match(h, /polyline points="20,50 80,30"/);
  await pagina.bringToFront();
});

prova("«Gioca» tiene regole e note fissate, aggiorna i PF del gruppo e si stampa", async () => {
  const { dentro, attendi, pagina, qui } = o;
  const prima = await dentro(async (n) => {
    app.openWithDefaultApp = () => {};
    n.schermo.prima = n.dati.gioco;
    n.dati.gioco = "dnd55";
    await n.config.carica();
    const f = await n.note.crea("personaggio", "Eroe allo schermo", { genere: "giocante" });
    await new Promise((ok) => setTimeout(ok, 1200));
    const eroe = n.indice.nota(f.path);
    await n.agganci.aMano(eroe, "pf_max", 30);
    await n.agganci.aMano(n.indice.nota(eroe.file.path), "pf", 20);
    await n.note.crea("personaggio", "Oste da fissare", { in_breve: "Sa tutto di tutti" });
    // Il collegamento precedente dello schermo del master apre la vista corrente.
    const s = await n.note.crea("sessione", "Serata con le regole", { numero: 995 });
    await new Promise((ok) => setTimeout(ok, 1200));
    await n.daFuori.master.fai("");
    if (app.workspace.getActiveFile()?.path !== s.path) await n.note.apri(s);
    return { eroe: eroe.nome, path: eroe.file.path };
  });
  await attendi(1500);
  const s = qui(".gdr-sessione");
  assert.equal(await s.locator('[role="tab"][aria-selected="true"]').innerText(), "Gioca");
  await s.getByRole("button", { name: "Fissa le regole più usate" }).click();
  await s.locator(".gdr-fissata", { hasText: "Copertura" }).first().waitFor();
  await s.getByLabel("Cerca una regola o una nota da fissare").fill("Oste da fiss");
  await s.locator(".gdr-risultati button", { hasText: "Oste da fissare" }).click();
  await s.locator(".gdr-fissata[open]", { hasText: "Sa tutto di tutti" }).waitFor();
  await apriSezione("Condizioni");
  await s.getByRole("button", { name: "Prono", exact: true }).click();
  await s.locator(".gdr-voce-testo", { hasText: "strisciare" }).waitFor();
  const pf = s.getByLabel(`PF di ${prima.eroe}`);
  await pf.fill("-7");
  await pf.press("Enter");
  await attendi(1200);
  // Una nota rinominata resta fissata.
  await dentro(() =>
    app.fileManager.renameFile(
      app.vault.getAbstractFileByPath("Personaggi/Oste da fissare.md"),
      "Personaggi/Oste fissato.md",
    ),
  );
  await s.locator(".gdr-fissata", { hasText: "Oste fissato" }).waitFor();
  await s.getByRole("button", { name: "Stampa" }).click();
  await attendi(1500);
  const { ora, h } = await dentro(
    async (n, path) => ({
      ora: n.qui.numeri(n.indice.nota(path)).pf,
      h: await app.vault.adapter.read("Documenti/Schermo del master.html"),
    }),
    prima.path,
  );
  assert.equal(ora, 13);
  assert.match(h, /Copertura[^]*Condizioni[^]*Accecato[^]*Oste fissato[^]*Creative/);
  // Con un altro gioco le regole di D&D sono nascoste e le note fissate restano.
  await dentro(async (n) => {
    n.dati.gioco = "cairn";
    await n.config.carica();
    n.avvisa();
  });
  await s.locator("th", { hasText: "Armatura" }).waitFor();
  assert.equal(await s.locator(".gdr-fissata").count(), 1);
  await dentro(async (n) => {
    await app.vault.delete(n.note.file("Sessioni/Serata con le regole.md"));
    n.dati.gioco = n.schermo.prima;
    await n.config.carica();
  });
});

prova("al gruppo si mandano fogli, riassunto e scheda, e quello che scrivono loro resta a parte", async () => {
  const { dentro, attendi, pagina, qui, nota } = o;
  await dentro(async (n) => {
    app.openWithDefaultApp = () => {};
    await n.note.crea("personaggio", "Capitana Ondina", { in_breve: "Comanda il molo", verita: "Segreto di Ondina" });
    await n.note.crea("oggetto", "Lettera da mandare", {
      genere: "documento",
      foglio: "lettera",
      contenuto: "Vieni solo.",
    });
    await n.note.crea("personaggio", "Nives del foglio", {
      genere: "giocante",
      in_breve: "Cerca la sorella",
      verita: "Non lo sa nessuno",
      possiede: ["[[Lettera da mandare]]"],
    });
    await n.note.crea("sessione", "Sessione da raccontare", { numero: 990 });
  });
  await attendi(1500);
  await nota("Lettera da mandare");
  await qui(".gdr-documento button", { hasText: "Copia come immagine" }).click();
  await pagina.locator(".notice", { hasText: "Lettera da mandare.png" }).waitFor();
  const peso = await dentro(async () => (await app.vault.adapter.stat("Documenti/Lettera da mandare.png")).size);
  assert.ok(peso > 20000, `un foglio disegnato davvero, non ${peso} byte`);

  await nota("Nives del foglio");
  await daMenu(qui(".gdr-fondo"), "Stampa la scheda");
  await attendi(1500);
  const h = await dentro(() => app.vault.adapter.read("Documenti/Nives del foglio, scheda.html"));
  assert.match(h, /Cerca la sorella[^]*Lettera da mandare/);
  assert.doesNotMatch(h, /Non lo sa nessuno/);

  await nota("Sessione da raccontare");
  await qui("[role=tab]", { hasText: "Chiudi" }).click();
  await apriSezione("Appunti dei giocatori");
  await qui("textarea[aria-label^='Appunti dei giocatori']").fill(
    "[27/12/26, 21:04] Marta: Ondina ci ha mentito\n[27/12/26, 21:05] Leo: compriamo una corda",
  );
  await qui("button", { hasText: "Aggiungi agli appunti dei giocatori" }).click();
  await attendi(1500);
  const legato = await dentro((n) =>
    app.vault.read(n.indice.tutte().find((x) => x.nome === "Sessione da raccontare").file),
  );
  assert.match(legato, /Marta: \[\[Capitana Ondina\|Ondina\]\] ci ha mentito/);
  assert.doesNotMatch(legato, /21:04/);
  await qui(".gdr-nota", { hasText: "corda" }).getByRole("button", { name: "Aggiungi al riassunto" }).click();
  await qui(".gdr-riassunto", { hasText: "corda" }).waitFor();
  assert.doesNotMatch(await qui(".gdr-riassunto").innerText(), /mentito/);
  await nota("Capitana Ondina");
  await qui(".gdr-ricordi li", { hasText: "Dai giocatori: Marta" }).waitFor();
});

prova("una regione si esplora a esagoni, e i giocatori vedono solo dove sono stati", async () => {
  const { dentro, attendi, pagina, qui, nota } = o;
  await dentro(async (n) => {
    await n.note.crea("luogo", "Landa Grigia", { genere: "regione", terreno: "foresta" });
    await n.note.crea("personaggio", "Esploratrice", { genere: "giocante", si_trova_in: ["[[Landa Grigia]]"] });
  });
  await attendi(1500);
  await nota("Landa Grigia");
  await qui("button", { hasText: "Mappa a esagoni" }).click();
  await pagina.locator(".modal label", { hasText: "Terreno a caso" }).locator("input").check();
  await pagina.locator(".modal button", { hasText: "Crea la mappa" }).click();
  const e = qui(".gdr-esagoni");
  await e.locator("[data-id='0505']").click();
  await e.getByRole("button", { name: "Il gruppo parte da qui" }).click();
  await e.getByText("Il gruppo è qui").waitFor();
  await e.locator("[data-id='0704']").click();
  await e.locator("textarea").fill("Un ponte spezzato");
  await e.locator("textarea").blur();
  await attendi(1200);
  await e.getByRole("button", { name: "Aggiungi un luogo" }).click();
  await pagina.locator(".prompt-input").fill("Rocca segreta");
  await pagina.keyboard.press("Enter");
  await e.locator(".gdr-link, a", { hasText: "Rocca segreta" }).first().waitFor();
  await e.getByRole("button", { name: "Sposta qui il gruppo" }).click();
  await e.getByText("Il gruppo è qui").waitFor();
  await attendi(1200);
  const { g, dove, frase, loro } = await dentro(async (n) => {
    const trova = (x) => n.indice.tutte().find((y) => y.nome === x),
      landa = trova("Landa Grigia"),
      g = await n.esagoni.leggi(landa);
    return {
      g: { qui: g.qui, visti: g.visti.size, ore: g.ore, pieni: g.terreno.size },
      dove: JSON.stringify(trova("Esploratrice").fm.si_trova_in),
      frase: trova("Rocca segreta").fm.in_breve,
      loro: await n.esagoni.perIGiocatori(landa),
    };
  });
  assert.deepEqual([g.qui, g.visti, g.pieni], ["0704", 3, 120]);
  assert.ok(g.ore > 0);
  assert.match(dove, /Rocca segreta/);
  assert.equal(frase, "Un ponte spezzato");
  // La rocca non è pubblicata: il nome è omesso.
  assert.doesNotMatch(loro, /Rocca|ponte/);
  assert.match(loro, /<svg class="esagoni"/);
  // La scena di Atlas contiene l'intero terreno: è esclusa dallo schermo dei giocatori e dal sito.
  const intera = await dentro(async (n) => {
    const f = n.indice.tutte().find((y) => y.nome === "Landa Grigia").file;
    await app.vault.create("landa.png", "");
    await app.fileManager.processFrontMatter(f, (fm) =>
      Object.assign(fm, { genere: "regione", mappa: "[[landa.png]]" }),
    );
    await new Promise((ok) => setTimeout(ok, 900));
    const ora = () =>
      n.platea.puo(
        n.indice.tutte().find((y) => y.nome === "Landa Grigia"),
        "mappa",
      );
    const sua = ora();
    await app.fileManager.processFrontMatter(f, (fm) => void (fm.esagoni = "[[landa.png]]"));
    await new Promise((ok) => setTimeout(ok, 900));
    const nostra = ora();
    await app.fileManager.processFrontMatter(f, (fm) => void delete fm.mappa);
    return [sua, nostra];
  });
  assert.deepEqual(intera, [true, false]);
  await attendi(800);
  // Il disegno funziona anche con un singolo tocco.
  await e.getByRole("button", { name: "Terreno" }).click();
  await e.getByRole("button", { name: "deserto" }).click();
  await e.locator("[data-id='0202']").click();
  await attendi(1200);
  const lettera = () =>
    dentro(async (n) =>
      (await n.esagoni.leggi(n.indice.tutte().find((y) => y.nome === "Landa Grigia"))).terreno.get("0202"),
    );
  assert.equal(await lettera(), "d");
  // Il controllo della rocca colora gli esagoni vicini solo negli anni corrispondenti.
  await dentro(async (n) => {
    await n.note.crea("fazione", "Casa Corvina", { controlla: ["[[Rocca segreta|dal 700 al 750]]"] });
    await n.note.crea("fazione", "Lega dei Guadi", { controlla: ["[[Rocca segreta|dal 750]]"] });
  });
  await e.getByRole("button", { name: "Politica" }).click();
  const anno = e.getByLabel("Data da mostrare");
  await anno.fill("720");
  const tiene = e.locator(".gdr-poteri li", { hasText: "1 luogo" });
  await tiene.filter({ hasText: "Casa Corvina" }).waitFor();
  assert.equal(await tiene.count(), 1);
  await anno.fill("800");
  await tiene.filter({ hasText: "Lega dei Guadi" }).waitFor();
  assert.equal(await tiene.count(), 1);
  assert.ok((await e.locator("[data-id] polygon[fill-opacity='.38']").count()) > 6);
  await e.locator("[data-id='0704']").click();
  await e.locator(".gdr-esagono", { hasText: "Territorio: Lega dei Guadi" }).waitFor();
  await e.getByLabel("Estensione dei territori").selectOption("0");
  await attendi(300);
  assert.equal(await e.locator("[data-id] polygon[fill-opacity='.38']").count(), 1);
  await anno.fill("600");
  await attendi(300);
  assert.equal(await tiene.count(), 0);
  await e.getByRole("button", { name: "Terreno" }).click();
  // Una strada è tracciata con il trascinamento e rimossa con la gomma.
  const linee = () =>
    dentro(async (n) => {
      const g = await n.esagoni.leggi(n.indice.tutte().find((y) => y.nome === "Landa Grigia"));
      return { vie: g.vie, fiumi: g.fiumi.length, piene: [...g.caselle.values()].filter((x) => x.testo).length };
    });
  await e.getByRole("button", { name: "Strada", exact: true }).click();
  const passa = async (...ids) => {
    for (const [k, i] of ids.entries()) {
      const b = await e.locator(`[data-id='${i}'] polygon`).first().boundingBox();
      await pagina.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 });
      if (!k) await pagina.mouse.down();
    }
    await pagina.mouse.up();
    await attendi(1200);
  };
  await e.locator("[data-id='0405']").first().scrollIntoViewIfNeeded();
  await passa("0404", "0405", "0406");
  assert.deepEqual((await linee()).vie, [["0404", "0405", "0406"]]);
  await e.getByRole("button", { name: "Cancella linee" }).click();
  await passa("0405");
  assert.deepEqual((await linee()).vie, []);
  await e.getByRole("button", { name: "Terreno" }).click();
  const prima = (await linee()).piene;
  await daMenu(e, "Popola la regione");
  await pagina.locator(".modal").getByRole("button", { name: "Popola", exact: true }).click();
  await attendi(1500);
  assert.ok((await linee()).piene > prima + 20);
});

prova("un personaggio nasce coi tre metodi e il carattere, e il gruppo si riempie in una griglia", async () => {
  const { dentro, attendi, pagina, qui, nota } = o;
  await dentro(async (n) => {
    app.openWithDefaultApp = () => {};
    n.schermo.prima = n.dati.gioco;
    n.dati.gioco = "dnd55";
    await n.config.carica();
    app.commands.executeCommandById("gdr-nucleo:personaggio");
  });
  const m = pagina.locator(".modal");
  await m.getByLabel("Nome", { exact: true }).fill("Nerina dei Pozzi");
  // Il livello proposto è quello del gruppo.
  await m.getByLabel("Livello").fill("1");
  await m.getByLabel("Classe").fill("Guerriero");
  await m.getByLabel("Specie").fill("Nano");
  await m.getByLabel("Background").fill("Soldato");
  await m.getByRole("tab", { name: "Caratteristiche" }).click();
  await m.getByRole("radio", { name: /Tiro/ }).click();
  assert.equal(await m.locator(".gdr-tirato").count(), 6);
  await m.getByRole("radio", { name: /punti/ }).click();
  await m.getByText("Punti rimasti: 27 su 27").waitFor();
  await m.getByRole("button", { name: "Proponi una distribuzione" }).click();
  await m.getByText("Punti rimasti: 0 su 27").waitFor();
  // Un punto in eccesso impedisce il salvataggio.
  await m.getByLabel("Carisma", { exact: false }).first().selectOption("15");
  assert.equal(await m.getByRole("button", { name: "Crea il personaggio" }).isDisabled(), true);
  await m.getByRole("radio", { name: /Serie/ }).click();
  await m.getByLabel("Caratteristica con +2").selectOption("forza");
  await m.getByLabel("Caratteristica con +1").selectOption("costituzione");
  await m.getByLabel("Percezione", { exact: true }).check();
  await m.getByRole("tab", { name: "Carattere" }).click();
  await m.getByRole("button", { name: "Tira tutto" }).click();
  await attendi(500);
  await m.getByRole("button", { name: "Crea il personaggio" }).click();
  await attendi(2500);
  const leggi = (nome) =>
    dentro((n, chi) => {
      const x = n.indice.tutte().find((y) => y.nome === chi),
        g = n.qui.numeri(x);
      return { fm: x.fm, g: { forza: g.forza, ca: g.ca, pf: g.pf_max, percezione: g.abilita?.Percezione } };
    }, nome);
  const nerina = await leggi("Nerina dei Pozzi");
  assert.deepEqual(nerina.g, { forza: 17, ca: 12, pf: 13, percezione: 2 });
  for (const k of ["crede", "teme", "contraddizione", "tiene"]) assert.ok(nerina.fm[k], k);
  assert.match(nerina.fm.fonte, /SRD/);

  await dentro((n) => n.note.crea("personaggio", "Tobia senza numeri", { genere: "giocante" }));
  await attendi(1200);
  await dentro(() => app.commands.executeCommandById("gdr-nucleo:home"));
  await daMenu(qui(".gdr-sezione", { hasText: "Il gruppo" }), "Numeri del gruppo");
  await m.getByLabel("PF massimi di Tobia senza numeri").fill("22");
  await m.getByLabel("CA di Tobia senza numeri").fill("16");
  await m.getByLabel("Percezione di Tobia senza numeri").fill("+4");
  await m.getByRole("button", { name: "Salva" }).click();
  await attendi(2000);
  assert.deepEqual((await leggi("Tobia senza numeri")).g, { forza: undefined, ca: 16, pf: 22, percezione: 4 });
  // I personaggi non modificati restano invariati.
  assert.deepEqual((await leggi("Nerina dei Pozzi")).g, nerina.g);

  // La tabella dell'utente sostituisce i suggerimenti predefiniti.
  await dentro(async (n) => {
    const f = await n.note.crea("tabella", "Paure");
    await app.vault.process(f, (t) => t.replace(/```gdr-tabella\n/, "```gdr-tabella\nil mare che non torna\n"));
    await n.note.crea("personaggio", "Oste di prova", { genere: "comparsa" });
  });
  await attendi(1500);
  assert.equal(await dentro((n) => n.carattere.tira("teme")), "Il mare che non torna");
  await nota("Nerina dei Pozzi");
  await daMenu(qui(".gdr-fondo"), "Stampa la scheda");
  await m.getByRole("button", { name: "Escludili" }).click();
  await attendi(1500);
  const h = await dentro(() => app.vault.adapter.read("Documenti/Nerina dei Pozzi, scheda.html"));
  assert.match(h, /Credenza[^]*Creative/);
  assert.ok(!h.includes(nerina.fm.teme), "la paura resta al master");
  await dentro(async (n) => {
    n.dati.gioco = n.schermo.prima;
    await n.config.carica();
  });
});

prova(
  "una classe e un mostro miei entrano nel catalogo, si usano come gli altri e si danno a un altro master",
  async () => {
    const { dentro, attendi, pagina } = o;
    await dentro(async (n) => {
      n.schermo.prima = n.dati.gioco;
      n.dati.gioco = "dnd55";
      await n.config.carica();
      app.commands.executeCommandById("gdr-nucleo:contenuto");
    });
    const m = pagina.locator(".modal");
    // Classe incollata da testo: i dati compilano i relativi campi.
    await m.getByLabel("Che cos'è").selectOption("classe");
    await m.getByLabel("Nome", { exact: true }).fill("Guardiano del faro");
    await m
      .getByLabel("Testo")
      .fill(
        "Caratteristica primaria: Saggezza\nDado Vita: D10\nTiri salvezza: Forza e Saggezza\nAbilità: Scegline 2: Percezione, Natura, Storia\n\n**1º livello: Lanterna.** Fa luce nel buio.",
      );
    await m.getByRole("button", { name: "Riconosci i dati nel testo" }).click();
    assert.equal(await m.getByLabel("Dado vita").inputValue(), "1d10");
    await m.getByRole("button", { name: "Aggiungi al catalogo" }).click();
    await attendi(1500);
    // Mostro tratto da un manuale: i valori sono riconosciuti e la voce è esclusa dall'esportazione.
    await dentro(() => app.commands.executeCommandById("gdr-nucleo:contenuto"));
    await m.getByLabel("Che cos'è").selectOption("mostro");
    await m.getByLabel("Nome", { exact: true }).fill("Granchio lanterna");
    await m
      .getByLabel("Testo")
      .fill(
        "Mostruosità Grande, senza allineamento\nClasse Armatura 15\nPunti Ferita 45 (6d10 + 12)\nVelocità 9 m\nFOR DES COS INT SAG CAR\n16 (+3) 10 (+0) 14 (+2) 3 (-4) 12 (+1) 6 (-2)\nSfida 3 (700 PE)\nAzioni\nChela. Attacco con arma da mischia: +5 per colpire, portata 1,5 m. Colpito: 10 (2d6 + 3) danni contundenti.",
      );
    await m.getByText("Letti: CA 15, PF 45, GS 3, caratteristiche, azioni (1).").waitFor();
    await m.getByLabel("Da un manuale posseduto").check();
    await m.getByLabel("Titolo e pagina del manuale").fill("Bestiario di prova, p. 12");
    await m.getByRole("button", { name: "Aggiungi al catalogo" }).click();
    await attendi(1500);
    const mostro = await dentro(async (n) => {
      const v = n.contenuti.voci().find((x) => x.nome === "Granchio lanterna"),
        f = await n.contenuti.crea(v);
      await new Promise((s) => setTimeout(s, 1200));
      return { riga: v.riga, fm: app.metadataCache.getFileCache(f).frontmatter };
    });
    assert.equal(mostro.riga, "mostruosità, grande, GS 3");
    assert.deepEqual([mostro.fm.ca, mostro.fm.pf_max, mostro.fm.genere], [15, 45, "mostruosità"]);
    assert.equal(mostro.fm.fonte, "Bestiario di prova, p. 12");
    // La classe personalizzata è selezionabile e ne è usato il dado vita.
    await dentro(() => app.commands.executeCommandById("gdr-nucleo:personaggio"));
    await m.getByLabel("Nome", { exact: true }).fill("Livia del molo");
    // Il livello proposto è quello del gruppo.
    await m.getByLabel("Livello").fill("1");
    await m.getByLabel("Classe").fill("Guardiano del faro");
    await m.getByRole("tab", { name: "Caratteristiche" }).click();
    await m.getByRole("radio", { name: /Serie/ }).click();
    await m.getByLabel("Natura", { exact: true }).check();
    await m.getByRole("button", { name: "Crea il personaggio" }).click();
    await attendi(2500);
    const livia = await dentro((n) => {
      const x = n.indice.tutte().find((y) => y.nome === "Livia del molo");
      return { ...n.qui.numeri(x), fonte: x.fm.fonte };
    });
    assert.deepEqual([livia.saggezza, livia.pf_max, livia.fonte], [15, 12, undefined]);
    await dentro((n) => n.contenuti.esportaPropri());
    const json = await dentro(async () => {
      const f = (await app.vault.adapter.list("Documenti")).files.find((x) => /Contenuti di .*\.json$/.test(x));
      return app.vault.adapter.read(f);
    });
    assert.match(json, /Guardiano del faro/);
    assert.doesNotMatch(json, /Granchio|Bestiario/);
    // L'eliminazione della nota rimuove la voce.
    await dentro(() => app.vault.delete(app.vault.getAbstractFileByPath("Catalogo/Guardiano del faro.md")));
    await attendi(1200);
    assert.equal(await dentro((n) => n.contenuti.voci().some((x) => x.nome === "Guardiano del faro")), false);
    await dentro(async (n) => {
      n.dati.gioco = n.schermo.prima;
      await n.config.carica();
    });
  },
);

prova("lo schema delle scene dice dove il gruppo può fermarsi, e un indizio apre la strada", async () => {
  const { dentro, attendi, pagina, qui, nota } = o;
  await dentro(async (n) => {
    for (const x of ["Molo di prova", "Grotta di prova", "Cripta di prova"]) await n.note.crea("luogo", x);
    await n.note.crea("avventura", "La marea di prova", {
      scene: [
        "Una cassa sul [[Molo di prova]]",
        "Il covo nella [[Grotta di prova]]",
        "Il rito nella [[Cripta di prova]]",
      ],
    });
  });
  await attendi(1500);
  await nota("La marea di prova");
  await qui("[role=tab]", { hasText: "Schema" }).click();
  await qui("p", { hasText: "2 scene sono irraggiungibili" }).waitFor();
  // Nuovo indizio: destinazione dalla scena selezionata, posizione a scelta.
  await qui("button.gdr-scena", { hasText: "Il covo nella" }).click();
  await qui("button", { hasText: "Indizio che conduce qui" }).click();
  await pagina.locator(".prompt-input").fill("Sabbia nera nella cassa");
  await pagina.locator(".suggestion-item", { hasText: "Sabbia nera" }).click();
  await pagina.locator(".suggestion-item", { hasText: "Una cassa sul" }).click();
  await qui("p", { hasText: "Una scena è irraggiungibile" }).waitFor();
  await qui("li", { hasText: "si trova in «Una cassa sul Molo di prova»" }).waitFor();
  const fm = await dentro(() => app.metadataCache.getCache("Indizi/Sabbia nera nella cassa.md").frontmatter);
  assert.match(String(fm.porta_a), /Grotta di prova/);
  assert.match(String(fm.si_trova_in), /Molo di prova/);
  // L'altra scena avviene in ogni caso, come annotato nel testo.
  await qui("button.gdr-scena", { hasText: "Il rito nella" }).click();
  await qui("label", { hasText: "Succede comunque" }).locator("input").check();
  await qui("p", { hasText: "Tutte le scene sono raggiungibili" }).waitFor();
  assert.deepEqual(await dentro(() => app.metadataCache.getCache("Avventure/La marea di prova.md").frontmatter.scene), [
    "Una cassa sul [[Molo di prova]]",
    "Il covo nella [[Grotta di prova]]",
    "Il rito nella [[Cripta di prova]] (succede comunque)",
  ]);
  assert.equal(
    await dentro((n) => n.avventure.isolate(n.indice.tutte().find((x) => x.nome === "La marea di prova"))),
    0,
  );
});

prova("un'avventura parte con le sue note, senza quelle di un manuale, e arriva in un altro mondo", async () => {
  const { dentro, attendi, pagina, qui, nota } = o;
  await dentro(async (n) => {
    const c = (t, x, f) => n.note.crea(t, x, f);
    await c("luogo", "Cava di prova", { genere: "natura" });
    await c("creatura", "Verme di prova", { fonte: "Bestiario di prova, p. 9", si_trova_in: ["[[Cava di prova]]"] });
    await c("personaggio", "Mina di prova", { genere: "comparsa" });
    await c("avventura", "Sotto la cava", {
      stato: "in corso",
      in_breve: "Il [[Verme di prova]] si sveglia",
      contro: ["[[Verme di prova]]", "[[Mina di prova]]"],
      scene: ["[x] L'ingresso della [[Cava di prova]]", "Il pozzo"],
    });
  });
  await attendi(1800);
  await nota("Sotto la cava");
  await daMenu(qui(".gdr-meccanica"), "Condividi con un master");
  const m = pagina.locator(".modal");
  await m.getByText("Esclusi, perché tratti da un manuale: Verme di prova").waitFor();
  await m.getByRole("button", { name: "Crea il file con 3 note" }).click();
  await attendi(1500);
  const json = await dentro(() => app.vault.adapter.read("Documenti/Sotto la cava, avventura.json"));
  assert.doesNotMatch(json, /Bestiario/);
  // Importazione nello stesso mondo: i nomi esistono e viene creata una copia.
  await dentro((n, j) => n.pacchi.apri(j, "prova.json"), json);
  await m.getByText("Nomi già presenti").waitFor();
  await m.getByRole("button", { name: "Aggiungi al mondo" }).click();
  await attendi(2500);
  const fm = await dentro(() => app.metadataCache.getFileCache(app.workspace.getActiveFile()).frontmatter);
  assert.equal(await dentro(() => app.workspace.getActiveFile().basename), "Sotto la cava (Sotto la cava)");
  assert.equal(fm.stato, "in preparazione");
  assert.equal(fm.in_breve, "Il Verme di prova si sveglia");
  assert.deepEqual(fm.contro, ["[[Mina di prova (Sotto la cava)]]"]);
  assert.deepEqual(fm.scene, ["L'ingresso della [[Cava di prova (Sotto la cava)]]", "Il pozzo"]);
});

prova("una scena scritta coi nomi crea le sue note, e conta come giocata solo quando si gioca", async () => {
  const { dentro, attendi, pagina, qui, nota, leggi } = o;
  await dentro(async (n) => {
    for (const x of n.avventure.inCorso()) await n.note.cambiaFm(x.file, (fm) => void (fm.stato = "conclusa"));
    await n.note.crea("avventura", "Il conto di prova", {
      stato: "in corso",
      scene: ["La casa di [[Fumonero di prova]]", "Il banco dell'[[Esattore di prova]] (succede comunque)"],
    });
  });
  await attendi(1500);
  await nota("Il conto di prova");
  await qui("[role=tab]", { hasText: "Schema" }).click();
  for (const [scena, nome, tipo] of [
    ["La casa di", "Fumonero di prova", "Luogo"],
    ["Il banco", "Esattore di prova", "Personaggio"],
  ]) {
    await qui("button.gdr-scena", { hasText: scena }).click();
    await qui("button", { hasText: `Crea la nota «${nome}»` }).click();
    await pagina.locator(".prompt-input").fill(tipo);
    await pagina.locator(".suggestion-item", { hasText: tipo }).first().click();
    await attendi(1200);
  }
  assert.ok(await leggi("Luoghi/Fumonero di prova.md"));
  assert.ok(await leggi("Personaggi/Esattore di prova.md"));

  await dentro((n) => n.sessioni.nuova());
  await attendi(2000);
  await qui(".gdr-proposta", { hasText: "La casa di" }).getByRole("button").click();
  await attendi(1200);
  const scene = () => dentro(() => app.metadataCache.getCache("Avventure/Il conto di prova.md").frontmatter.scene[0]);
  assert.equal(await scene(), "La casa di [[Fumonero di prova]]");
  assert.equal(await qui(".gdr-proposta", { hasText: "La casa di" }).count(), 0, "in scaletta non si ripropone");
  await qui("[role=tab]", { hasText: "Gioca" }).click();
  await qui(".gdr-voce", { hasText: "La casa di" }).locator("input").check();
  await attendi(1200);
  assert.equal(await scene(), "[x] La casa di [[Fumonero di prova]]");
  // Il riassunto omette l'avventura di origine.
  await qui("[role=tab]", { hasText: "Chiudi" }).click();
  const riassunto = qui(".gdr-sezione", { hasText: "Riassunto per i giocatori" }).first();
  // Obsidian completa il rendering del testo in modo asincrono.
  await riassunto.getByText("La casa di").first().waitFor();
  const testo = await riassunto.innerText();
  assert.doesNotMatch(testo, /Il conto di prova/);
});

prova("i dettagli di una scena si scrivono nell'avventura, si leggono giocando e diventano uno scontro", async () => {
  const { dentro, attendi, pagina, qui, nota, leggi } = o;
  await dentro(async (n) => {
    n.schermo.prima = n.dati.gioco;
    n.dati.gioco = "dnd55";
    await n.config.carica();
    for (const x of n.avventure.inCorso()) await n.note.cambiaFm(x.file, (fm) => void (fm.stato = "conclusa"));
    await n.note.crea("luogo", "Pozzo di prova");
    await n.note.crea("avventura", "La forgia di prova", {
      stato: "in corso",
      scene: ["La miniera di [[Pozzo di prova]]", "La forgia"],
    });
  });
  await attendi(1500);
  await nota("La forgia di prova");
  await qui("[role=tab]", { hasText: "Schema" }).click();
  await qui("button.gdr-scena", { hasText: "La miniera" }).click();
  const metti = async (campo, testo) => {
    const c = qui(".gdr-schema-dettaglio").getByRole("textbox", { name: new RegExp(campo) });
    await c.fill(testo);
    await c.blur();
    await attendi(1200);
  };
  // Il testo è conservato anche uscendo prima dell'aggiornamento della pagina.
  await qui(".gdr-schema-dettaglio")
    .getByRole("textbox", { name: /testo da leggere/ })
    .evaluate((el) => {
      el.focus();
      Object.getOwnPropertyDescriptor(el.constructor.prototype, "value").set.call(el, "Il pozzo respira.");
      el.dispatchEvent(new InputEvent("input", { bubbles: true }));
      el.blur();
    });
  await attendi(1200);
  await metti("note per il master", "La forgia è spenta da un'ora.");
  await metti("avversari", "scheletri x3, goblin");
  await metti("tesoro", "40 mo, un anello di prova");
  assert.match(
    await leggi("Avventure/La forgia di prova.md"),
    /```gdr-scene\nscene:\n {2}- scena: La miniera di \[\[Pozzo di prova\]\]/,
  );

  // La ridenominazione della scena conserva i dettagli.
  await dentro(async (n) => {
    const a = n.indice.tutte().find((x) => x.nome === "La forgia di prova"),
      s = n.avventure.scene(a)[0];
    await n.avventure.cambiaScena(s, () => "La miniera allagata di [[Pozzo di prova]]");
  });
  await attendi(1200);
  assert.match(await leggi("Avventure/La forgia di prova.md"), /- scena: La miniera allagata di/);

  await dentro((n) => n.sessioni.nuova());
  await attendi(2000);
  await qui(".gdr-proposta", { hasText: "La miniera allagata" }).getByRole("button").click();
  await attendi(1200);
  await qui("[role=tab]", { hasText: "Gioca" }).click();
  await qui(".gdr-scena-in-gioco blockquote", { hasText: "Il pozzo respira." }).waitFor();
  const sessione = await dentro((n) => n.indice.ultimaSessione().file.path);
  await qui("button", { hasText: "Prepara lo scontro" }).click();
  await qui(".gdr-scontro", { hasText: "4 partecipanti" }).first().waitFor();
  const scontro = await dentro(() => app.workspace.getActiveFile().path);
  assert.match(await leggi(scontro), /Scheletro[^]*quanti: "3"[^]*goblin/i);
  assert.match(await leggi(sessione), /in_gioco:[^]*La miniera allagata/);

  // Dopo la scena resta il tesoro da assegnare.
  await dentro((_, f) => app.workspace.openLinkText(f, "", false), sessione);
  await attendi(1500);
  await qui("[role=tab]", { hasText: "Gioca" }).click();
  await qui(".gdr-voce", { hasText: "La miniera allagata" }).locator("input").check();
  await attendi(1500);
  assert.equal(await qui(".gdr-scena-in-gioco blockquote").count(), 0);
  assert.match(await qui(".gdr-scena-in-gioco").first().innerText(), /anello di prova/i);
  await dentro(async (n) => {
    n.dati.gioco = n.schermo.prima;
    await n.config.carica();
  });
});

prova("un mago sale di livello, sceglie gli incantesimi e spende gli slot", async () => {
  const { dentro, attendi, pagina, qui, nota } = o;
  const m = pagina.locator(".modal");
  await dentro(async (n) => {
    n.schermo.prima = n.dati.gioco;
    n.dati.gioco = "dnd55";
    await n.config.carica();
    app.commands.executeCommandById("gdr-nucleo:personaggio");
  });
  // Nuovo personaggio di 5º livello: sottoclasse, aumento, armatura.
  await m.getByLabel("Nome", { exact: true }).fill("Ysolde di prova");
  await m.getByLabel("Classe").fill("Mago");
  await m.getByLabel("Livello").fill("5");
  await m.getByLabel("Sottoclasse").selectOption("Invocatore");
  await m.getByRole("tab", { name: "Caratteristiche" }).click();
  await m.getByRole("radio", { name: /Serie/ }).click();
  await m.getByLabel("4º livello: caratteristica").selectOption("intelligenza");
  await m.getByRole("button", { name: "Crea il personaggio" }).click();
  await attendi(2500);
  const numeri = () =>
    dentro((n) => {
      const g = n.qui.numeri(n.indice.tutte().find((x) => x.nome === "Ysolde di prova"));
      return JSON.parse(JSON.stringify(g));
    });
  const prima = await numeri();
  assert.deepEqual([prima.intelligenza, prima.sottoclasse, prima.slot], [17, "Invocatore", { 1: 4, 2: 3, 3: 2 }]);

  await nota("Ysolde di prova");
  await qui("[role=tab]", { hasText: "Statistiche" }).click();
  await qui("button", { hasText: "Scegli incantesimi" }).click();
  await m.getByRole("checkbox", { name: /^Palla di fuoco/i }).check();
  await m.getByRole("checkbox", { name: /^Luce/i }).check();
  await m.getByText("Preparati 1 di 9").waitFor();
  await m.getByRole("button", { name: "Salva" }).click();
  await attendi(1200);
  await qui(".gdr-slot").getByRole("button", { name: "Usa uno slot di 3º livello" }).first().click();
  await attendi(900);
  const poi = await numeri();
  assert.deepEqual([poi.preparati, poi.slot_usati], [["Luce", "Palla di fuoco"], { 3: 1 }]);
  await qui("button", { hasText: "Riposo: recupera gli slot" }).click();
  await attendi(900);
  assert.equal((await numeri()).slot_usati, undefined);

  await qui("button", { hasText: "Sali al 6º livello" }).click();
  await m.getByRole("button", { name: "Media" }).click();
  await m.getByRole("button", { name: "Conferma il 6º livello" }).click();
  await attendi(1500);
  const dopo = await numeri();
  assert.deepEqual([dopo.livello, dopo.slot[3], dopo.pf_max - prima.pf_max > 0], [6, 3, true]);
  // L'armatura modifica la CA, ripristinata alla rimozione.
  const veste = qui(".gdr-indossa select");
  await veste.selectOption("Armatura di Cuoio");
  await attendi(900);
  assert.equal((await numeri()).ca, dopo.ca + 1);
  await veste.selectOption("");
  await attendi(900);
  assert.equal((await numeri()).ca, dopo.ca);
  await dentro(async (n) => {
    n.dati.gioco = n.schermo.prima;
    await n.config.carica();
  });
});

prova("una missione ne apre un'altra secondo com'è andata", async () => {
  const { dentro, attendi, pagina, qui, nota, leggi } = o;
  await dentro(async (n) => {
    await n.note.crea("avventura", "La diga di prova", { stato: "in corso" });
    const f = await n.note.crea("missione", "Aprire le chiuse", {
      status: "active",
      avventura: ["[[La diga di prova]]"],
    });
    return f.path;
  });
  await attendi(1500);
  await nota("La diga di prova");
  await qui("[role=tab]", { hasText: "Schema" }).click();
  await qui("button.gdr-missione", { hasText: "Aprire le chiuse" }).click();
  for (const [bottone, nome] of [
    ["Se riesce", "Il lago vuoto"],
    ["Se fallisce", "La piena di prova"],
  ]) {
    await qui("button", { hasText: bottone }).click();
    await pagina.locator(".prompt-input").fill(nome);
    await pagina.locator(".suggestion-item", { hasText: nome }).first().click();
    await qui("button.gdr-missione", { hasText: nome }).waitFor();
  }
  await qui(".gdr-ramo").nth(1).waitFor({ state: "attached" });
  assert.equal(await qui(".gdr-ramo").count(), 2);
  assert.match(await qui("button.gdr-missione", { hasText: "La piena di prova" }).innerText(), /in attesa/);
  const scritta = await leggi("Missioni/Aprire le chiuse.md");
  assert.match(scritta, /riesce:\n {2}- "\[\[Il lago vuoto\]\]"/);
  assert.match(scritta, /fallisce:\n {2}- "\[\[La piena di prova\]\]"/);
  // La nuova missione appartiene alla stessa avventura.
  assert.match(await leggi("Missioni/Il lago vuoto.md"), /La diga di prova/);

  // Le missioni successive sono proposte solo dopo l'esito, limitatamente alla diramazione corrispondente.
  const proposte = () =>
    dentro((n) =>
      n.sessioni
        .proposte(n.indice.ultimaSessione() ?? n.indice.tutte()[0], [])
        .map((x) => `${x.nota.nome}: ${x.perche}`),
    );
  assert.ok(!(await proposte()).some((x) => /Il lago vuoto|La piena/.test(x)));
  await dentro((n) =>
    n.note.cambiaFm(
      n.indice.tutte().find((x) => x.nome === "Aprire le chiuse").file,
      (fm) => void (fm.status = "failed"),
    ),
  );
  await attendi(1500);
  const dopo = await proposte();
  assert.ok(
    dopo.some((x) => /La piena di prova: si apre perché «Aprire le chiuse» è fallita/.test(x)),
    dopo.join("\n"),
  );
  assert.ok(!dopo.some((x) => /Il lago vuoto/.test(x)));
  await qui("button.gdr-missione", { hasText: "Il lago vuoto" }).getByText("non più raggiungibile").waitFor();
  // La diramazione esclusa non impedisce la conclusione dell'avventura.
  await dentro((n) =>
    n.note.cambiaFm(
      n.indice.tutte().find((x) => x.nome === "La piena di prova").file,
      (fm) => void (fm.status = "done"),
    ),
  );
  await attendi(1200);
  assert.ok(await dentro((n) => n.avventure.daChiudere(n.indice.tutte().find((x) => x.nome === "La diga di prova"))));
  await dentro((n) =>
    n.note.cambiaFm(
      n.indice.tutte().find((x) => x.nome === "La diga di prova").file,
      (fm) => void (fm.stato = "conclusa"),
    ),
  );
});

prova("una classe spende le sue risorse, un riposo le rende, e un incantesimo si lancia dalla scheda", async () => {
  const { dentro, attendi, pagina, qui, nota } = o;
  const m = pagina.locator(".modal");
  const di = (nome, k) =>
    dentro((n, [x, y]) => n.qui.numeri(n.indice.tutte().find((z) => z.nome === x))[y] ?? null, [nome, k]);
  await dentro(async (n) => {
    n.schermo.prima = n.dati.gioco;
    n.dati.gioco = "dnd55";
    await n.config.carica();
    const f = await n.note.crea("personaggio", "Barda di prova", { genere: "giocante" });
    await new Promise((ok) => setTimeout(ok, 900));
    await n.agganci.tutti(n.indice.nota(f.path), {
      ...{ classe: "Bardo", livello: 5, carisma: 16, bc: 3, pf: 30, pf_max: 30 },
      ...{ slot: { 1: 4, 2: 3, 3: 2 }, preparati: ["Cura ferite"] },
    });
  });
  await attendi(1500);
  await nota("Barda di prova");
  await qui("[role=tab]", { hasText: "Statistiche" }).click();
  await qui('button[aria-label="Ispirazione Bardica: usa"]').first().click();
  await attendi(900);
  assert.deepEqual(await di("Barda di prova", "risorse_usate"), { "Ispirazione Bardica": 1 });
  await qui("button", { hasText: "Riposo breve" }).click();
  await attendi(900);
  assert.equal(await di("Barda di prova", "risorse_usate"), null);
  await qui(".gdr-magia button", { hasText: "Cura ferite" }).click();
  await m.getByRole("button", { name: "2d8+3 di cura" }).waitFor();
  await m.locator("select").selectOption("2");
  await m.getByRole("button", { name: "4d8+3 di cura" }).waitFor();
  await m.getByRole("button", { name: "Usa lo slot" }).click();
  await attendi(900);
  assert.deepEqual(await di("Barda di prova", "slot_usati"), { 2: 1 });
  await dentro(async (n) => {
    await app.vault.trash(n.indice.tutte().find((x) => x.nome === "Barda di prova").file, false);
    n.dati.gioco = n.schermo.prima;
    await n.config.carica();
  });
});

prova("senza Atlas un avversario si gioca dallo scontro", async () => {
  const { dentro, attendi, pagina, qui } = o;
  const m = pagina.locator(".modal");
  await dentro(async (n) => {
    for (const l of app.workspace.getLeavesOfType("atlas-vtt")) l.detach();
    await new Promise((ok) => setTimeout(ok, 800));
    await app.plugins.disablePlugin("atlas-vtt");
    n.schermo.prima = n.dati.gioco;
    n.dati.gioco = "dnd55";
    await n.config.carica();
    const f = await n.note.crea("scontro", "Agguato sul tetto");
    await n.scontri.schieraScritto(f.path, "Sacerdote");
    await n.scontri.schieraScritto(f.path, "Drago rosso adulto");
    await n.note.apri(f, true);
  });
  try {
    await attendi(2000);
    await qui('button[aria-label="Sacerdote: azioni"]').click();
    await m.getByRole("button", { name: "Vantaggio", exact: true }).click();
    await m.getByRole("button", { name: "Attacco +5" }).first().click();
    const tiro = () => dentro((n) => ({ f: n.dadi.ultimi[0].formula, nome: n.dadi.ultimi[0].nome }));
    assert.deepEqual(await tiro(), { f: "2d20kh1+5", nome: "Sacerdote: Mazza, attacco" });
    // Il vantaggio vale per un tiro; il critico raddoppia i dadi e non il bonus.
    await m.getByRole("button", { name: "Attacco +5" }).first().click();
    assert.equal((await tiro()).f, "1d20+5");
    await m.getByText("Danni critici").click();
    await m.getByRole("button", { name: "2d6+3 contundenti" }).click();
    assert.equal((await tiro()).f, "2d6+3");
    await pagina.keyboard.press("Escape");
    await qui('button[aria-label="Drago rosso adulto: azioni"]').click();
    await m.getByText("Tiro salvezza su destrezza, CD 21").waitFor();
    await m.getByRole("button", { name: "Ricarica" }).first().click();
    assert.match(await dentro((n) => n.dadi.ultimi[0].detto), /disponibile/);
    if (process.env.FOTO) await pagina.screenshot({ path: process.env.FOTO });
    await pagina.keyboard.press("Escape");
    // Punti ferita individuali, con danni e cure come variazione e indicazione dei caduti.
    await dentro((n) => n.scontri.schieraScritto("Scontri/Agguato sul tetto.md", "Lupo x3"));
    const secondo = qui('input[aria-label="PF di Lupo 2"]');
    await secondo.fill("-4");
    await secondo.press("Enter");
    await attendi(900);
    assert.match(await o.leggi("Scontri/Agguato sul tetto.md"), /pf: \[ 11, 7, 11 \]/);
    await secondo.fill("-30");
    await secondo.press("Enter");
    await qui(".gdr-caduto").waitFor();
    assert.equal(await secondo.inputValue(), "0");
    // Turni: tiro automatico per gli avversari, inserimento manuale per i giocatori.
    await qui("button", { hasText: "Avvia i turni" }).click();
    const lupo = qui('input[aria-label="Iniziativa di Lupo"]');
    await lupo.waitFor();
    assert.match(await lupo.inputValue(), /^-?\d+$/);
    await lupo.fill("40");
    await lupo.press("Enter");
    await qui("button", { hasText: "Primo turno" }).click();
    await qui('.gdr-turni li[aria-current="true"]', { hasText: "Lupo" }).waitFor();
    await qui("button", { hasText: "Termina i turni" }).click();
    await qui("button", { hasText: "Avvia i turni" }).waitFor();
  } finally {
    await dentro(async (n) => {
      n.dati.gioco = n.schermo.prima;
      await n.config.carica();
      await app.plugins.enablePlugin("atlas-vtt");
    });
    await attendi(3000);
  }
});

prova("ogni giocatore ha la sua pagina, e quello che sa uno non lo leggono gli altri", async () => {
  const { dentro, attendi, pagina, qui, nota } = o;
  const m = pagina.locator(".modal");
  await dentro(async (n) => {
    const PG = { genere: "giocante" };
    await n.note.crea("segreto", "Chi ha spento il faro di carta", { in_breve: "È stato il guardiano" });
    await n.note.crea("personaggio", "Vesna Carta", { ...PG, conosce: ["[[Chi ha spento il faro di carta]]"] });
    await n.note.crea("personaggio", "Otto Carta", PG);
    const f = await n.note.crea("luogo", "Faro di carta", { svelata: true });
    await app.vault.process(
      f,
      (t) =>
        `${t.trimEnd()}\n\n## Per i giocatori\n\nUna torre bianca.\n\n### Per Vesna\n\nQui abitava tuo zio.\n\n## Per Otto\n\nLa porta sul retro è aperta.\n`,
    );
  });
  await attendi(1500);
  await nota("Vesna Carta");
  await daMenu(qui(".gdr-fondo"), "Pagina del giocatore");
  await m.getByText("Chi ha spento il faro di carta").waitFor();
  await m.getByRole("button", { name: "Includile" }).click();
  await pagina.locator(".notice", { hasText: "chi interpreta Vesna Carta" }).waitFor();
  const leggiPagina = (nome) =>
    dentro((_, x) => app.vault.adapter.read(`Documenti/${x}, pagina del giocatore.html`), nome);
  const vesna = await leggiPagina("Vesna Carta");
  assert.match(vesna, /Una torre bianca/);
  assert.match(vesna, /Solo per te[^]*Qui abitava tuo zio[^]*È stato il guardiano/);
  assert.doesNotMatch(vesna, /porta sul retro/);

  await dentro((n) => n.pagine.crea(n.pagine.giocanti(), false));
  assert.doesNotMatch(await leggiPagina("Vesna Carta"), /guardiano/);
  const otto = await leggiPagina("Otto Carta");
  assert.match(otto, /porta sul retro/);
  assert.doesNotMatch(otto, /tuo zio|guardiano/);
  const tutti = await o.leggi(await dentro((n) => n.sito.genera(false)));
  assert.match(tutti, /Una torre bianca/);
  assert.doesNotMatch(tutti, /tuo zio|porta sul retro|guardiano/);
});

prova("le date di nascita danno l'età, e quelle che non tornano si segnalano", async () => {
  const { dentro, attendi, qui, nota } = o;
  await dentro(async (n) => {
    n.dati.oggi = "10 marzo 1021";
    await n.note.crea("personaggio", "Figlia di gesso", { genere: "comparsa", nascita: "970" });
    await n.note.crea("personaggio", "Madre di gesso", {
      genere: "comparsa",
      nascita: "980",
      genitore_di: ["[[Figlia di gesso]]"],
    });
  });
  await attendi(1500);
  await nota("Madre di gesso");
  await qui(".gdr-scheda", { hasText: "41 anni" }).first().waitFor();
  await qui(".gdr-dubbi li", { hasText: "il figlio è nato prima del genitore" }).first().waitFor();
  // La correzione della data aggiorna la segnalazione, che può essere ignorata.
  await dentro(() =>
    app.fileManager.processFrontMatter(
      app.vault.getAbstractFileByPath("Personaggi/Figlia di gesso.md"),
      (fm) => void (fm.nascita = "985"),
    ),
  );
  await qui(".gdr-dubbi li", { hasText: "aveva 5 anni" }).getByRole("button", { name: "Ignora" }).click();
  await qui(".gdr-dubbi").first().waitFor({ state: "detached" });
  const vite = await dentro((n) => n.tempo.vite().map((x) => `${x.nome}, ${x.cosa}`));
  assert.ok(vite.includes("Madre di gesso, nascita"));
});

prova("una fazione cambia guida, e di un anno passato si sa chi c'era", async () => {
  const { dentro, leggi, attendi, pagina, qui, nota } = o;
  await dentro(async (n) => {
    n.dati.oggi = "10 marzo 1021";
    await n.note.crea("fazione", "Casa di creta", { genere: "famiglia", inizio: "900" });
    await n.note.crea("personaggio", "Vecchia di creta", {
      nascita: "960",
      guida: ["[[Casa di creta|matriarca, dal 990]]"],
    });
    await n.note.crea("personaggio", "Erede di creta", { nascita: "1000" });
  });
  await attendi(1500);
  await nota("Casa di creta");
  await qui("[role=tab]", { hasText: "Struttura" }).click();
  await qui("button", { hasText: "Cambia guida" }).click();
  await pagina.locator(".prompt-input").fill("Erede di creta");
  await pagina.locator(".suggestion-item", { hasText: "Erede di creta" }).first().click();
  await qui(".gdr-cariche .gdr-ora", { hasText: "Erede di creta" }).waitFor();
  assert.match(await leggi("Personaggi/Vecchia di creta.md"), /matriarca, dal 990 al 10 marzo 1021/);
  assert.match(await leggi("Personaggi/Erede di creta.md"), /Casa di creta\|dal 10 marzo 1021/);

  await dentro(() => app.commands.executeCommandById("gdr-nucleo:home"));
  await pagina.locator(".gdr-filtri button", { hasText: "Cronologia" }).click();
  await pagina.locator(".gdr-home button", { hasText: "In una data" }).click();
  await pagina.getByLabel("Data da mostrare").fill("995");
  const allora = pagina.locator(".gdr-in-data");
  await allora.locator("li", { hasText: "Casa di creta" }).filter({ hasText: "Vecchia di creta" }).waitFor();
  await allora.locator("li", { hasText: "Vecchia di creta" }).filter({ hasText: "35 anni" }).first().waitFor();
  assert.equal(
    await allora.locator("section", { hasText: "Personaggi in vita" }).getByText("Erede di creta").count(),
    0,
  );
  await pagina.locator(".gdr-filtri button", { hasText: "Cronologia" }).click();
});

prova("la sessione è più avanti del mondo: un bottone ce lo porta", async () => {
  const { dentro, pagina, qui, nota, attendi } = o;
  const nome = await dentro(async (n) => {
    n.dati.oggi = "10 marzo 1021";
    const s = n.indice.ultimaSessione();
    await n.note.cambiaFm(s.file, (fm) => void (fm.quando = "14 marzo 1021"));
    return s.nome;
  });
  await attendi(1200);
  await nota(nome);
  await qui("button", { hasText: "fino a questa data" }).click();
  await pagina.locator(".modal", { hasText: "14 marzo 1021" }).getByRole("button", { name: "Avanza il tempo" }).click();
  await qui("button", { hasText: "fino a questa data" }).waitFor({ state: "detached" });
  assert.equal(await dentro((n) => n.dati.oggi), "14 marzo 1021");
});

prova("un appunto rapido, dal comando o da un collegamento, va nella sessione in corso", async () => {
  const { dentro, pagina, leggi, attendi } = o;
  await dentro(async (n) => {
    if (!n.indice.ultimaSessione()) await n.sessioni.nuova();
    await n.note.crea("personaggio", "Barcaiolo di gesso", { genere: "comparsa" });
  });
  await attendi(1200);
  const s = await dentro((n) => n.indice.ultimaSessione().file.path);
  await dentro(() => app.commands.executeCommandById("gdr-nucleo:appunto"));
  const campo = pagina.getByLabel("Appunto", { exact: true });
  await campo.fill("Il portone era già aperto");
  await pagina.getByRole("button", { name: "Salva e scrivi un altro" }).click();
  await attendi(600);
  assert.equal(await campo.inputValue(), "");
  await campo.fill("Barcaiolo di gesso torna al porto");
  await campo.press("Enter");
  await campo.waitFor({ state: "detached" });
  await attendi(600);
  assert.match(await leggi(s), /Il portone era già aperto[\s\S]*\[\[Barcaiolo di gesso\]\] torna al porto/);
  // Gli URI aprono una proposta; la scrittura richiede conferma.
  const prima = await leggi(s);
  await dentro((n) => {
    const url = new URL(n.collegamento("appunto") + "&testo=" + encodeURIComponent("Dettato dal telefono"));
    window.OBS_ACT({ action: url.hostname, ...Object.fromEntries(url.searchParams) });
  });
  // Obsidian 1.13 richiede conferma prima di eseguire un URI.
  const continua = pagina.locator(".modal button", { hasText: "Continue" });
  await campo.or(continua).first().waitFor();
  if (await continua.count()) await continua.click();
  await campo.waitFor();
  assert.equal(await campo.inputValue(), "Dettato dal telefono");
  assert.equal(await leggi(s), prima);
  await pagina.keyboard.press("Escape");
});

prova("in vista c'è poco, e il resto si raggiunge: Aggiungi, menu, sezioni che ricordano", async () => {
  const { dentro, pagina, qui, leggi, attendi, nota } = o;
  await dentro((n) => n.note.crea("fazione", "Compagnia del Vetro", { genere: "gilda" }));
  await attendi(1200);
  await nota("Compagnia del Vetro");
  // Accanto ad «Aggiungi» al massimo tre proposte; il resto è nella ricerca.
  assert.ok((await qui(".gdr-aggiungi-qui > .gdr-riga > button").count()) <= 4);
  await qui(".gdr-tutto").click();
  assert.ok((await pagina.locator(".suggestion-item").count()) > 25);
  await pagina.keyboard.press("Escape");
  // Un campo di un'altra linguetta è raggiunto con il cursore attivo.
  await qui('[role="tab"]', { hasText: "Collegamenti" }).click();
  await aggiungiA("Motto");
  await attendi(700);
  await pagina.keyboard.type("Fragili mai");
  await pagina.keyboard.press("Tab");
  await attendi(1000);
  assert.match(await leggi("Fazioni/Compagnia del Vetro.md"), /motto: "?Fragili mai/);
  // Un campo mostrato in alto si modifica nella stessa posizione.
  await aggiungiA("Descrizione breve");
  await attendi(700);
  assert.ok(await dentro(() => !!activeDocument.activeElement?.closest(".gdr-pagina")));
  await pagina.keyboard.press("Escape");
  // Lo stato delle sezioni della Home è conservato alla riapertura.
  const dadi = pagina.locator(".gdr-home .gdr-ripiega", { hasText: "Dadi" });
  const apri = async () => {
    await dentro(() => app.workspace.getLeavesOfType("gdr-home").forEach((l) => l.detach()));
    await attendi(500);
    await dentro((n) => n.apriHome());
    await dadi.waitFor();
  };
  await apri();
  assert.equal(await dadi.getAttribute("aria-expanded"), "false");
  await dadi.click();
  await pagina.locator(".gdr-home").getByLabel("Formula dei dadi").waitFor();
  await apri();
  assert.equal(await dadi.getAttribute("aria-expanded"), "true");
});

prova("i primi passi guidano e spariscono, quello che resta in sospeso si riprende, i soprannomi trovano", async () => {
  const { dentro, qui, leggi, pagina, attendi, nota } = o;
  const passi = pagina.locator(".gdr-home .gdr-primi-passi");
  const accendi = (v) =>
    dentro(async (n, v) => {
      n.dati.primiPassi = v;
      await n.apriHome();
      n.avvisa();
    }, v);
  // A completamento avvenuto i primi passi restano nascosti.
  await accendi(true);
  await attendi(1200);
  assert.equal(await passi.count(), 0);
  assert.equal(await dentro((n) => n.dati.primiPassi), false);

  await dentro(async (n) => {
    await n.note.crea("personaggio", "Orsola Fanti", { in_breve: "Pesatrice del dazio", svelata: true });
    await n.note.crea("personaggio", "Nestore Buio", { in_breve: "Spia del dazio" });
    await n.note.crea("indizio", "Peso truccato");
    await n.note.crea("missione", "Il dazio giusto", { status: "done", rewards: "Bilancia di corno" });
    const scene =
      "scene:\n  - testo: Il dazio\n    fatta: true\n  - testo: La fuga sui tetti\n  - testo: Il ponte crolla\n";
    await n.note.crea(
      "sessione",
      "Sera A",
      { numero: 980 },
      `${scene}segreti:\n  - testo: "[[Nestore Buio]] ascolta"\n`,
    );
    await new Promise((ok) => setTimeout(ok, 1200));
    await n.note.cambiaFm(n.note.file("Sessioni/Sera A.md"), (fm) => {
      fm.in_gioco = ["[[Peso truccato]]", "[[Il dazio giusto]]"];
    });
    await n.note.crea("sessione", "Sera B", { numero: 981 });
  });
  await attendi(1500);
  await nota("Sera B");
  const sospeso = qui(".gdr-sezione", { hasText: "Rimasto in sospeso" }).first();
  await sospeso.getByText("Bilancia di corno").waitFor();
  assert.doesNotMatch(await sospeso.innerText(), /Il dazio scena/);
  await sospeso.getByLabel("Lascia perdere: Il ponte crolla").click();
  await attendi(1000);
  await sospeso.locator("button", { hasText: "Riprendi tutto" }).click();
  await attendi(2000);
  const sera = await leggi("Sessioni/Sera B.md");
  assert.match(sera, /testo: La fuga sui tetti\n\s+fatta: false/);
  assert.match(sera, /Nestore Buio\]\] ascolta"?\n\s+svelato: false/);
  assert.match(sera, /in_gioco:\n\s+- "\[\[Peso truccato\]\]"/);
  assert.doesNotMatch(sera, /testo: Il ponte crolla/);
  assert.equal(await sospeso.locator(".gdr-proposta").count(), 0);

  // Una scena rinominata nell'avventura è aggiornata nella sessione da giocare.
  await dentro(async (n) => {
    const f = await n.note.crea("avventura", "Il peso falso", { scene: ["La pesa all'alba", "Il molo"] });
    await new Promise((ok) => setTimeout(ok, 1200));
    await n.note.cambiaBlocco("Sessioni/Sera B.md", "sessione", (d) =>
      d.addIn(["scene"], d.createNode({ testo: "La pesa all'alba ([[Il peso falso]])", fatta: false })),
    );
    await n.scene.rinomina(f, "La pesa all'alba", "La pesa a mezzanotte");
  });
  await attendi(1000);
  assert.match(await leggi("Sessioni/Sera B.md"), /La pesa a mezzanotte \(\[\[Il peso falso\]\]\)/);
  assert.doesNotMatch(await leggi("Sessioni/Sera B.md"), /alba/);
  await dentro((n) => app.vault.delete(n.note.file("Avventure/Il peso falso.md")));

  // Il riassunto descrive solo i personaggi pubblicati.
  await dentro((n) =>
    n.note.cambiaBlocco("Sessioni/Sera B.md", "sessione", (d) =>
      d.set("scene", d.createNode([{ testo: "[[Orsola Fanti]] litiga con [[Nestore Buio]]", fatta: true }])),
    ),
  );
  await qui('.gdr-sessione [role="tab"]', { hasText: "Chiudi" }).click();
  await attendi(900);
  const riassunto = await qui(".gdr-riassunto").innerText();
  assert.match(riassunto, /Orsola Fanti: Pesatrice del dazio/);
  assert.doesNotMatch(riassunto, /Spia/);

  // Il sito elenca i personaggi incontrati, se sessione e nota sono pubblicate.
  await dentro((n) => n.note.cambiaFm(n.note.file("Sessioni/Sera B.md"), (fm) => void (fm.svelata = true)));
  await attendi(1200);
  const pagine = await leggi(await dentro((n) => n.sito.genera(false)));
  assert.match(pagine, /Personaggi incontrati<\/h2><ul>.*Orsola Fanti<\/a> Pesatrice del dazio/);
  assert.doesNotMatch(pagine, /Spia del dazio/);

  await nota("Orsola Fanti");
  await aggiungiA("Soprannomi");
  await attendi(700);
  await pagina.keyboard.type("la Bilancia, Orsa");
  await pagina.keyboard.press("Enter");
  await attendi(1200);
  assert.match(await leggi("Personaggi/Orsola Fanti.md"), /aliases:\n\s+- la Bilancia\n\s+- Orsa/);
  await qui(".gdr-soprannomi", { hasText: "la Bilancia, Orsa" }).waitFor();
  await dentro((n) => n.apriHome());
  const cerca = pagina.locator(".gdr-home").getByLabel("Cerca nel mondo");
  await cerca.fill("la bilancia");
  await pagina.locator(".gdr-home .gdr-riga-voce", { hasText: "noto anche come la Bilancia" }).waitFor();
  await cerca.fill("");
  await dentro(async (n) => {
    for (const x of ["Sera A", "Sera B"]) await app.vault.delete(n.note.file(`Sessioni/${x}.md`));
  });
});

prova("da un posto solo si pubblica per i giocatori, e niente dice più del dovuto", async () => {
  const { dentro, qui, leggi, pagina, attendi, nota } = o;
  const finestra = pagina.locator(".modal"),
    sito = async () => leggi(await dentro((n) => n.sito.genera(false)));
  await dentro(async (n) => {
    app.openWithDefaultApp = () => {};
    await n.note.crea("personaggio", "Ettore Vanni", {
      genere: "antagonista",
      in_breve: "Notaio del porto",
      aliases: ["il Pesatore"],
      svelata: true,
    });
    await n.note.crea("missione", "Il registro bruciato", {
      status: "open",
      obiettivo: "Trovare il registro",
      rewards: "80 mo",
      gancio: "Vanni paga due volte",
      affidata_da: ["[[Ettore Vanni]]"],
    });
    const corpo =
      'scene:\n  - testo: "[[Ettore Vanni|il Pesatore]] scappa dai moli"\n    fatta: true\ngiocatori:\n  - "[[Ettore Vanni|il Pesatore]] ci deve dei soldi"\n';
    await n.note.crea("sessione", "Sera del diario", { numero: 985, svelata: true }, corpo);
  });
  await attendi(1500);
  await dentro(() => app.commands.executeCommandById("gdr-nucleo:giocatori"));
  await finestra.getByLabel("Pubblica Il registro bruciato").check();
  await finestra.getByRole("button", { name: "Mostra sullo schermo" }).waitFor();
  await pagina.keyboard.press("Escape");
  await attendi(1000);
  let h = await sito();
  assert.match(h, /Bacheca delle missioni[\s\S]*Il registro bruciato<\/a> Trovare il registro/);
  assert.match(h, /Da Ettore Vanni · Ricompensa: 80 mo/);
  assert.doesNotMatch(h, /paga due volte/);
  // Il soprannome non è collegato e il ruolo di antagonista non è rivelato.
  assert.match(h, /<li>il Pesatore scappa dai moli/);
  assert.doesNotMatch(h, /antagonista/);
  assert.ok(!h.includes("Diario dei giocatori"));

  await nota("Sera del diario");
  await qui('.gdr-sessione [role="tab"]', { hasText: "Chiudi" }).click();
  await qui("label", { hasText: "Pubblica nel diario del sito" }).locator("input").check();
  await attendi(1200);
  h = await sito();
  assert.match(h, /id="diario"[\s\S]*il Pesatore ci deve dei soldi/);

  // Libro completo per il master, limitato ai contenuti pubblicati per i giocatori.
  await dentro(() => app.commands.executeCommandById("gdr-nucleo:libro"));
  await finestra.getByLabel("Al tavolo").check();
  await finestra.getByRole("button", { name: "Crea il libro" }).click();
  await finestra.waitFor({ state: "detached", timeout: 60000 });
  await dentro((n) => n.libro.genera({ giocatori: true, famiglie: ["Abitanti", "Al tavolo"] }, false));
  const mondo = await dentro((n) => n.dati.mondo),
    tutto = await leggi(`Documenti/${mondo} - libro.html`),
    loro = await leggi(`Documenti/${mondo} - libro per i giocatori.html`);
  assert.match(tutto, /Riservato al master[\s\S]*paga due volte/);
  assert.match(tutto, /Personaggio, antagonista/);
  assert.match(loro, /Ettore Vanni/);
  assert.doesNotMatch(loro, /Riservato al master|antagonista|paga due volte/);
  await dentro((n) => app.vault.delete(n.note.file("Sessioni/Sera del diario.md")));
});

prova("a una domanda si può rispondere con un suggerimento, e una tabella propria prende il suo posto", async () => {
  const { dentro, qui, leggi, attendi, nota } = o;
  await dentro((n) => n.note.crea("luogo", "Cava Muta", { genere: "rovina" }));
  await attendi(1200);
  await nota("Cava Muta");
  await qui(".gdr-domanda button[aria-label^='Suggerimenti']").first().click();
  const scelto = qui(".gdr-idee > button").first(),
    detto = await scelto.innerText();
  await scelto.click();
  await attendi(1200);
  assert.ok((await leggi("Luoghi/Cava Muta.md")).includes(detto.slice(0, 12)));
  const mie = await dentro(async (n) => {
    await n.note.crea("tabella", "Luogo, atmosfera", {}, "Odore di ferro mio\n");
    await new Promise((ok) => setTimeout(ok, 1200));
    return n.carattere.alcune("luogo", "atmosfera", 3);
  });
  assert.deepEqual(mie, ["Odore di ferro mio"]);
  await dentro((n) => app.vault.delete(n.carattere.tabella("atmosfera", "luogo").file));
});

prova("un'avventura comincia quando entra in sessione, e chi muore al tavolo si segna morto", async () => {
  const { dentro, qui, leggi, attendi, nota } = o;
  await dentro(async (n) => {
    await n.note.crea("personaggio", "Oste Tarlo", { genere: "antagonista" });
    const f = await n.note.crea("avventura", "Le botti vuote", { scene: ["Una cantina chiusa a chiave"] });
    await n.note.crea("missione", "Trovare il bottaio", { avventura: [`[[${f.basename}]]`], status: "open" });
    await n.note.crea(
      "sessione",
      "Serata del bottaio",
      { numero: 1500 },
      'note:\n  - "[[Oste Tarlo]] è morto in cantina"\n  - "[[Oste Tarlo]] non è scomparso"\n',
    );
  });
  await attendi(1500);
  await nota("Serata del bottaio");
  await dentro((n) => n.sessioni.ricordaFase("Sessioni/Serata del bottaio.md", "chiudi"));
  await nota("Le botti vuote");
  await nota("Serata del bottaio");
  await qui(".gdr-schede button", { hasText: "Chiudi" }).click();
  await attendi(600);
  assert.equal(await qui("button", { hasText: "Segna:" }).count(), 1);
  await qui("button", { hasText: "Segna: morto" }).click();
  await attendi(1200);
  assert.match(await leggi("Personaggi/Oste Tarlo.md"), /stato: morto/);
  assert.equal(await qui("button", { hasText: "Segna:" }).count(), 0);
  assert.ok(await dentro((n) => n.avventure.daCominciare(n.indice.nota("Avventure/Le botti vuote.md"))));
  await dentro((n) => n.avventure.comincia(n.indice.nota("Avventure/Le botti vuote.md")));
  await attendi(900);
  // Il pulsante è sostituito da un campo, che riceve il testo digitato.
  await nota("Le botti vuote");
  await qui("button", { hasText: "Concludi" }).click();
  await attendi(200);
  await o.pagina.keyboard.type("Vino per tutti");
  assert.equal(await qui('input[placeholder="Es. il faro è di nuovo acceso"]').inputValue(), "Vino per tutti");
  await o.pagina.keyboard.press("Escape");
  await qui("button", { hasText: "Annulla" }).last().click();
  assert.doesNotMatch(await leggi("Avventure/Le botti vuote.md"), /Vino/);
  assert.match(await leggi("Avventure/Le botti vuote.md"), /stato: in corso/);
  await dentro(async (n) => {
    for (const f of [
      "Avventure/Le botti vuote",
      "Missioni/Trovare il bottaio",
      "Sessioni/Serata del bottaio",
      "Personaggi/Oste Tarlo",
    ])
      await app.vault.delete(app.vault.getFileByPath(`${f}.md`));
  });
  await attendi(900);
});

prova("copie in conflitto, proprietà rotte e impostazioni rovinate si vedono e si rimediano", async () => {
  const { dentro, qui, leggi, attendi, pagina } = o;
  const copia = "Personaggi/Tolo Remo.sync-conflict-20261231-101500-ABCDEFG.md";
  await dentro(async (n, path) => {
    const f = await n.note.crea("personaggio", "Tolo Remo", { voce: "roca" });
    const testo = await app.vault.read(f);
    await app.vault.create(path, `${testo.replace(/voce: .*/, "voce: bassa\nmotto: Resta")}\nHa una barca.\n`);
    await app.vault.create("Luoghi/Molo Rotto.md", "---\ntipo: luogo\nin_breve: Un molo: storto\n---\n\nTesto.\n");
  }, copia);
  await attendi(2500);
  // La copia in conflitto non è duplicata e la nota danneggiata è segnalata.
  assert.equal(await dentro((n) => n.indice.tutte().filter((x) => x.nome.startsWith("Tolo Remo")).length), 1);
  await dentro((n) => n.apriHome());
  await attendi(700);
  assert.match(await pagina.locator(".gdr-home .gdr-avviso").innerText(), /illeggibili: 1[\s\S]*conflitto: 1/);
  await dentro((n) => n.gestione.apri({ che: "rotte" }));
  await attendi(700);
  assert.match(await qui(".gdr-colonna-note").innerText(), /Molo Rotto[\s\S]*riga 3: un valore contiene i due punti/);
  await qui("button", { hasText: /^Correggi$/ }).click();
  await attendi(2000);
  assert.equal(await dentro((n) => n.indice.nota("Luoghi/Molo Rotto.md").fm.in_breve), "Un molo: storto");
  await dentro((n) => n.gestione.apri({ che: "copie" }));
  await attendi(700);
  await qui("button", { hasText: "Confronta" }).click();
  await pagina.locator(".modal tr", { hasText: "Resta" }).locator("button", { hasText: "Usa la copia" }).click();
  await attendi(900);
  await pagina.locator(".modal button", { hasText: "Aggiungi in fondo" }).click();
  await attendi(900);
  await pagina.locator(".modal button", { hasText: "elimina la copia" }).click();
  await attendi(1500);
  const tolo = await leggi("Personaggi/Tolo Remo.md");
  assert.match(tolo, /voce: "?roca/);
  assert.match(tolo, /motto: "?Resta/);
  assert.match(tolo, /Ha una barca\.\n\n```gdr-legami/);
  assert.equal(await dentro((n) => n.integrita.copie().length), 0);
  // Impostazioni danneggiate: ripristino dell'ultima copia valida. Impostazioni aggiornate da un altro dispositivo:
  // lettura immediata.
  const dopo = await dentro(async (n) => {
    const { adapter } = app.vault,
      suo = `${n.manifest.dir}/data.json`;
    await n.integrita.custodisci();
    const prima = await adapter.read(suo);
    await adapter.write(suo, prima.slice(0, 60));
    const buone = await n.integrita.impostazioni();
    await adapter.write(suo, JSON.stringify({ ...JSON.parse(prima), tema: "bosco" }));
    await n.onExternalSettingsChange();
    const tema = document.body.className;
    await adapter.write(suo, prima);
    await n.onExternalSettingsChange();
    return { mondo: buone?.mondo, giusto: n.dati.mondo, tema };
  });
  assert.equal(dopo.mondo, dopo.giusto);
  assert.match(dopo.tema, /gdr-tema-bosco/);
  await dentro(async () => {
    for (const f of ["Personaggi/Tolo Remo.md", "Luoghi/Molo Rotto.md"])
      await app.vault.delete(app.vault.getFileByPath(f));
  });
  await attendi(900);
});

prova("la frase suggerisce i legami, e si applicano tutti insieme", async () => {
  const { dentro, qui, leggi, attendi, pagina } = o;
  await dentro(async (n) => {
    const scrivi = async (tipo, nome, testo) => {
      const f = await n.note.crea(tipo, nome);
      await app.vault.append(f, `\n${testo}\n`);
    };
    await scrivi("personaggio", "Ersilia Granaio", "Governatrice. Rivale della [[Lega dei Pesi]].");
    await scrivi("fazione", "Lega dei Pesi", "La guida [[Tullio Stadera]].");
    await scrivi("personaggio", "Tullio Stadera", "Fratello di [[Ersilia Granaio]].");
  });
  await attendi(1800);
  await dentro((n) => n.gestione.apri({ che: "citate" }));
  await attendi(1500);
  await qui(".gdr-colonna-note section", { hasText: "Ersilia Granaio" })
    .locator("button.mod-cta", { hasText: "Nemico di" })
    .first()
    .waitFor();
  await qui("button", { hasText: "Applica i legami in evidenza" }).click();
  await pagina.locator(".notice", { hasText: "collegament" }).first().waitFor();
  await attendi(1500);
  assert.match(await leggi("Personaggi/Ersilia Granaio.md"), /nemico_di:\n\s+- "\[\[Lega dei Pesi\]\]"/);
  assert.match(await leggi("Personaggi/Tullio Stadera.md"), /guida:\n\s+- "\[\[Lega dei Pesi\]\]"/);
  assert.match(await leggi("Personaggi/Tullio Stadera.md"), /parente_di:\n\s+- "\[\[Ersilia Granaio\]\]"/);
  // Un'unica operazione di annullamento li rimuove tutti.
  await dentro((n) => n.annulla.ultima());
  await attendi(1500);
  assert.doesNotMatch(await leggi("Personaggi/Ersilia Granaio.md"), /nemico_di/);
  await dentro(async () => {
    for (const f of ["Personaggi/Ersilia Granaio", "Fazioni/Lega dei Pesi", "Personaggi/Tullio Stadera"])
      await app.vault.delete(app.vault.getFileByPath(`${f}.md`));
  });
  await attendi(900);
});

prova("in una campagna lunga niente si perde per strada", async () => {
  const { dentro, qui, leggi, attendi, nota, pagina } = o;
  await dentro(async (n) => {
    await n.note.crea("avventura", "Prima parte", {
      stato: "in corso",
      scene: ["[x] L'arrivo in valle", "[x] La resa dei conti"],
    });
    await n.note.crea("avventura", "Seconda parte", { scene: ["Il ritorno"] });
    const s = (k, corpo) => n.note.crea("sessione", `Lunga ${k}`, { numero: 2000 + k }, corpo);
    await s(1, "segreti:\n  - testo: Il sale è avvelenato\nscene:\n  - testo: Una scena vecchia\n");
    await s(2, "segreti:\n  - testo: Il vecchio pozzo\n  - testo: La lettera falsa\n    svelato: true\n");
    await s(3, "lasciati:\n  - Il vecchio pozzo\n");
    await s(4, "note:\n  - Si riposano\n");
    await s(5, "note:\n  - Si riposano ancora\n");
  });
  await attendi(1800);
  await nota("Lunga 5");
  const schede = await pagina.locator(".mod-root .workspace-tab-header").count();
  await dentro((n) => n.sessioni.nuova());
  await attendi(2500);
  // La nuova sessione sostituisce la precedente nella scheda.
  assert.equal(await pagina.locator(".mod-root .workspace-tab-header").count(), schede);
  const sospeso = qui(".gdr-sezione", { hasText: "Rimasto in sospeso" }).first(),
    detto = await sospeso.innerText();
  assert.match(detto, /Il sale è avvelenato\s+non scoperto, Lunga 1/);
  assert.doesNotMatch(detto, /Una scena vecchia|vecchio pozzo|lettera falsa/);
  const proposte = await dentro((n) =>
    n.sessioni.proposte(n.indice.ultimaSessione(), []).map((x) => `${x.nota.nome}: ${x.perche}`),
  );
  assert.ok(proposte.includes("Prima parte: scene concluse: esito da indicare"), proposte.join("\n"));
  await sospeso.getByRole("button", { name: "Lascia perdere: Il sale è avvelenato" }).click();
  await attendi(1000);
  const ultima = await dentro((n) => n.indice.ultimaSessione().file.path);
  assert.match(await leggi(ultima), /lasciati:\n\s+- Il sale è avvelenato/);
  await nota("Prima parte");
  await qui("p", { hasText: "Tutte le scene sono state giocate" }).first().waitFor();
  await dentro(async (n, ultima) => {
    for (const x of [1, 2, 3, 4, 5]) await app.vault.delete(n.note.file(`Sessioni/Lunga ${x}.md`));
    await app.vault.delete(n.note.file(ultima));
    for (const x of ["Prima parte", "Seconda parte"]) await app.vault.delete(n.note.file(`Avventure/${x}.md`));
  }, ultima);
});

prova("una segnalazione mostra i dati tecnici, e niente del mondo", async () => {
  const { dentro, pagina, attendi } = o;
  await dentro(() => app.setting.open());
  await attendi(2500);
  const finestra =
    pagina
      .context()
      .pages()
      .find((x) => x !== pagina) ?? pagina;
  await finestra.evaluate(() => window.dispatchEvent(new Event("focus")));
  await finestra.locator(".vertical-tab-nav-item", { hasText: "GDR" }).click();
  await finestra.getByRole("button", { name: "Segnala", exact: true }).click({ timeout: 15000 });
  const t = await finestra.locator(".gdr-tecnici").innerText();
  assert.match(t, /^GDR \d+\.\d+\.\d+\nObsidian \d/);
  assert.match(t, /Atlas VTT \d/);
  assert.ok(!t.includes(await dentro((n) => n.dati.mondo)));
  await finestra.keyboard.press("Escape");
  await attendi(300);
  await dentro(() => app.setting.close());
});

prova("una scena riscritta a mano nella nota resta la stessa, coi suoi dettagli e nella sessione", async () => {
  const { dentro, leggi, attendi } = o;
  const s = await dentro(async (n) => {
    const a = await n.note.crea("avventura", "Riscritta a mano", {
      stato: "in corso",
      scene: ["Il ponte di corda", "La torre vuota", "La fuga"],
    });
    await new Promise((ok) => setTimeout(ok, 1500));
    await n.scene.scrivi(a, "La torre vuota", "leggi", "Vento, e nessuno.");
    await n.sessioni.nuova();
    await new Promise((ok) => setTimeout(ok, 1000));
    const f = n.indice.ultimaSessione().file;
    await n.note.cambiaBlocco(f.path, "sessione", (d) =>
      d.set("scene", d.createNode([{ testo: "La torre vuota ([[Riscritta a mano]])", fatta: false }])),
    );
    await new Promise((ok) => setTimeout(ok, 4000));
    // Modifica in modalità sorgente, con un salvataggio intermedio.
    await app.vault.process(a, (t) => t.replace(`- "La torre vuota"`, "- Il faro"));
    await new Promise((ok) => setTimeout(ok, 1000));
    await app.vault.process(a, (t) => t.replace("- Il faro", "- Il faro abbandonato"));
    return f.path;
  });
  await attendi(5500);
  assert.match(
    await leggi("Avventure/Riscritta a mano.md"),
    /scena: Il faro abbandonato\n\s+leggi: Vento, e nessuno\./,
  );
  assert.match(await leggi(s), /testo: Il faro abbandonato \(\[\[Riscritta a mano\]\]\)/);
  // La scena giocata è contrassegnata anche nell'avventura.
  await dentro((n) => n.sessioni.giocata("Il faro abbandonato ([[Riscritta a mano]])", true));
  assert.match(await leggi("Avventure/Riscritta a mano.md"), /\[x\] Il faro abbandonato/);
  await dentro(async (n, s) => {
    await app.vault.delete(n.note.file(s));
    await app.vault.delete(n.note.file("Avventure/Riscritta a mano.md"));
  }, s);
  await attendi(800);
});

prova("una creatura creata da uno scontro si apre sulle statistiche, pronte da compilare", async () => {
  const { dentro, qui, nota, leggi, attendi } = o;
  const gioco = await dentro(async (n) => {
    const g = n.dati.gioco;
    n.dati.gioco = "cairn";
    await n.salva();
    const f = await n.note.crea("scontro", "Bestia sola");
    await new Promise((ok) => setTimeout(ok, 800));
    await n.scontri.schieraScritto(f.path, "un Albero di prova");
    return g;
  });
  await nota("Bestia sola");
  await qui("button", { hasText: "Crea la creatura" }).click();
  await attendi(2500);
  assert.match(await leggi("Creature/Albero di prova.md"), /statblock: true/);
  await qui('[role="tab"][aria-selected="true"]', { hasText: "Statistiche" }).waitFor();
  assert.match(await leggi("Scontri/Bestia sola.md"), /nota: "\[\[Albero di prova\]\]"/);
  await dentro(async (n, g) => {
    for (const f of ["Scontri/Bestia sola.md", "Creature/Albero di prova.md"]) await app.vault.delete(n.note.file(f));
    n.dati.gioco = g;
    await n.salva();
  }, gioco);
  await attendi(800);
});

prova("chi improvvisa scrive subito, i nomi diventano note con un clic e tornano la volta dopo", async () => {
  const { dentro, qui, leggi, attendi, nota, pagina } = o;
  // Campagna priva di sessioni: il primo appunto ne crea una.
  await dentro(async (n) => {
    n.schermo ??= {};
    n.schermo.campagna = n.campagne.attiva()?.file.path ?? "";
    const f = await n.note.crea("campagna", "Improvvisata", { stato: "in corso" });
    await new Promise((ok) => setTimeout(ok, 1200));
    await n.campagne.scegli(f.path);
  });
  await attendi(1000);
  assert.equal(await dentro((n) => n.indice.ultimaSessione()?.nome ?? ""), "");
  await dentro((n) => n.daFuori.appunto.fai("La guardia Tolo li porta alla taverna del Gatto Verde"));
  const campo = pagina.getByLabel("Appunto", { exact: true });
  assert.match(await campo.inputValue(), /Gatto Verde/);
  await campo.press("Enter");
  await campo.waitFor({ state: "detached" });
  await attendi(1500);
  const prima = await dentro((n) => n.indice.ultimaSessione().file.path);
  assert.match(await leggi(prima), /La guardia Tolo li porta/);
  assert.notEqual(await dentro(() => app.workspace.getActiveFile()?.path), prima);

  await nota(prima.split("/").pop().replace(".md", ""));
  await qui('.gdr-sessione [role="tab"]', { hasText: "Chiudi" }).click();
  const riga = (nome) => qui(".gdr-riga", { has: pagina.locator("b", { hasText: nome }) }).first();
  assert.doesNotMatch(await riga("Tolo").innerText(), /luogo/);
  await riga("Tolo").getByRole("button", { name: "personaggio" }).click();
  await attendi(1200);
  await riga("Gatto Verde").getByRole("button", { name: "luogo" }).click();
  await attendi(1500);
  assert.match(await leggi(prima), /\[\[Tolo\]\] li porta alla taverna del \[\[Gatto Verde\]\]/);
  await dentro((n) => n.sessioni.nuova());
  const proposte = qui(".gdr-sezione", { hasText: "Proposte dal mondo" }).first();
  await proposte.locator(".gdr-proposta", { hasText: "Gatto Verde" }).waitFor();
  assert.match(await proposte.innerText(), /Gatto Verde\s+dalla sessione precedente/);

  // Formati «3 goblin» e «un ogre»; gli avversari privi di valore sono segnalati.
  const chi = await dentro(async (n) => {
    const f = await n.note.crea("scontro", "Alla spicciolata");
    await new Promise((ok) => setTimeout(ok, 800));
    for (const x of ["3 lupi", "un ogre", "due Cosi Strani"]) await n.scontri.schieraScritto(f.path, x);
    return app.vault.read(f);
  });
  assert.match(chi, /nome: Lupo\n\s+quanti: "3"/);
  assert.match(chi, /nome: Ogre\n\s+quanti: "1"/);
  assert.match(chi, /nome: Cosi Strani\n\s+quanti: "2"/);
  const ignoti = await dentro(async (n) => {
    const gioco = n.dati.gioco;
    n.dati.gioco = "dnd55";
    await n.salva();
    const s = n.indice.ultimaSessione();
    await n.note.cambiaFm(n.note.file("Scontri/Alla spicciolata.md"), (fm) => void (fm.esito = "Vittoria"));
    await n.note.cambiaFm(s.file, (fm) => void (fm.in_gioco = ["[[Alla spicciolata]]"]));
    await new Promise((ok) => setTimeout(ok, 1000));
    const g = await n.chiusure.guadagni(n.indice.ultimaSessione(), {});
    n.dati.gioco = gioco;
    await n.salva();
    return g.ignoti.map((x) => x.chi);
  });
  assert.deepEqual(ignoti, [["Cosi Strani"]]);
  await dentro(async (n) => {
    for (const s of n.indice.alTavolo("sessione")) await app.vault.delete(s.file);
    await app.vault.delete(n.note.file("Scontri/Alla spicciolata.md"));
    if (n.schermo.campagna) await n.campagne.scegli(n.schermo.campagna);
    await app.vault.delete(n.note.file("Campagne/Improvvisata.md"));
  });
  await attendi(800);
});

prova("gli assi danno un'etichetta e un tag, e i suggerimenti ne tengono conto", async () => {
  const { dentro, leggi, nota, qui, attendi, pagina } = o;
  await dentro((n) =>
    n.note.crea("fazione", "Lega del profilo", { genere: "culto", tags: ["mio"], notorieta: 1, influenza: 5 }),
  );
  await attendi(4000);
  const path = "Fazioni/Lega del profilo.md";
  assert.match(await leggi(path), /tags:\n\s+- mio\n\s+- profilo\/potere-occulto/);
  await nota("Lega del profilo");
  await qui('[role="tab"]', { hasText: "Struttura" }).first().click();
  const assi = qui(".gdr-assi").first();
  assert.match(
    await assi.innerText(),
    /potere occulto[^]*nessuno regna senza la sua benedizione[^]*Quale autorità ufficiale/,
  );
  // La modifica di un asse aggiorna etichetta e tag.
  await assi
    .getByRole("radiogroup", { name: /Debolezza/ })
    .getByRole("radio")
    .first()
    .click();
  await attendi(4000);
  assert.match(await leggi(path), /- mio\n\s+- profilo\/cellula-nascosta/);
  assert.doesNotMatch(await leggi(path), /potere-occulto/);

  // Solo voci compatibili con il profilo segreto.
  const volti = await dentro(async (n) => {
    const out = new Set();
    for (let i = 0; i < 60; i++) out.add(await n.carattere.tira("volto", "", "fazione", { notorieta: 1 }));
    return [...out];
  });
  assert.ok(volti.some((x) => /ricorda troppi nomi/.test(x)));
  assert.ok(!volti.some((x) => /voce rovinata/.test(x)));

  // La compilazione automatica conserva i valori esistenti.
  await dentro((n) => n.note.cambiaFm(n.note.file("Fazioni/Lega del profilo.md"), (fm) => void (fm.metodi = "I miei")));
  await attendi(1200);
  await qui(".gdr-comandi button").last().click();
  await pagina.locator(".menu-item", { hasText: "Completa con suggerimenti" }).click();
  await attendi(600);
  await pagina.locator(".modal").getByRole("button", { name: "Compila la scheda" }).click();
  await attendi(1500);
  assert.match(await leggi(path), /metodi: I miei/);
  assert.match(await leggi(path), /obiettivo: \S+/);

  // Disattivata l'opzione, restano i tag dell'utente.
  await dentro(async (n) => {
    n.dati.tagProfilo = false;
    await n.salva();
    await n.profili.tutte();
  });
  await attendi(600);
  assert.doesNotMatch(await leggi(path), /profilo\//);
  assert.match(await leggi(path), /- mio/);
  await dentro(async (n) => {
    n.dati.tagProfilo = true;
    await n.salva();
    await app.vault.delete(n.note.file("Fazioni/Lega del profilo.md"));
  });
  await attendi(600);
});

prova("ogni generatore produce una nota coi suoi campi, e una tabella si incolla dai manuali", async () => {
  const { dentro, leggi, nota, qui, attendi, pagina } = o;
  const guai = await dentro(async (n) => {
    const out = [];
    for (const g of n.qui.generatori) {
      const x = n.qui.genera(g);
      if (/[{}]|\[\w+[<>]/.test(JSON.stringify([x.titolo, Object.values(x.campi)]))) out.push(`${g.id}: ${x.titolo}`);
      if (!g.tipo || g.quanti > 1) continue;
      const f = await n.qui.tieni(g.tipo, `Prova di ${g.id}`, { ...x.campi, ...x.assi }, "", x.assi.genere);
      if (!f) out.push(`${g.id}: nessuna nota`);
      else await app.vault.delete(f.file);
    }
    return out;
  });
  assert.deepEqual(guai, []);
  await dentro(() => void app.commands.executeCommandById("gdr-nucleo:genera"));
  const finestra = pagina.locator(".modal").last();
  await finestra.getByLabel("Cerca un generatore").fill("dungeon");
  await finestra.getByRole("button", { name: "Un dungeon" }).click();
  await finestra.locator(".gdr-generato").waitFor();
  assert.equal(await finestra.getByRole("button", { name: "Una locanda" }).count(), 0);
  await pagina.keyboard.press("Escape");

  await dentro((n) => n.note.crea("tabella", "Dal manuale"));
  await attendi(1000);
  await nota("Dal manuale");
  await qui("button", { hasText: "Incolla un elenco" }).click();
  await qui("textarea.gdr-incolla").fill("| d10 | Incontro |\n|---|---|\n| 1–4 | Niente |\n| 5-10 | {1d4} lupi |");
  await qui("button", { hasText: "Aggiungi 2 voci" }).click();
  await attendi(1200);
  assert.match(await leggi("Tabelle/Dal manuale.md"), /```gdr-tabella\n1–4 Niente\n5-10 \{1d4\} lupi\n```/);
  assert.match(await qui(".gdr-tabella").innerText(), /1d10/);
  const esiti = await dentro(async (n) => {
    const out = new Set();
    for (let i = 0; i < 40; i++) out.add(await n.tabelle.pesca("Tabelle/Dal manuale.md"));
    await app.vault.delete(n.note.file("Tabelle/Dal manuale.md"));
    return [...out];
  });
  assert.ok(esiti.includes("Niente") && esiti.every((x) => x === "Niente" || /^[1-4] lupi$/.test(x)), esiti.join());
});

prova("un filtro si compone, si salva e si porta in una nota, dove segue le relazioni e i cambi di nome", async () => {
  const { dentro, pagina, attendi, nota, leggi } = o;
  await dentro(async (n) => {
    const porto = await n.note.crea("luogo", "Rada di vetro"),
      molo = await n.note.crea("luogo", "Molo di vetro", { si_trova_in: [n.note.link(porto, "")] });
    const sta = (f) => ({ si_trova_in: [n.note.link(f, "")] });
    await n.note.crea("personaggio", "Barcaiola di vetro", { ambizione: 5, ruolo: "Barcaiola", ...sta(molo) });
    await n.note.crea("personaggio", "Doganiere di vetro", { ambizione: 1, ruolo: "Doganiere", ...sta(porto) });
    await n.gestione.apri();
  });
  await attendi(1500);
  const vista = pagina.locator(".gdr-gestione:visible"),
    scegli = async (t) => {
      await pagina.locator(".prompt-input").fill(t);
      await pagina.locator(".suggestion-item", { hasText: t }).first().click();
    };
  await vista.locator("button", { hasText: "Nuovo filtro" }).click();
  await vista.locator("button", { hasText: "Aggiungi una condizione" }).click();
  await scegli("Si trova in");
  await vista.locator("button", { hasText: "scegli una nota" }).click();
  await scegli("Rada di vetro");
  // Una nota nel molo è compresa anche nella rada.
  const righe = (dove) => dove.locator(".gdr-risposte tbody tr").allInnerTexts();
  await vista.locator(".gdr-risposte tbody tr", { hasText: "Barcaiola di vetro" }).waitFor();
  assert.equal((await righe(vista)).length, 2);
  await vista.locator("button", { hasText: "Aggiungi una condizione" }).click();
  await scegli("Rinuncia – Ambizione");
  await vista.getByLabel("Valore di Rinuncia – Ambizione").selectOption("4");
  await vista.locator(".gdr-risposte tbody tr", { hasText: "Doganiere" }).waitFor({ state: "detached" });
  await vista.getByLabel("Nome del filtro").fill("Ambiziosi della rada");
  await vista.locator("button", { hasText: "Salva il filtro" }).click();
  await vista.locator(".gdr-ramo-gestione", { hasText: "Ambiziosi della rada" }).waitFor();
  await vista.locator("button", { hasText: "Inserisci in una nota" }).click();
  await scegli("Rada di vetro");
  await attendi(1200);
  await dentro((n) => app.fileManager.renameFile(n.note.file("Luoghi/Rada di vetro.md"), "Luoghi/Rada d'argento.md"));
  await attendi(4000);
  const file = "Luoghi/Rada d'argento.md";
  assert.match(await leggi(file), /gdr-elenco[\s\S]*\[\[Rada d'argento\]\][\s\S]*gdr-legami/);
  assert.match(await dentro((n) => JSON.stringify(n.dati.filtri)), /\[\[Rada d'argento\]\]/);
  await nota("Rada d'argento");
  const blocco = pagina.locator(".mod-active .gdr-blocco-elenco");
  assert.deepEqual((await righe(blocco)).length, 1);
  await blocco.locator("button", { hasText: "Modifica il filtro" }).click();
  await blocco.getByLabel("Togli la condizione: Rinuncia – Ambizione").click();
  await blocco.locator("button", { hasText: "Salva" }).click();
  await blocco.locator(".gdr-risposte tbody tr", { hasText: "Doganiere" }).waitFor();
  assert.doesNotMatch(await leggi(file), /campo: ambizione/);
  await dentro((n) => n.elenchi.togli("Ambiziosi della rada"));
});

prova("in una linguetta le sezioni sono sempre le stesse: si sceglie, si accende e si collega sul posto", async () => {
  const { pagina, dentro, leggi, attendi } = o;
  await dentro(async (n) => {
    await n.note.crea("personaggio", "Reggente del sale", {});
    await n.note.apri(
      await n.note.crea("luogo", "Porto delle scelte", {
        genere: "insediamento",
        economia: "Pesca, ma solo d'inverno",
      }),
    );
  });
  await attendi(2500);
  const vista = pagina.locator(".mod-root .workspace-leaf.mod-active"),
    file = "Luoghi/Porto delle scelte.md",
    vuoto = (nome) => vista.locator(".gdr-manca button", { hasText: nome }).first();
  await vista.locator('.gdr-fondo [role="tab"]', { hasText: "Società" }).click();
  const titoli = () => vista.locator(".gdr-dedicata > section > h3").allInnerTexts();
  const prima = await titoli();
  // Il testo precedente all'introduzione delle opzioni è conservato insieme alle nuove selezioni.
  await vista.locator(".gdr-valore", { hasText: "Pesca, ma solo" }).click();
  await vista.locator(".gdr-scelte button", { hasText: "contrabbando" }).click();
  await vista.locator(".gdr-altro").fill("vetro soffiato");
  await pagina.keyboard.press("Enter");
  await vista.locator(".gdr-scrive button", { hasText: "Fatto" }).click();
  await attendi(900);
  assert.match(
    await leggi(file),
    /economia:\n\s+- .*Pesca, ma solo d'inverno.*\n\s+- contrabbando\n\s+- vetro soffiato/,
  );
  // Menu a tendina con un valore personalizzato.
  await vuoto("Governo").click();
  await vista.locator(".gdr-scelta-libera select").selectOption({ label: "Altro…" });
  await vista.locator(".gdr-altro").fill("assemblea dei pescatori");
  await pagina.keyboard.press("Enter");
  await attendi(900);
  assert.match(await leggi(file), /governo: assemblea dei pescatori/);
  assert.deepEqual(await titoli(), prima);
  await vuoto("Controllato da").click();
  await pagina.locator(".prompt-input").fill("Reggente");
  await pagina.locator(".suggestion-item", { hasText: "Reggente del sale" }).first().click();
  await attendi(1500);
  assert.match(await vista.locator(".gdr-letti", { hasText: "Reggente del sale" }).innerText(), /Controllato da/);
  await vista.locator('.gdr-fondo [role="tab"]', { hasText: "Trama" }).first().click();
  await vista.locator(".gdr-levette label", { hasText: "Visitato dal gruppo" }).click();
  await attendi(900);
  assert.match(await leggi(file), /visitato: true/);
});

prova("il percorso di un giocante si scrive da sé, e si annulla con ciò che lo ha cambiato", async () => {
  const { dentro, leggi, attendi, nota } = o;
  await dentro(async (n) => {
    if (!n.indice.alTavolo("sessione").length) await n.sessioni.nuova();
    await n.note.crea("personaggio", "Viandante", { genere: "giocante" });
  });
  await attendi(1500);
  const file = "Personaggi/Viandante.md";
  await dentro((n, f) => n.note.cambiaFm(n.note.file(f), (fm) => void (fm.stato = "ferito")), file);
  await attendi(1200);
  assert.match(await leggi(file), /storico:\n\s+- .*\[\[.*\]\]: stato .*ferito/);
  await nota("Viandante");
  assert.match(await o.qui(".gdr-fondo").innerText(), /Percorso/);
  await dentro((n) => n.annulla.ultima());
  await attendi(1200);
  assert.doesNotMatch(await leggi(file), /storico:/);
});

prova("una missione si fa conoscere con una diceria, e un brano passa ai giocatori", async () => {
  const { pagina, dentro, qui, leggi, attendi, nota } = o;
  await dentro(async (n) => {
    await n.note.crea("luogo", "Cava dei sussurri", { genere: "natura" });
    await n.note.crea("personaggio", "Vecchia Orsa", { si_trova_in: ["[[Cava dei sussurri]]"] });
    await n.note.crea("missione", "La cava muta", { si_trova_in: ["[[Cava dei sussurri]]"] });
  });
  await attendi(1500);
  await nota("La cava muta");
  await qui("button", { hasText: "Diceria" }).first().click();
  const m = pagina.locator(".modal");
  assert.match(await m.locator("textarea").inputValue(), /Cava dei sussurri/);
  await m.locator("select").selectOption({ label: "Vecchia Orsa" });
  await m.getByRole("button", { name: "Crea la diceria" }).click();
  await attendi(1500);
  const voce = await leggi("Indizi/Si dice, da Vecchia Orsa.md");
  assert.match(voce, /genere: "?voce"?\n[\s\S]*porta_a:\n\s+- "\[\[La cava muta\]\]"/);
  assert.match(await leggi("Personaggi/Vecchia Orsa.md"), /conosce:\n\s+- "\[\[Si dice, da Vecchia Orsa\]\]"/);
  const file = "Luoghi/Cava dei sussurri.md";
  await dentro((n, f) => n.sito.mostra(n.note.file(f), "Qui l'eco risponde in ritardo."), file);
  await attendi(600);
  assert.match(await leggi(file), /## Per i giocatori\n\nQui l'eco risponde in ritardo\.\n\n```gdr-legami/);
  assert.doesNotMatch(await leggi(file), /svelata/);
  await pagina.locator(".notice button", { hasText: "Pubblica la nota" }).click();
  await attendi(900);
  // Con più campagne il valore è memorizzato in quella attiva.
  assert.equal(await dentro((n, f) => n.indice.nota(f).fm.svelata, file), true);
});

prova("le parole di una lingua si riconoscono mentre si scrive e quando si legge", async () => {
  const { dentro, attendi, pagina } = o;
  if (!(await dentro((n) => !!n.config.tipo("lingua")))) return;
  await dentro(async (n) => {
    await n.note.crea("lingua", "Lingua dei moli", { parole: ["zorvat = marea"] });
    const f = await n.note.crea("luogo", "Molo dello zorvat", { genere: "edificio" });
    await n.note.cambiaTesto(f.path, (t) =>
      t.replace("```gdr-legami", "Quando lo zorvat sale, si chiude.\n\n```gdr-legami"),
    );
    await n.note.apri(f);
  });
  const parola = pagina.locator(".mod-root .workspace-leaf.mod-active .gdr-vocabolo:visible");
  await parola.first().waitFor();
  assert.equal(await parola.count(), 1);
  assert.equal(await parola.first().getAttribute("aria-label"), "marea (Lingua dei moli)");
  const modo = (mode) =>
    dentro(async (_, mode) => {
      const v = app.workspace.activeLeaf.getViewState();
      await app.workspace.activeLeaf.setViewState({ ...v, state: { ...v.state, mode } });
    }, mode);
  await modo("preview");
  await attendi(1200);
  await parola.first().waitFor();
  await modo("source");
});

prova("dal telefono i campi si modificano in una finestra, uno dopo l'altro", async () => {
  const { pagina, dentro, leggi, attendi } = o,
    file = "Luoghi/Approdo del telefono.md";
  await dentro(async (n) => void (await n.note.crea("luogo", "Approdo del telefono", { genere: "insediamento" })));
  await dentro(() => app.emulateMobile(true));
  try {
    await attendi(3000);
    await dentro((n, f) => n.note.apri(n.note.file(f)), file);
    const finestra = pagina.locator(".modal.gdr-finestra-campi");
    await dentro(() => app.commands.executeCommandById("gdr-nucleo:modifica"));
    await finestra.locator("button.gdr-riga-campo", { hasText: "Descrizione breve" }).click();
    await finestra.locator("textarea").fill("Tre barche e un pontile");
    const titolo = () => finestra.locator("h3").innerText();
    const prima = await titolo();
    // Invio salva e passa al campo successivo, con il cursore attivo se è un testo.
    await pagina.keyboard.press("Enter");
    await attendi(1200);
    assert.notEqual(await titolo(), prima);
    assert.match(await leggi(file), /in_breve: Tre barche e un pontile/);
    await finestra.locator("button", { hasText: "Tutti i campi" }).click();
    await finestra.locator("button.gdr-riga-campo", { hasText: "Governo" }).click();
    const opzione = finestra.locator('[role="radio"]').first();
    const nome = (await opzione.innerText()).trim();
    await opzione.click();
    await attendi(1200);
    assert.ok((await leggi(file)).includes(`governo: ${nome}`));
    await pagina.keyboard.press("Escape");
    await finestra.waitFor({ state: "detached" });
    // Un tocco su un valore della scheda apre lo stesso campo.
    await pagina.locator(".gdr-valore:visible", { hasText: "Tre barche" }).first().click();
    assert.equal(await finestra.locator("textarea").inputValue(), "Tre barche e un pontile");
    await pagina.keyboard.press("Escape");
  } finally {
    await dentro(() => app.emulateMobile(false));
    await attendi(3000);
  }
});

prova("un compagno viaggia con il gruppo, si accampa e cambia opinione solo dopo conferma", async () => {
  const { pagina, dentro, attendi, leggi } = o;
  await dentro(async (n) => {
    const r = n.config.modello.relazioni.find((x) => x.id === "si_trova_in"),
      nota = (f) => ({ file: f, nome: f.basename, tipo: "luogo", fm: {} });
    await n.note.crea("personaggio", "Berta delle some", {
      genere: "principale",
      vuole: "tornare alla miniera",
      limite: "non abbandona nessuno",
    });
    await n.note.crea("personaggio", "Orso Vanti", { genere: "giocante", tiene: "la lanterna del padre" });
    const valico = await n.note.crea("luogo", "Valico delle some", { genere: "natura" });
    await new Promise((ok) => setTimeout(ok, 1500));
    for (const pg of n.indice.gruppo()) await n.legami.lega(pg, nota(valico), { relazione: r, inversa: false });
    await n.note.crea("luogo", "Bivacco alto", { genere: "natura" });
  });
  await attendi(1500);
  const chi = (nome) => dentro((n, nome) => n.indice.tutte().find((x) => x.nome === nome)?.file.path, nome),
    berta = await chi("Berta delle some");
  await dentro((n, f) => n.compagni.cambia(n.indice.nota(f), true), berta);
  await attendi(1500);
  // La posizione segue quella del gruppo.
  assert.match(await leggi(berta), /Valico delle some/);
  assert.deepEqual(await dentro((n) => n.compagni.tutti().map((x) => x.nome)), ["Berta delle some"]);
  await dentro((n) => n.qui.spostatevi());
  await pagina.locator(".prompt-input").fill("Bivacco alto");
  await pagina.locator(".suggestion-item", { hasText: "Bivacco alto" }).first().click();
  await attendi(2000);
  if (await pagina.locator(".modal").count()) await pagina.keyboard.press("Escape");
  assert.match(await leggi(berta), /Bivacco alto/);

  await dentro(() => app.commands.executeCommandById("gdr-nucleo:accampamento"));
  const campo = pagina.locator(".modal:has(.gdr-accampamento)");
  assert.match(await campo.locator(".gdr-turni-guardia").innerText(), /Berta delle some/);
  await campo.locator("button", { hasText: "Tira per la notte" }).click();
  await campo.locator('button[aria-label="Domanda per Berta delle some"]').click();
  await campo.locator('input[aria-label="Risposta di Berta delle some"]').fill("parla della miniera");
  await campo.locator("button", { hasText: "Concludi la notte" }).click();
  await attendi(1800);
  if (await pagina.locator(".modal").count()) await pagina.keyboard.press("Escape");
  const sessione = await dentro((n) => n.indice.ultimaSessione().file.path),
    testo = await leggi(sessione);
  assert.match(testo, /\*\*Accampamento\*\* a \[\[Bivacco alto\]\]/);
  assert.match(testo, /\[\[Berta delle some\]\]: intorno al fuoco, parla della miniera\./);

  // La lealtà cambia solo con la conferma.
  const pensa = () => dentro((n, f) => n.reputazione.di(n.indice.nota(f)).valore, berta);
  await dentro((n, f) => (n.sessioni.ricordaFase(f, "chiudi"), n.note.apri(n.note.file(f))), sessione);
  await attendi(2000);
  const riga = pagina
    .locator(".mod-root .workspace-leaf.mod-active .gdr-proposta:visible", {
      hasText: "Obiettivo: tornare alla miniera",
    })
    .first();
  await riga.locator("button", { hasText: "Si avvicina" }).click();
  assert.equal(await pensa(), "");
  await riga.locator("button", { hasText: "Da neutrale a amichevole" }).click();
  await attendi(1500);
  assert.equal(await pensa(), "amichevole");
  await dentro((n, f) => n.compagni.cambia(n.indice.nota(f), false), berta);
  await attendi(1200);
  assert.equal(await dentro((n) => n.compagni.tutti().length), 0);
});

prova("la merce rubata si vende a un ricettatore, e altrove può essere riconosciuta", async () => {
  const { qui, dentro, attendi, nota } = o;
  await dentro(async (n) => {
    await n.note.crea("oggetto", "Idolo della marea", {
      genere: "tesoro",
      valore: "200 mo",
      rubato: true,
      notorieta: 2,
    });
    await n.note.crea("personaggio", "Mano lesta", { genere: "giocante", possiede: ["[[Idolo della marea]]"] });
    await n.note.crea("luogo", "Banco dei pegni", { genere: "edificio", merce: ["Corda, 1 mo"], ricettatore: true });
    await n.note.crea("luogo", "Gioielleria onesta", { genere: "edificio", merce: ["Anello, 10 mo"] });
  });
  await attendi(1500);
  const possiede = () =>
    dentro((n) => (n.indice.tutte().find((x) => x.nome === "Mano lesta").fm.possiede ?? []).length);
  const vendi = 'button[aria-label="Mano lesta vende Idolo della marea"]';
  // Il tiro è reso prevedibile: 1 su 6, quindi riconosciuto.
  // Attende che Obsidian abbia terminato la ricostruzione dei blocchi della nuova nota.
  const banco = async (nome) => {
    await nota(nome);
    await attendi(1500);
    await qui(".gdr-bottega summary").last().click();
  };
  await banco("Gioielleria onesta");
  await dentro(() => {
    window.casoVero = Math.random;
    Math.random = () => 0;
  });
  await qui(vendi).last().click();
  await dentro(() => void (Math.random = window.casoVero));
  await qui(".gdr-bottega", { hasText: "Riconosciuto" }).last().waitFor();
  assert.equal(await possiede(), 1);
  await qui("button", { hasText: "Peggiora la reputazione" }).click();
  await attendi(1500);
  assert.equal(
    await dentro((n) => n.reputazione.di(n.indice.tutte().find((x) => x.nome === "Gioielleria onesta")).valore),
    "diffidente",
  );
  await banco("Banco dei pegni");
  assert.match(await qui(vendi).last().innerText(), /50 mo/);
  await qui(vendi).last().click();
  await attendi(1500);
  assert.equal(await possiede(), 0);
});

prova("nessun errore del plugin per tutto il giro", () => {
  assert.deepEqual(
    o.errori.filter((e) => /gdr-nucleo/i.test(e)),
    [],
  );
});
