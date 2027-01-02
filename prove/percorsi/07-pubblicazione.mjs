/** @file Mappe di Azgaar, documenti, carte e materiale per i giocatori. */
import assert from "node:assert/strict";
import { mappaAzgaar } from "../mappa-azgaar.mjs";
import { apriSezione, daMenu, o, prova } from "../contesto.mjs";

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
    await n.note.crea(
      "oggetto",
      "Avviso sul ponte",
      { genere: "documento", foglio: "bando", retroscena: "Falso" },
      corpo,
    );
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
      retroscena: "È una trappola",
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
  const { dentro, attendi, qui } = o;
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
    await n.note.crea("personaggio", "Capitana Ondina", {
      in_breve: "Comanda il molo",
      retroscena: "Segreto di Ondina",
    });
    await n.note.crea("oggetto", "Lettera da mandare", {
      genere: "documento",
      foglio: "lettera",
      contenuto: "Vieni solo.",
    });
    await n.note.crea("personaggio", "Nives del foglio", {
      genere: "giocante",
      in_breve: "Cerca la sorella",
      retroscena: "Non lo sa nessuno",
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
