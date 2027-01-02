/** @file Livelli, missioni, botteghe, errori nelle note e avventure. */
import assert from "node:assert/strict";
import { aggiungiA, o, prova } from "../contesto.mjs";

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
      n.config.tipo("missione").campi.find((c) => c.chiave === "scadenza"),
      "3 marzo",
    );
  });
  await attendi(800);
  assert.match(await leggi("Missioni/Riaccendere la lanterna.md"), /scadenza: 3 marzo 813/);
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
