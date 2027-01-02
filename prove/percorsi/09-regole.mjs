/** @file Incantesimi, risorse, diramazioni, età, cariche e date. */
import assert from "node:assert/strict";
import { daMenu, o, prova } from "../contesto.mjs";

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
