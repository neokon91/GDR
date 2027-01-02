/** @file Mappe, moduli di gioco, prove, stemmi, oracolo, schermo dei giocatori, ricompense e meteo. */
import assert from "node:assert/strict";
import { apriSezione, daMenu, o, prova } from "../contesto.mjs";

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
    return x && [x.fm.genere, n.qui.verso(x, "si_trova_in").map((y) => y.nome), !!x.fm.aggancio];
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
    await n.note.crea("personaggio", "Ilda Prova", {
      genere: "giocante",
      progetti_personali: ["[1/2] Aprire una bottega"],
    });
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
