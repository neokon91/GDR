/** @file Primo avvio, aspetto, Home e gestione del mondo. */
import assert from "node:assert/strict";
import { o, prova } from "../contesto.mjs";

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
  await dentro(() =>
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
      prossima_mossa: "Corrompe il guardiano di [[Aster]]",
      atteggiamento: "ostile",
      si_trova_in: ["[[Aster]]"],
    }),
  );
  await attendi(1200);
  await nota("Voss");
  await qui(".gdr-carte .gdr-valore", { hasText: "Corrompe" }).click({ position: { x: 5, y: 5 } });
  await qui(".gdr-scheda textarea").fill("Corrompe il custode di [[Aster]]");
  await pagina.keyboard.press("Enter");
  await attendi(1000);
  assert.match(await leggi("Personaggi/Voss.md"), /prossima_mossa: .*custode di \[\[Aster\]\]/);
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
