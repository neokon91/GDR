/** @file Esagoni, creazione dei personaggi, indizi e avventure condivise. */
import assert from "node:assert/strict";
import { daMenu, o, prova } from "../contesto.mjs";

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
  for (const k of ["credenza", "paura", "difetto", "legame_personale"]) assert.ok(nerina.fm[k], k);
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
  assert.equal(await dentro((n) => n.carattere.tira("paura")), "Il mare che non torna");
  await nota("Nerina dei Pozzi");
  await daMenu(qui(".gdr-fondo"), "Stampa la scheda");
  await m.getByRole("button", { name: "Escludili" }).click();
  await attendi(1500);
  const h = await dentro(() => app.vault.adapter.read("Documenti/Nerina dei Pozzi, scheda.html"));
  assert.match(h, /Credenza[^]*Creative/);
  assert.ok(!h.includes(nerina.fm.paura), "la paura resta al master");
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
  const { dentro, attendi, qui, nota, leggi } = o;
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
