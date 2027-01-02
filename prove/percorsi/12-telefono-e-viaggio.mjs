/** @file Dicerie, lingue, modifica da telefono, compagni di viaggio e merce rubata. */
import assert from "node:assert/strict";
import { o, prova } from "../contesto.mjs";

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
    await n.note.crea("lingua", "Lingua dei moli", { vocaboli: ["zorvat = marea"] });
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
      obiettivo: "tornare alla miniera",
      limite: "non abbandona nessuno",
    });
    await n.note.crea("personaggio", "Orso Vanti", { genere: "giocante", legame_personale: "la lanterna del padre" });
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
