/** @file Sessione, scontri, scheda di gioco e meccaniche. */
import assert from "node:assert/strict";
import { aggiungiA, o, prova } from "../contesto.mjs";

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
      motivi_irritazione: "la fretta",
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
  assert.match(await leggi("Fazioni/Dogana.md"), /atteggiamento: diffidente/);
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
